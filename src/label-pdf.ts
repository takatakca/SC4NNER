import { PDFDocument, StandardFonts, cmyk, degrees, drawImage, rgb } from "pdf-lib";
import {
  POINTS_PER_MM as P,
  planLabelPages,
  rotatedAnchor,
  rotatePointCw,
  type LabelPaper,
  type LabelScene,
} from "./label-layout";
function cmykColour(r: number, g: number, b: number) {
  const max = Math.max(r, g, b);
  if (max === 0) return cmyk(0, 0, 0, 1);
  return cmyk((max - r) / max, (max - g) / max, (max - b) / max, 1 - max);
}

async function embedCmykImage(
  doc: PDFDocument,
  data: string,
) {
  const source = new Image();
  source.src = data;
  await source.decode();
  const width = source.naturalWidth;
  const height = source.naturalHeight;
  if (!width || !height || width * height > 12_000_000)
    throw new Error("Le PDF CMJN accepte les images jusqu’à 12 mégapixels.");
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Conversion des images CMJN indisponible.");
  context.drawImage(source, 0, 0);
  const { data: rgba } = context.getImageData(0, 0, width, height);
  const inks = new Uint8Array(rgba.length);
  const alpha = new Uint8Array(width * height);
  let transparent = false;
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const max = Math.max(r, g, b);
    if (max) {
      inks[i] = Math.round(255 * (max - r) / max);
      inks[i + 1] = Math.round(255 * (max - g) / max);
      inks[i + 2] = Math.round(255 * (max - b) / max);
    }
    inks[i + 3] = 255 - max;
    alpha[i / 4] = rgba[i + 3];
    transparent ||= rgba[i + 3] !== 255;
  }

  const imageAttrs = { Type: "XObject", Subtype: "Image", Width: width, Height: height, BitsPerComponent: 8 };
  const mask = transparent
    ? doc.context.register(doc.context.flateStream(alpha, { ...imageAttrs, ColorSpace: "DeviceGray" }))
    : undefined;
  return doc.context.register(doc.context.flateStream(inks, {
    ...imageAttrs,
    ColorSpace: "DeviceCMYK",
    ...(mask && { SMask: mask }),
  }));
}

export function cutLineSvg({ width, height }: Pick<LabelScene, "width" | "height">): string {
  // Half of the visual stroke may extend outside the trim. Keep the path itself
  // on the exact trim coordinates and reserve a small viewport margin.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width + 1}mm" height="${height + 1}mm" viewBox="-.5 -.5 ${width + 1} ${height + 1}"><path d="M0 0 H${width} V${height} H0 Z" fill="none" stroke="#ff00ff" stroke-width=".2"/></svg>`;
}

