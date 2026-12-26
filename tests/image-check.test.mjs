import { test } from "node:test";
import assert from "node:assert/strict";
import { crc32, deflateSync } from "node:zlib";
import { encodeJpeg } from "@jimp/jpeg-js";
import { imagesAllowed } from "../src/image-check.ts";

const url = (bytes, type = "png") =>
  `data:image/${type};base64,${Buffer.from(bytes).toString("base64")}`;
const u32 = (n) => Buffer.from([n >>> 24, n >>> 16, n >>> 8, n].map((x) => x & 255));
const chunk = (type, data = Buffer.alloc(0)) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), body, u32(crc32(body))]);
};
const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const header = (w, h, depth = 8, color = 0, interlace = 0) =>
  chunk("IHDR", Buffer.concat([u32(w), u32(h), Buffer.from([depth, color, 0, 0, interlace])]));
const file = (...chunks) => url(Buffer.concat([SIGNATURE, ...chunks]));
// Image grise : un octet de filtre puis `w` octets par ligne.
const pixels = (w, h) => deflateSync(Buffer.alloc((w + 1) * h));
const png = (w, h) => file(header(w, h), chunk("IDAT", pixels(w, h)), chunk("IEND"));
const jpegBytes = Buffer.from(
  encodeJpeg({ width: 16, height: 16, data: Buffer.alloc(16 * 16 * 4, 120) }),
);
const jpeg = url(jpegBytes, "jpeg");

const ok = (image, extra = {}) =>
  imagesAllowed({
    logoImage: image,
    nutritionImage: "",
    backgroundImage: "",
    elements: [],
    ...extra,
  });

test("images : PNG et JPEG intègres acceptés", async () => {
  assert.equal(await ok(""), true);
  assert.equal(await ok(png(40, 30)), true);
  assert.equal(await ok(jpeg), true);
  // Entrelacé 1×1, palette, et IDAT en deux blocs.
  const one = deflateSync(Buffer.from([0, 0]));
  assert.equal(await ok(file(header(1, 1, 8, 0, 1), chunk("IDAT", one), chunk("IEND"))), true);
  assert.equal(
    await ok(file(header(1, 1, 8, 3), chunk("PLTE", Buffer.alloc(3)), chunk("IDAT", one), chunk("IEND"))),
    true,
  );
  assert.equal(
    await ok(file(header(1, 1), chunk("IDAT", one.subarray(0, 3)), chunk("IDAT", one.subarray(3)), chunk("IEND"))),
    true,
  );
});

test("images : PNG mal formés refusés", async () => {
  const data = chunk("IDAT", pixels(4, 4));
  const end = chunk("IEND");
  const head = header(4, 4);
  const badCrc = Buffer.from(data);
  badCrc[badCrc.length - 1] ^= 1;
  const bad = {
    crc: file(head, badCrc, end),
    sansIhdr: file(data, end),
    sansIdat: file(head, end),
    idatVide: file(head, chunk("IDAT"), end),
    sansIend: file(head, data),
    apresIend: file(head, data, end, Buffer.from([0])),
    idatSeparés: file(head, data, chunk("tEXt"), chunk("IDAT"), end),
    critiqueInconnu: file(head, chunk("ABCD"), data, end),
    paletteManquante: file(header(4, 4, 8, 3), data, end),
    profondeur: file(header(4, 4, 7), data, end),
    zlib: file(head, chunk("IDAT", Buffer.from("pas compressé")), end),
    tropCourt: file(head, chunk("IDAT", pixels(4, 3)), end),
    tropLong: file(head, chunk("IDAT", pixels(4, 5)), end),
    filtre: file(head, chunk("IDAT", deflateSync(Buffer.alloc(20, 9))), end),
  };
  for (const [name, image] of Object.entries(bad))
    assert.equal(await ok(image), false, name);
});

