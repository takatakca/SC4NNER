// Moteur d'étiquettes : GS1 durci, éléments du studio visuel, fond,
// rotation et PDF — tests unitaires sur les sources TypeScript.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  gtinCheckDigit,
  ean13,
  upcA,
  retailBarcode,
  barcodeSvg,
} from "../dist/engine/barcodes.js";
import { normalizeGtin } from "../dist/engine/validation.js";
import {
  defaultLabelConfig,
  labelConfigInput,
} from "../dist/engine/label-config.js";
import { buildLabelScene, rotatedAnchor } from "../dist/engine/label-layout.js";
import { cutLineSvg, labelPdf } from "../dist/engine/label-pdf.js";

const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const product = {
  id: "label",
  businessBrandId: "label",
  name: "Miel",
  sku: "AISSA",
  category: "Honey",
  size: "250 g",
  ingredients: "Miel",
  gtin: "036000291452",
};

test("GS1 : chiffre de contrôle calculé, complété et validé (UPC-A et EAN-13)", () => {
  // Ancres réelles : 036000291452 (UPC-A connu) et 4006381333931 (EAN-13 connu).
  assert.equal(gtinCheckDigit("03600029145"), 2);
  assert.equal(gtinCheckDigit("400638133393"), 1);
  // Saisie sans le chiffre de contrôle : il est calculé et ajouté.
  assert.equal(upcA("03600029145").text, "036000291452");
  assert.equal(ean13("400638133393").text, "4006381333931");
  // Saisie complète valide : acceptée telle quelle.
  assert.equal(upcA("036000291452").text, "036000291452");
  assert.equal(ean13("4006381333931").text, "4006381333931");
  // Chiffre de contrôle faux : refusé, en français, avec le bon chiffre.
  assert.throws(() => upcA("036000291453"), /chiffre de contrôle UPC-A est invalide/);
  assert.throws(() => ean13("4006381333932"), /chiffre de contrôle EAN-13 est invalide/);
  assert.throws(() => upcA("123"), /11 chiffres.*ou 12 chiffres/);
  assert.throws(() => ean13("40063813339A"), /que des chiffres/);
  // Corps du code Miel Aïssa lu sur l'étiquette : l'algorithme GS1 standard
  // (le même que normalizeGtin) donne 7 — voir la note dans la PR #7.
  assert.equal(gtinCheckDigit("89466032577"), 7);
  const miel = retailBarcode("89466032577");
  assert.equal(miel.kind, "upc-a");
  assert.equal(miel.display, "894660325777");
  // Cohérence moteur ↔ validation produit.
  assert.equal(normalizeGtin("036000291452"), "0036000291452");
  assert.throws(() => normalizeGtin("036000291453"), /chiffre de contrôle/);
});

test("GS1 : zones de silence et rendu SVG autonome", () => {
  const code = ean13("4006381333931");
  assert.equal(code.width, 117);
  // Aucune barre dans les zones de silence de 11 modules, des deux côtés.
  assert.equal(Math.min(...code.bars.map((b) => b.x)), 11);
  assert.equal(Math.max(...code.bars.map((b) => b.x + b.width)), 106);
  const svg = barcodeSvg("036000291452", "upc-a", 37.29, 25.93);
  assert.match(svg, /^<svg /);
  assert.match(svg, /viewBox="0 0 37\.29 25\.93"/);
  assert.ok(svg.includes("036000291452"));
  assert.ok((svg.match(/<rect/g) ?? []).length > 40);
  assert.throws(() => barcodeSvg("036000291452", "upc-a", 5, 25), /Dimensions/);
});

test("studio visuel : la configuration valide et conserve les éléments posés", () => {
  const base = defaultLabelConfig("MIEL AISSA");
  const config = labelConfigInput({
    ...base,
    background: "#102030",
    elements: [
      {
        id: "el-1",
        kind: "text",
        x: 12,
        y: 9,
        widthMm: 60,
        rotation: 0,
        text: "Miel crémeux",
        fontSizeMm: 5,
        bold: true,
        colour: "#95661B",
        align: "center",
      },
      {
        id: "el-2",
        kind: "barcodeImage",
        x: 100,
        y: 10,
        widthMm: 37,
        rotation: 90,
        image: TINY_PNG,
        imageRatio: 1.4,
      },
    ],
  });
  assert.equal(config.background, "#102030");
  assert.equal(config.elements.length, 2);
  assert.equal(config.elements[0].text, "Miel crémeux");
  assert.equal(config.elements[1].rotation, 90);
  assert.throws(
    () =>
      labelConfigInput({
        ...base,
        elements: [{ id: "x", kind: "video", x: 0, y: 0, widthMm: 30 }],
      }),
    /Élément du studio invalide/,
  );
  assert.throws(
    () => labelConfigInput({ ...base, background: "rouge" }),
    /#rrggbb/,
  );
});

