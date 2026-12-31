import { test } from "node:test";
import assert from "node:assert/strict";
import { barcodeMatchesScan, matchesCloverItem } from "../dist/engine/label-config.js";

// Existing engine fixture, never assigned to a merchant.
const upc = "036000291452";
const ean = "0" + upc;

test("Clover code preserves UPC-A/EAN-13 leading zeroes and scanner suffixes", () => {
  for (const code of [upc, ean]) {
    for (const scan of [upc, ean]) {
      for (const suffix of ["", "\r", "\n", "\r\n"]) {
        assert.equal(matchesCloverItem({ code }, scan + suffix), true);
      }
    }
  }
});

test("Clover SKU is independent of code and never padded as a UPC", () => {
  assert.equal(matchesCloverItem({ sku: "AISSA", code: upc }, " aissa "), true);
  assert.equal(matchesCloverItem({ sku: upc }, ean), false);
  assert.equal(matchesCloverItem({ sku: "SS" }, "ß"), false);
  assert.equal(matchesCloverItem({ sku: "" }, " \r\n"), false);
  assert.equal(matchesCloverItem({ code: Number(upc) }, upc), false);
});

test("SC4NNER rejects an invalid check digit even if both strings agree", () => {
  const invalid = upc.slice(0, -1) + "3";
  assert.equal(barcodeMatchesScan({ sku: "AISSA", gtin: invalid }, invalid), false);
  assert.equal(barcodeMatchesScan({ sku: "", gtin: null }, ""), false);
  assert.equal(barcodeMatchesScan({ sku: "AISSA", gtin: upc }, ean), true);
});

test("missing digits, GS separators and scanner prefixes are not silently removed", () => {
  assert.equal(matchesCloverItem({ code: upc.slice(1) }, upc), false);
  for (const scan of [upc.slice(1), "0" + ean, "]E0" + upc, upc + "\x1d", upc + "X"]) {
    assert.equal(matchesCloverItem({ code: upc }, scan), false);
  }
});
