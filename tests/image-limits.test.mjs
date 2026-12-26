import { test } from "node:test";
import assert from "node:assert/strict";
import { imageSizesAllowed } from "../src/image-limits.ts";

const url = (bytes, type = "png") =>
  `data:image/${type};base64,${Buffer.from(bytes).toString("base64")}`;
const u32 = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const png = (width, height, chunk = "IHDR") =>
  url([
    137, 80, 78, 71, 13, 10, 26, 10,
    ...u32(13), ...Buffer.from(chunk), ...u32(width), ...u32(height),
  ]);
const jpeg = (width, height, marker = 0xc0) =>
  url(
    [
      0xff, 0xd8,
      0xff, 0xe0, 0, 4, 0, 0, // segment APP0 à sauter
      0xff, marker, 0, 11, 8,
      height >> 8, height & 255, width >> 8, width & 255,
      1, 1, 17, 0,
    ],
    "jpeg",
  );
const ok = (image, extra = {}) =>
  imageSizesAllowed({
    logoImage: image,
    nutritionImage: "",
    backgroundImage: "",
    elements: [],
    ...extra,
  });

test("images : limites de 12 000 px par côté et de 12 mégapixels", () => {
  for (const make of [png, jpeg]) {
    assert.equal(ok(make(4000, 3000)), true);
    assert.equal(ok(make(12000, 1000)), true);
    assert.equal(ok(make(4001, 3000)), false);
    assert.equal(ok(make(12001, 1)), false);
    assert.equal(ok(make(1, 12001)), false);
    assert.equal(ok(make(0, 10)), false);
  }
  assert.equal(ok(jpeg(800, 600, 0xc2)), true); // JPEG progressif
});

test("images : en-tête sans dimensions refusé, chaque emplacement contrôlé", () => {
  assert.equal(ok(png(10, 10, "IDAT")), false);
  assert.equal(ok(url([0xff, 0xd8, 0xff, 0xd9], "jpeg")), false);
  assert.equal(ok(""), true);
  const big = png(5000, 5000);
  assert.equal(ok("", { nutritionImage: big }), false);
  assert.equal(ok("", { backgroundImage: big }), false);
  assert.equal(ok("", { elements: [{ image: "" }, { image: big }] }), false);
});
