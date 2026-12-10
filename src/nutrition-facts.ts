/**
 * Tableau de la valeur nutritive généré (module 2 de l'issue #7).
 *
 * Le studio met en forme, en bilingue français / anglais, les valeurs que
 * l'utilisateur saisit lui-même. Il n'invente rien : aucune valeur, aucun
 * calcul de % de la valeur quotidienne, aucun arrondi réglementaire. Un
 * champ vide reste vide sur l'étiquette. La mise en forme s'inspire du
 * format standard bilingue canadien ; elle ne certifie pas la conformité
 * (dimensions, règles d'arrondi, choix du format et exemptions sont à
 * faire vérifier avant la vente).
 */
import { ServiceError } from "./service-error";

export type NutritionFacts = {
  servingFr: string;
  servingEn: string;
  calories: string;
  fat: string;
  fatDv: string;
  saturated: string;
  trans: string;
  saturatedTransDv: string;
  carbohydrate: string;
  fibre: string;
  fibreDv: string;
  sugars: string;
  sugarsDv: string;
  protein: string;
  cholesterol: string;
  sodium: string;
  sodiumDv: string;
  potassium: string;
  potassiumDv: string;
  calcium: string;
  calciumDv: string;
  iron: string;
  ironDv: string;
};

export const NUTRITION_FACT_KEYS = [
  "servingFr",
  "servingEn",
  "calories",
  "fat",
  "fatDv",
  "saturated",
  "trans",
  "saturatedTransDv",
  "carbohydrate",
  "fibre",
  "fibreDv",
  "sugars",
  "sugarsDv",
  "protein",
  "cholesterol",
  "sodium",
  "sodiumDv",
  "potassium",
  "potassiumDv",
  "calcium",
  "calciumDv",
  "iron",
  "ironDv",
] as const satisfies readonly (keyof NutritionFacts)[];

export function emptyNutritionFacts(): NutritionFacts {
  return Object.fromEntries(
    NUTRITION_FACT_KEYS.map((k) => [k, ""]),
  ) as NutritionFacts;
}

/** Une quantité saisie : vide, ou un nombre (virgule ou point), « <1 » permis. */
const AMOUNT = /^(<\s?)?\d{1,4}([.,]\d{1,2})?$/;
/** Portion : texte libre court, lettres latines, chiffres et ponctuation simple. */
const SERVING = /^[\p{L}\p{N} .,'’()\/%+-]{0,60}$/u;

export function nutritionFactsInput(value: unknown): NutritionFacts {
  const result = emptyNutritionFacts();
  if (value === undefined || value === null || value === "") return result;
  if (typeof value !== "object" || Array.isArray(value))
    throw new ServiceError(
      "invalid_input",
      "Le tableau de la valeur nutritive est invalide.",
    );
  const v = value as Record<string, unknown>;
  for (const key of NUTRITION_FACT_KEYS) {
    const raw = v[key] ?? "";
    if (typeof raw !== "string")
      throw new ServiceError(
        "invalid_input",
        "Le tableau de la valeur nutritive est invalide.",
      );
    const text = raw.trim();
    const ok =
      key === "servingFr" || key === "servingEn"
        ? SERVING.test(text)
        : text === "" || AMOUNT.test(text);
    if (!ok)
      throw new ServiceError(
        "invalid_input",
        key === "servingFr" || key === "servingEn"
          ? "La portion doit tenir en 60 caractères simples."
          : "Les valeurs nutritives sont des nombres (ex. 12, 0,5 ou <1).",
      );
    result[key] = text;
  }
  return result;
}

/** Vrai quand au moins une valeur nutritive (hors portion) a été saisie. */
export function hasNutritionValues(facts: NutritionFacts): boolean {
  return NUTRITION_FACT_KEYS.some(
    (k) => k !== "servingFr" && k !== "servingEn" && facts[k] !== "",
  );
}

/** Ligne du tableau prête à mettre en page. */
export type NutritionRow =
  | {
      kind: "nutrient";
      label: string;
      /** Quantité avec unité, ou vide si l'utilisateur n'a rien saisi. */
      amount: string;
      /** « 12 % », ou vide. */
      dv: string;
      indent: boolean;
      bold: boolean;
      /** Le % couvre aussi la ligne suivante (saturés + trans). */
      joinNext?: boolean;
    }
  | { kind: "rule"; weight: "thin" | "medium" | "thick" };

const withUnit = (value: string, unit: string) =>
  value ? `${value.replace(".", ",")} ${unit}` : "";
const percent = (value: string) =>
  value ? `${value.replace(".", ",")} %` : "";

/** Les lignes du tableau, dans l'ordre du format standard bilingue. */
export function nutritionRows(f: NutritionFacts): NutritionRow[] {
  const n = (
    label: string,
    amount: string,
    dv = "",
    indent = false,
    bold = false,
    joinNext = false,
  ): NutritionRow => ({
    kind: "nutrient",
    label,
    amount,
    dv,
    indent,
    bold,
    ...(joinNext ? { joinNext } : {}),
  });
  const thin: NutritionRow = { kind: "rule", weight: "thin" };
  return [
    n("Lipides / Fat", withUnit(f.fat, "g"), percent(f.fatDv), false, true),
    thin,
    n("saturés / Saturated", withUnit(f.saturated, "g"), percent(f.saturatedTransDv), true, false, true),
    n("+ trans / Trans", withUnit(f.trans, "g"), "", true),
    thin,
    n("Glucides / Carbohydrate", withUnit(f.carbohydrate, "g"), "", false, true),
    thin,
    n("Fibres / Fibre", withUnit(f.fibre, "g"), percent(f.fibreDv), true),
    thin,
    n("Sucres / Sugars", withUnit(f.sugars, "g"), percent(f.sugarsDv), true),
    thin,
    n("Protéines / Protein", withUnit(f.protein, "g"), "", false, true),
    thin,
    n("Cholestérol / Cholesterol", withUnit(f.cholesterol, "mg"), "", false, true),
    thin,
    n("Sodium", withUnit(f.sodium, "mg"), percent(f.sodiumDv), false, true),
    { kind: "rule", weight: "thick" },
    n("Potassium", withUnit(f.potassium, "mg"), percent(f.potassiumDv)),
    thin,
    n("Calcium", withUnit(f.calcium, "mg"), percent(f.calciumDv)),
    thin,
    n("Fer / Iron", withUnit(f.iron, "mg"), percent(f.ironDv)),
    { kind: "rule", weight: "thick" },
  ];
}

export const NUTRITION_TITLE = ["Valeur nutritive", "Nutrition Facts"];
export const NUTRITION_DV_HEADER = "% valeur quotidienne* / % Daily Value*";
export const NUTRITION_FOOTNOTE =
  "*5 % ou moins c'est peu, 15 % ou plus c'est beaucoup / *5% or less is a little, 15% or more is a lot";

export function servingLine(f: NutritionFacts): string {
  const fr = f.servingFr ? `Pour ${f.servingFr}` : "Pour";
  const en = f.servingEn ? `Per ${f.servingEn}` : "Per";
  return `${fr} / ${en}`;
}
