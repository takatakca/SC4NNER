import { decodeJpeg } from "@jimp/jpeg-js";

/**
 * Contrôle des images intégrées, à l'enregistrement seulement (issue #15).
 * Volontairement absent de `labelConfigInput` : `readLabelConfig` remet toute
 * l'étiquette à zéro quand la validation échoue, et une étiquette déjà
 * enregistrée doit rester lisible.
 *
 * PNG : Base64 canonique, ordre et CRC des blocs, IEND final, puis
 * décompression complète, contrôle des filtres et des index de palette.
 * JPEG : marqueur de fin présent, puis décodage strict des pixels.
 * Le type annoncé n'a pas à correspondre à la signature (voir label-config).
 */
const MAX_SIDE = 12_000;
const MAX_PIXELS = 12_000_000;
/** Total par enregistrement, pour borner le temps de calcul du serveur. */
const MAX_TOTAL_PIXELS = 48_000_000;

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array, start: number, end: number): number {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const u16 = (b: Uint8Array, i: number) => b[i] * 256 + b[i + 1];
const u32 = (b: Uint8Array, i: number) => u16(b, i) * 65536 + u16(b, i + 2);

const sizeAllowed = (width: number, height: number) =>
  width > 0 &&
  height > 0 &&
  width <= MAX_SIDE &&
  height <= MAX_SIDE &&
  width * height <= MAX_PIXELS;

function fromDataUrl(dataUrl: string): Uint8Array<ArrayBuffer> | null {
  const data = dataUrl.slice(dataUrl.indexOf(",") + 1);
  try {
    const text = atob(data);
    if (btoa(text) !== data) return null;
    return Uint8Array.from(text, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

type Pass = [rows: number, bytes: number, width: number];
function scanlines(
  width: number,
  height: number,
  bits: number,
  interlace: number,
): Pass[] {
  const passes = interlace
    ? [
        [0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4],
        [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2],
      ]
    : [[0, 0, 1, 1]];
  return passes
    .map(([x, y, dx, dy]): Pass => {
      const w = Math.ceil((width - x) / dx);
      const h = Math.ceil((height - y) / dy);
      return w > 0 && h > 0 ? [h, Math.ceil((w * bits) / 8), w] : [0, 0, 0];
    })
    .filter(([rows]) => rows > 0);
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const da = Math.abs(p - a), db = Math.abs(p - b), dc = Math.abs(p - c);
  return da <= db && da <= dc ? a : db <= dc ? b : c;
}

/** En mode indexé, les filtres portent sur les octets, même à 1, 2 ou 4 bits. */
function paletteRowValid(
  bytes: Uint8Array,
  previous: Uint8Array,
  filter: number,
  width: number,
  depth: number,
  entries: number,
): boolean {
  const mask = (1 << depth) - 1;
  let pixel = 0;
  for (let x = 0; x < bytes.length; x++) {
    const a = x ? bytes[x - 1] : 0;
    const b = previous[x];
    const c = x ? previous[x - 1] : 0;
    let prediction = 0;
    if (filter === 1) prediction = a;
    if (filter === 2) prediction = b;
    if (filter === 3) prediction = (a + b) >>> 1;
    if (filter === 4) prediction = paeth(a, b, c);
    bytes[x] = (bytes[x] + prediction) & 255;
    // Le dernier octet peut contenir des bits de remplissage.
    for (let shift = 8 - depth; shift >= 0 && pixel < width; shift -= depth, pixel++) {
      if (((bytes[x] >>> shift) & mask) >= entries) return false;
    }
  }
  return true;
}

/** Deux lignes au plus pour les palettes partielles, aucune pour les autres images. */
async function inflatesTo(
  compressed: Uint8Array<ArrayBuffer>[],
  lines: Pass[],
  depth: number,
  entries: number,
): Promise<boolean> {
  const reader = new Blob(compressed)
    .stream()
    .pipeThrough(new DecompressionStream("deflate"))
    .getReader();
  const checkIndices = entries > 0 && entries < (1 << depth);
  let current = new Uint8Array(0);
  let previous = new Uint8Array(0);
  let filter = 0;
  let pass = 0;
  let row = 0;
  let left = 0; // octets restants dans la ligne courante
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return pass === lines.length && left === 0;
      let i = 0;
      while (i < value.length) {
        if (left === 0) {
          if (pass === lines.length || value[i] > 4) {
            await reader.cancel();
            return false;
          }
          left = lines[pass][1];
          filter = value[i++];
          if (checkIndices && row === 0) {
            current = new Uint8Array(left);
            previous = new Uint8Array(left);
          }
          continue;
        }
        const step = Math.min(left, value.length - i);
        if (checkIndices) current.set(value.subarray(i, i + step), current.length - left);
        left -= step;
        i += step;
        if (left !== 0) continue;
        if (checkIndices) {
          if (!paletteRowValid(current, previous, filter, lines[pass][2], depth, entries)) {
            await reader.cancel();
            return false;
          }
          [current, previous] = [previous, current];
        }
        if (++row === lines[pass][0]) {
          pass += 1;
          row = 0;
        }
      }
    }
  } catch {
    return false;
  }
}

const DEPTHS: Record<number, number[]> = {
  0: [1, 2, 4, 8, 16],
  2: [8, 16],
  3: [1, 2, 4, 8],
  4: [8, 16],
  6: [8, 16],
};
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

/** Nombre de pixels d'un PNG entièrement valide, sinon null. */
async function checkPng(b: Uint8Array<ArrayBuffer>): Promise<number | null> {
  let width = 0;
  let height = 0;
  let depth = 0;
  let color = 0;
  let interlace = 0;
  let palette = 0;
  let dataEnded = false;
  const data: Uint8Array<ArrayBuffer>[] = [];
  for (let i = 8; i + 12 <= b.length; ) {
    const length = u32(b, i);
    const end = i + 12 + length;
    if (end > b.length) return null;
    const type = String.fromCharCode(...b.subarray(i + 4, i + 8));
    if (!/^[A-Za-z]{4}$/.test(type)) return null;
    if (crc32(b, i + 4, end - 4) !== u32(b, end - 4)) return null;
    if ((i === 8) !== (type === "IHDR")) return null;
    if (data.length && type !== "IDAT") dataEnded = true;
    if (type === "IHDR") {
      if (length !== 13) return null;
      width = u32(b, i + 8);
      height = u32(b, i + 12);
      [depth, color] = [b[i + 16], b[i + 17]];
      interlace = b[i + 20];
      if (!sizeAllowed(width, height) || !DEPTHS[color]?.includes(depth))
        return null;
      if (b[i + 18] !== 0 || b[i + 19] !== 0 || interlace > 1) return null;
    } else if (type === "PLTE") {
      if (palette || data.length || !length || length % 3 || length > 768)
        return null;
      palette = length / 3;
      if (color === 3 && palette > (1 << depth)) return null;
    } else if (type === "IDAT") {
      if (dataEnded || (color === 3 && !palette)) return null;
      data.push(b.slice(i + 8, end - 4));
    } else if (type === "IEND") {
      if (length || end !== b.length || !data.some((part) => part.length))
        return null;
      const lines = scanlines(width, height, depth * CHANNELS[color], interlace);
      return (await inflatesTo(data, lines, depth, color === 3 ? palette : 0)) ? width * height : null;
    } else if (type[0] === type[0].toUpperCase()) {
      return null; // bloc critique inconnu
    }
    i = end;
  }
  return null;
}

/** Nombre de pixels d'un JPEG entièrement décodable, sinon null. */
function checkJpeg(b: Uint8Array): number | null {
  let width = 0;
  let height = 0;
  let i = 2;
  // En-têtes jusqu'au début du balayage (SOS).
  for (;;) {
    if (i + 3 >= b.length || b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (marker === 0xff) {
      i += 1;
      continue;
    }
    const length = u16(b, i + 2);
    if (length < 2) return null;
    if (marker === 0xda) break;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      if (i + 8 >= b.length) return null;
      [height, width] = [u16(b, i + 5), u16(b, i + 7)];
    }
    i += 2 + length;
  }
  // Dimensions vérifiées avant toute allocation.
  if (!sizeAllowed(width, height)) return null;
  // Le décodeur tolère l'absence du marqueur de fin : on l'exige ici.
  let end = i + 2;
  while (end + 1 < b.length && !(b[end] === 0xff && b[end + 1] === 0xd9)) end++;
  if (end + 1 >= b.length) return null;
  try {
    decodeJpeg(b, {
      tolerantDecoding: false,
      allowTruncated: false,
      formatAsRGBA: false,
      maxResolutionInMP: MAX_PIXELS / 1_000_000,
      maxMemoryUsageInMB: 160,
    });
  } catch {
    return null;
  }
  return width * height;
}

async function pixelsOf(dataUrl: string): Promise<number | null> {
  const b = fromDataUrl(dataUrl);
  if (!b) return null;
  if (b[0] === 0x89 && b[1] === 0x50) return checkPng(b);
  if (b[0] === 0xff && b[1] === 0xd8) return checkJpeg(b);
  return null;
}

/** Vrai si chaque image non vide est intègre, décodable et raisonnable. */
export async function imagesAllowed(config: {
  logoImage: string;
  nutritionImage: string;
  backgroundImage: string;
  elements: { image: string }[];
}): Promise<boolean> {
  const images = new Set(
    [
      config.logoImage,
      config.nutritionImage,
      config.backgroundImage,
      ...config.elements.map((element) => element.image),
    ].filter(Boolean),
  );
  let total = 0;
  // Une à la fois, pour ne jamais cumuler la mémoire de plusieurs décodages.
  for (const image of images) {
    const pixels = await pixelsOf(image);
    if (pixels === null) return false;
    total += pixels;
    if (total > MAX_TOTAL_PIXELS) return false;
  }
  return true;
}
