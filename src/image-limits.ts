/**
 * Dimensions des images intégrées, contrôlées à l'enregistrement seulement
 * (issue #15) : 12 000 px par côté et 12 mégapixels. Volontairement absent de
 * `labelConfigInput` : `readLabelConfig` remet toute l'étiquette à zéro quand
 * la validation échoue, et une étiquette déjà enregistrée doit rester lisible.
 * Seul l'en-tête est lu : aucun pixel n'est décodé.
 */
const MAX_SIDE = 12_000;
const MAX_PIXELS = 12_000_000;

function sizeOf(dataUrl: string): [number, number] | null {
  let bytes: string;
  try {
    bytes = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  } catch {
    return null;
  }
  const u16 = (i: number) => bytes.charCodeAt(i) * 256 + bytes.charCodeAt(i + 1);
  const u32 = (i: number) => u16(i) * 65536 + u16(i + 2);
  if (bytes.startsWith("\x89PNG\r\n\x1a\n")) {
    // IHDR est toujours le premier bloc : largeur puis hauteur.
    if (bytes.length < 24 || bytes.slice(12, 16) !== "IHDR") return null;
    return [u32(16), u32(20)];
  }
  // JPEG : suivre les segments jusqu'au premier début d'image (SOFn).
  let i = 2;
  while (i + 3 < bytes.length && bytes.charCodeAt(i) === 0xff) {
    const marker = bytes.charCodeAt(i + 1);
    if (marker === 0xff) {
      i += 1;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    const length = u16(i + 2);
    if (length < 2) return null;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
      return i + 8 < bytes.length ? [u16(i + 7), u16(i + 5)] : null;
    i += 2 + length;
  }
  return null;
}

/** Vrai si chaque image non vide a des dimensions lisibles et raisonnables. */
export function imageSizesAllowed(config: {
  logoImage: string;
  nutritionImage: string;
  backgroundImage: string;
  elements: { image: string }[];
}): boolean {
  return [
    config.logoImage,
    config.nutritionImage,
    config.backgroundImage,
    ...config.elements.map((element) => element.image),
  ]
    .filter(Boolean)
    .every((image) => {
      const size = sizeOf(image);
      if (!size) return false;
      const [width, height] = size;
      return (
        width > 0 &&
        height > 0 &&
        width <= MAX_SIDE &&
        height <= MAX_SIDE &&
        width * height <= MAX_PIXELS
      );
    });
}