test("studio visuel : la scène pose les éléments où l'utilisateur les a mis, sans blocage", async () => {
  const config = labelConfigInput({
    ...defaultLabelConfig(""),
    background: "#102030",
    elements: [
      {
        id: "txt",
        kind: "text",
        x: 12,
        y: 9,
        widthMm: 60,
        rotation: 0,
        text: "Miel crémeux",
        fontSizeMm: 5,
        bold: true,
        colour: "",
        align: "left",
      },
      {
        id: "img",
        kind: "barcodeImage",
        x: 100,
        y: 10,
        widthMm: 37,
        rotation: 0,
        image: TINY_PNG,
        imageRatio: 1.4,
      },
      {
        id: "code",
        kind: "barcode",
        x: 150,
        y: 6,
        widthMm: 37,
        rotation: 90,
      },
    ],
  });
  const scene = await buildLabelScene(product, config);
  // Aucun blocage : la marque et l'origine sont vides, des points
  // facultatifs existent, mais la scène n'est pas une épreuve.
  assert.equal(scene.draft, false);
  assert.ok(scene.issues.length > 0);
  // Fond personnalisé en premier.
  assert.equal(scene.elements[0].kind, "rect");
  assert.equal(scene.elements[0].colour, "#102030");
  // Les trois boîtes, aux positions sauvegardées.
  assert.equal(scene.boxes.length, 3);
  const txt = scene.boxes.find((b) => b.id === "txt");
  assert.deepEqual([txt.x, txt.y, txt.width], [12, 9, 60]);
  const img = scene.elements.find((e) => e.id === "img");
  assert.equal(img.kind, "image");
  assert.deepEqual([img.x, img.y, img.width], [100, 10, 37]);
  assert.ok(Math.abs(img.height - 37 / 1.4) < 0.01);
  // Code-barres tourné : la boîte occupée échange largeur et hauteur.
  const code = scene.boxes.find((b) => b.id === "code");
  assert.equal(code.rotation, 90);
  assert.ok(code.height > 36 && code.width < code.height);
  // Le PDF se produit tel quel, éléments tournés compris.
  const pdf = await labelPdf(scene, "roll", 1);
  assert.equal(new TextDecoder().decode(pdf.slice(0, 4)), "%PDF");
});

test("rotation : l'ancre PDF garde le centre de l'objet", () => {
  const a0 = rotatedAnchor(100, 50, 40, 20, 0);
  assert.deepEqual([a0.x, a0.y, a0.pdfDeg], [80, 40, 0]);
  const a180 = rotatedAnchor(100, 50, 40, 20, 180);
  assert.ok(Math.abs(a180.x - 120) < 1e-9 && Math.abs(a180.y - 60) < 1e-9);
  assert.equal(a180.pdfDeg, -180);
  const a90 = rotatedAnchor(100, 50, 40, 20, 90);
  assert.ok(Math.abs(a90.x - 90) < 1e-9 && Math.abs(a90.y - 70) < 1e-9);
});