export async function labelPdf(
  scene: LabelScene,
  paper: LabelPaper | "cmyk",
  copies: number,
): Promise<Uint8Array> {
  const print = paper === "cmyk";
  if (print && copies !== 1)
    throw new Error("Le PDF CMJN contient une seule étiquette à taille réelle.");
  const layout = print ? null : planLabelPages(scene, paper, copies);
  const paint = print ? cmykColour : rgb;
  function colour(hex: string) {
    return paint(
      parseInt(hex.slice(1, 3), 16) / 255,
      parseInt(hex.slice(3, 5), 16) / 255,
      parseInt(hex.slice(5, 7), 16) / 255,
    );
  }
  const artwork = await PDFDocument.create();
  const normal = await artwork.embedFont(StandardFonts.Helvetica);
  const bold = await artwork.embedFont(StandardFonts.HelveticaBold);
  const page = artwork.addPage([scene.width * P, scene.height * P]);
  page.drawRectangle({
    x: 0,
    y: 0,
    width: scene.width * P,
    height: scene.height * P,
    color: paint(1, 1, 1),
  });
  for (const element of scene.elements) {
    if (element.kind === "image") {
      const width = element.width * P;
      const height = element.height * P;
      const anchor = rotatedAnchor(
        element.x * P + width / 2,
        (scene.height - element.y) * P - height / 2,
        width,
        height,
        element.rotation ?? 0,
      );
      const placement = {
        x: anchor.x, y: anchor.y, width, height, rotate: degrees(anchor.pdfDeg),
      };
      if (print) {
        const ref = await embedCmykImage(artwork, element.data);
        const imageKey = page.node.newXObject("Image", ref);
        page.pushOperators(...drawImage(imageKey, {
          ...placement, xSkew: degrees(0), ySkew: degrees(0),
        }));
      } else {
        const image = element.data.startsWith("data:image/png")
          ? await artwork.embedPng(element.data)
          : await artwork.embedJpg(element.data);
        page.drawImage(image, placement);
      }
    }
    if (element.kind === "textblock") {
      // Bloc de texte libre du studio visuel : chaque ligne tourne autour
      // du centre du bloc, comme dans l'aperçu.
      const cx = (element.x + element.width / 2) * P;
      const cy = (scene.height - element.y - element.height / 2) * P;
      element.lines.forEach((line, i) => {
        let px = (element.x + line.dx) * P;
        let py =
          (scene.height - (element.y + element.size + i * element.lineHeight)) *
          P;
        let rot = 0;
        if (element.rotation) {
          const p = rotatePointCw(cx, cy, px, py, element.rotation);
          px = p.x;
          py = p.y;
          rot = -element.rotation;
        }
        page.drawText(line.text.normalize("NFC"), {
          x: px,
          y: py,
          size: element.size * P,
          font: element.bold ? bold : normal,
          color: colour(element.colour),
          rotate: degrees(rot),
        });
      });
    }
    if (element.kind === "rect")
      page.drawRectangle({
        x: element.x * P,
        y: (scene.height - element.y - element.height) * P,
        width: element.width * P,
        height: element.height * P,
        color: colour(element.colour),
      });
    if (element.kind === "text")
      page.drawText(element.text.normalize("NFC"), {
        x: element.x * P,
        y: (scene.height - element.y) * P,
        size: element.size * P,
        font: element.bold ? bold : normal,
        color: colour(element.colour),
      });
    if (element.kind === "barcode") {
      for (const bar of element.bars) {
        const x = element.rotated
          ? element.x + element.height - bar.height
          : element.x + bar.x;
        const y = element.rotated ? element.y + bar.x : element.y;
        const width = element.rotated ? bar.height : bar.width;
        const height = element.rotated ? bar.width : bar.height;
        page.drawRectangle({
          x: x * P,
          y: (scene.height - y - height) * P,
          width: width * P,
          height: height * P,
          color: paint(0, 0, 0),
        });
      }
      const textSize = 3;
      const tx =
        (element.width - normal.widthOfTextAtSize(element.text, textSize)) / 2;
      const ty = element.barHeight + 4.5;
      page.drawText(element.text, {
        x:
          (element.rotated ? element.x + element.height - ty : element.x + tx) *
          P,
        y:
          (scene.height - (element.rotated ? element.y + tx : element.y + ty)) *
          P,
        size: textSize * P,
        font: normal,
        rotate: degrees(element.rotated ? -90 : 0),
        color: paint(0, 0, 0),
      });
    }
  }
  if (!layout) {
    const { width, height } = page.getSize();
    page.setTrimBox(0, 0, width, height);
    artwork.setTitle("SC4NNER — CMJN générique");
    return artwork.save();
  }
  const doc = await PDFDocument.create();
  doc.setTitle("TAKATAK product labels");
  doc.setSubject("Print at actual size / 100%. Do not fit to page.");
  doc.setProducer("TAKATAK Inventory - owned label renderer");
  const [embedded] = await doc.embedPdf(await artwork.save(), [0]);
  let remaining = copies;
  for (let i = 0; i < layout.pages; i++) {
    const sheet = doc.addPage([layout.width * P, layout.height * P]);
    for (const position of layout.positions) {
      if (!remaining--) break;
      if (layout.rotated)
        sheet.drawPage(embedded, {
          x: scene.height * P,
          y: 0,
          rotate: degrees(90),
        });
      else
        sheet.drawPage(embedded, {
          x: position.x * P,
          y: (layout.height - position.y - scene.height) * P,
        });
      if (paper !== "roll") {
        // Crop marks are outside the label, including its barcode quiet zones.
        for (const [cx, cy] of [
          [position.x, position.y],
          [position.x + scene.width, position.y],
          [position.x, position.y + scene.height],
          [position.x + scene.width, position.y + scene.height],
        ]) {
          const left = cx === position.x,
            top = cy === position.y;
          sheet.drawLine({
            start: {
              x: (cx + (left ? -2 : 0.5)) * P,
              y: (layout.height - cy) * P,
            },
            end: {
              x: (cx + (left ? -0.5 : 2)) * P,
              y: (layout.height - cy) * P,
            },
            thickness: 0.25,
            color: rgb(0.5, 0.5, 0.5),
          });
          sheet.drawLine({
            start: {
              x: cx * P,
              y: (layout.height - cy - (top ? -2 : 0.5)) * P,
            },
            end: { x: cx * P, y: (layout.height - cy - (top ? -0.5 : 2)) * P },
            thickness: 0.25,
            color: rgb(0.5, 0.5, 0.5),
          });
        }
      }
    }
  }
  return doc.save();
}