test("images : JPEG endommagés et contenus déguisés refusés", async () => {
  const bad = {
    sansFin: url(jpegBytes.subarray(0, jpegBytes.length - 2), "jpeg"),
    tronqué: url(jpegBytes.subarray(0, 100), "jpeg"),
    enTêteSeul: url([0xff, 0xd8, 0xff, 0xd9], "jpeg"),
    html: url(Buffer.from("<html></html>")),
    nonCanonique: png(1, 1).replace(/.(?=={1,2}$)/, "/"),
  };
  for (const [name, image] of Object.entries(bad))
    assert.equal(await ok(image), false, name);
});

test("images : limites de taille et chaque emplacement contrôlé", async () => {
  assert.equal(await ok(png(12000, 1000)), true);
  assert.equal(await ok(png(12001, 1)), false);
  assert.equal(await ok(png(4001, 3000)), false);
  const bad = url(Buffer.from("x"));
  assert.equal(await ok("", { nutritionImage: bad }), false);
  assert.equal(await ok("", { backgroundImage: bad }), false);
  assert.equal(await ok("", { elements: [{ image: "" }, { image: bad }] }), false);
  const big = [3000, 3001, 3002, 3003, 3004].map((w) => ({ image: png(w, 3900) }));
  assert.equal(await ok("", { elements: big.slice(0, 4) }), true);
  assert.equal(await ok("", { elements: big }), false);
});

function indexed(w, h, depth, entries, rows, interlace = 0) {
  const data = deflateSync(Buffer.from(rows));
  return file(header(w, h, depth, 3, interlace), chunk("PLTE", Buffer.alloc(entries * 3)),
    chunk("IDAT", data.subarray(0, 3)), chunk("IDAT", data.subarray(3)), chunk("IEND"));
}

test("palette PNG — seuls les pixels utiles doivent référencer une couleur existante", async () => {
  for (const depth of [1, 2, 4, 8]) {
    const padding = (1 << (8 - depth)) - 1;
    assert.equal(await ok(indexed(1, 1, depth, 1, [0, padding])), true);
    assert.equal(await ok(indexed(1, 1, depth, 1, [0, padding + 1])), false);
  }
  assert.equal(await ok(indexed(3, 1, 2, 3, [0, 0b00011011])), true);
  assert.equal(await ok(indexed(3, 1, 2, 3, [0, 0b00011100])), false);
  assert.equal(await ok(indexed(1, 1, 1, 3, [0, 0])), false);
  assert.equal(await ok(indexed(1, 1, 8, 256, [0, 255])), true);
});

test("palette PNG — contrôler les indices après reconstruction des cinq filtres", async () => {
  for (const filter of [0, 1, 2, 3, 4]) {
    // Ligne précédente [1, 1]. Cible [1, 0] puis [1, 2], palette de deux couleurs.
    const first = [1, 1, 0, 1, 0][filter];
    const prediction = filter === 0 ? 0 : 1;
    const image = (last) => indexed(2, 2, 8, 2, [0, 1, 1, filter, first, last - prediction]);
    assert.equal(await ok(image(0)), true, String(filter));
    assert.equal(await ok(image(2)), false, String(filter));
  }
});

test("palette PNG — Adam7 recommence chaque passe sans ligne précédente", async () => {
  // 2×2, trois passes non vides de largeurs 1, 1, 2.
  const image = (last) => indexed(2, 2, 8, 2, [0, 1, 2, 1, 1, 1, last], 1);
  assert.equal(await ok(image(255)), true);
  assert.equal(await ok(image(1)), false);
});

test("palette PNG — vérifier le dernier pixel au-delà du premier bloc décompressé", async () => {
  const rows = Buffer.alloc(301 * 200);
  rows[rows.length - 1] = 2;
  assert.equal(await ok(indexed(300, 200, 8, 2, rows)), false);
});

test("palette PNG — Paeth peut choisir le voisin supérieur gauche", async () => {
  // [2, 3] au-dessus de [1, x]. À droite, Paeth prédit 2.
  const image = (delta) => indexed(2, 2, 8, 4, [0, 2, 3, 4, 255, delta]);
  assert.equal(await ok(image(254)), true);
  assert.equal(await ok(image(2)), false);
});