test("tableau nutritif généré : valeurs saisies telles quelles, vide reste vide, vectoriel au PDF", async () => {
  const {
    nutritionFactsInput,
    nutritionRows,
    hasNutritionValues,
    emptyNutritionFacts,
  } = await import("../dist/engine/nutrition-facts.js");
  // Rien n'est inventé : sans saisie, aucune quantité ni aucun %.
  const empty = emptyNutritionFacts();
  assert.equal(hasNutritionValues(empty), false);
  for (const row of nutritionRows(empty))
    if (row.kind === "nutrient") {
      assert.equal(row.amount, "");
      assert.equal(row.dv, "");
    }
  // Saisie : copiée telle quelle avec son unité, virgule française.
  const facts = nutritionFactsInput({
    servingFr: "1 c. à soupe (21 g)",
    servingEn: "1 tbsp (21 g)",
    calories: "60",
    sugars: "17",
    sugarsDv: "17",
    sodium: "0",
    iron: "0.1",
  });
  assert.equal(hasNutritionValues(facts), true);
  const rows = nutritionRows(facts).filter((r) => r.kind === "nutrient");
  const by = (label) => rows.find((r) => r.label === label);
  assert.equal(by("Sucres / Sugars").amount, "17 g");
  assert.equal(by("Sucres / Sugars").dv, "17 %");
  assert.equal(by("Fer / Iron").amount, "0,1 mg");
  assert.equal(by("Lipides / Fat").amount, "", "non saisi = vide");
  assert.equal(by("Lipides / Fat").dv, "", "aucun % calculé");
  // Une valeur qui n'est pas un nombre est refusée, jamais devinée.
  assert.throws(() => nutritionFactsInput({ sugars: "beaucoup" }));
  assert.throws(() => nutritionFactsInput({ servingFr: 12 }));
  // Ancien modèle sans tableau : valeurs vides par défaut.
  assert.equal(labelConfigInput(defaultLabelConfig()).nutritionFacts.sugars, "");

  // Élément posé : traits et textes vectoriels dans sa boîte, toujours droit.
  const config = labelConfigInput({
    ...defaultLabelConfig("MIEL AISSA"),
    nutritionFacts: facts,
    elements: [
      {
        id: "nf-1",
        kind: "nutritionTable",
        x: 6,
        y: 4,
        widthMm: 50,
        rotation: 90,
      },
    ],
  });
  const scene = await buildLabelScene(product, config);
  const box = scene.boxes.find((b) => b.id === "nf-1");
  assert.ok(box);
  assert.equal(box.rotation, 0);
  assert.equal(box.width, 50);
  assert.ok(box.height > 30 && box.height < scene.height + 40);
  const mine = scene.elements.filter((e) => e.id === "nf-1");
  const texts = mine.filter((e) => e.kind === "text").map((e) => e.text);
  assert.ok(texts.includes("Valeur nutritive"));
  assert.ok(texts.includes("Nutrition Facts"));
  assert.ok(texts.includes("Calories 60"));
  assert.ok(texts.includes("17 g"));
  assert.ok(texts.includes("17 %"));
  assert.ok(texts.some((t) => t.startsWith("Pour 1 c. à soupe (21 g)")));
  assert.ok(!texts.some((t) => /undefined|NaN/.test(t)));
  for (const e of mine) {
    assert.ok(e.x >= box.x - 0.01 && e.y >= box.y - 3.5);
    if (e.kind === "rect") {
      assert.ok(e.x + e.width <= box.x + box.width + 0.01);
      assert.ok(e.y + e.height <= box.y + box.height + 0.01);
    }
  }
  const pdf = await labelPdf(scene, "roll", 1);
  assert.equal(new TextDecoder().decode(pdf.slice(0, 4)), "%PDF");
});

test("imprimeur : PDF CMJN vectoriel à taille réelle et contour SVG indépendant", async () => {
  const { PDFDocument, decodePDFRawStream } = await import("pdf-lib");
  const scene = await buildLabelScene(product, defaultLabelConfig("Essai"));
  const pdf = await PDFDocument.load(await labelPdf(scene, "cmyk", 1));
  assert.equal(pdf.getPageCount(), 1);
  const page = pdf.getPage(0);
  const pts = 72 / 25.4;
  const trim = page.getTrimBox();
  assert.ok(Math.abs(trim.width - scene.width * pts) < 0.001);
  assert.ok(Math.abs(trim.height - scene.height * pts) < 0.001);
  const [ref] = page.node.Contents().asArray();
  const content = Buffer.from(decodePDFRawStream(pdf.context.lookup(ref)).decode()).toString();
  assert.match(content, /0 0 0 1 k/);
  assert.doesNotMatch(content, / (rg|RG)\b/);
  assert.ok(cutLineSvg(scene).includes(`M0 0 H${scene.width} V${scene.height} H0 Z`));
  await assert.rejects(labelPdf(scene, "cmyk", 2), /une seule étiquette/);
});

test("imprimeur : images CMJN et masque de transparence", async (t) => {
  const { PDFDocument, PDFRawStream, PDFName, decodePDFRawStream } = await import("pdf-lib");
  const oldImage = globalThis.Image;
  const oldDocument = globalThis.document;
  t.after(() => {
    if (oldImage === undefined) delete globalThis.Image;
    else globalThis.Image = oldImage;
    if (oldDocument === undefined) delete globalThis.document;
    else globalThis.document = oldDocument;
  });
  globalThis.Image = class {
    naturalWidth = 1;
    naturalHeight = 1;
    async decode() {}
  };
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({
        drawImage() {},
        getImageData: () => ({ data: new Uint8ClampedArray([255, 0, 0, 128]) }),
      }),
    }),
  };
  const scene = {
    width: 180, height: 80,
    elements: [{ kind: "image", data: TINY_PNG, x: 10, y: 15, width: 20, height: 30, rotation: 90 }],
  };
  const pdf = await PDFDocument.load(await labelPdf(scene, "cmyk", 1));
  const image = pdf.context.enumerateIndirectObjects().map(([, object]) => object)
    .find((object) => object instanceof PDFRawStream &&
      object.dict.get(PDFName.of("ColorSpace")) === PDFName.of("DeviceCMYK"));
  assert.ok(image);
  assert.deepEqual([...decodePDFRawStream(image).decode()], [0, 255, 255, 0]);
  const mask = pdf.context.lookup(image.dict.get(PDFName.of("SMask")));
  assert.equal(mask.dict.get(PDFName.of("ColorSpace")), PDFName.of("DeviceGray"));
  assert.deepEqual([...decodePDFRawStream(mask).decode()], [128]);
});

test("symbole sur le devant de l'emballage : rappel fondé sur les % saisis seulement", async () => {
  const { nutritionSymbolReminder, symbolState, symbolCategoryInput, SYMBOL_THRESHOLDS } =
    await import("../dist/engine/nutrition-symbol.js");
  const { emptyNutritionFacts } = await import(
    "../dist/engine/nutrition-facts.js"
  );
  const facts = (o) => ({ ...emptyNutritionFacts(), ...o });
  // Seuils publiés par Santé Canada (guide pour l'industrie, tableau 4.1).
  assert.deepEqual(SYMBOL_THRESHOLDS, { general: 15, small: 10, mainDish: 30 });
  // Rien de saisi : aucun message, rien d'inventé.
  const none = nutritionSymbolReminder(facts({}));
  assert.equal(none.message, "");
  assert.equal(none.reached, false);
  // Seuil général : 15 % atteint (>=), 14,9 % non.
  let r = nutritionSymbolReminder(facts({ sugarsDv: "17", sodiumDv: "14,9" }));
  assert.equal(r.threshold, 15);
  assert.deepEqual(
    r.nutrients.map((n) => [n.key, n.state]),
    [["saturated", "missing"], ["sugars", "reached"], ["sodium", "below"]],
  );
  assert.match(r.message, /atteint pour : sucres\./);
  assert.match(r.message, /Aucun % saisi pour : gras saturés\./);
  assert.match(r.message, /Rappel seulement/);
  assert.doesNotMatch(r.message, /conforme/i);
  // Petite quantité de référence : 10 %.
  r = nutritionSymbolReminder(
    facts({ saturatedTransDv: "3", sugarsDv: "12", sodiumDv: "10" }),
    "small",
  );
  assert.match(r.message, /seuil de 10 % .* atteint pour : sucres et sodium\./);
  // Plat principal : 30 %.
  r = nutritionSymbolReminder(facts({ sugarsDv: "29", sodiumDv: "30" }), "mainDish");
  assert.deepEqual(r.nutrients.map((n) => n.state), ["missing", "below", "reached"]);
  // Sous tous les seuils : dit-le sans rien promettre.
  r = nutritionSymbolReminder(
    facts({ saturatedTransDv: "<1", sugarsDv: "0", sodiumDv: "2" }),
  );
  assert.equal(r.reached, false);
  assert.match(r.message, /aucun n'atteint le seuil de 15 %/);
  // « <20 » ne permet pas de trancher : jamais deviné.
  assert.equal(symbolState("<20", 15), "unclear");
  assert.equal(symbolState("<15", 15), "below");
  assert.equal(symbolState("15", 15), "reached");
  assert.equal(symbolCategoryInput("autre"), "general");
});
