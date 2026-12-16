/**
 * Rappel facultatif : symbole nutritionnel sur le devant de l'emballage.
 *
 * Le studio compare seulement les % de la valeur quotidienne que
 * l'utilisateur a saisis lui-même aux seuils publiés par Santé Canada
 * (Guide pour l'industrie sur l'étiquetage du symbole nutritionnel sur le
 * devant de l'emballage, tableau 4.1) : 15 % en général, 10 % quand la
 * quantité de référence est de 30 g ou 30 mL ou moins, 30 % pour un plat
 * principal (quantité de référence de 200 g ou plus).
 *
 * Il ne calcule aucun % VQ, ne dessine pas le symbole, ne décide pas si le
 * produit est exempté et ne certifie rien : c'est un rappel, jamais un
 * blocage. Le seuil officiel s'applique à la quantité de référence ou à la
 * portion, selon la plus grande, et aux gras saturés seuls ; le % saisi ici
 * couvre « saturés + trans » et la portion du tableau. À faire vérifier.
 */
import type { NutritionFacts } from "./nutrition-facts";

export const SYMBOL_THRESHOLDS = {
  general: 15,
  small: 10,
  mainDish: 30,
} as const;
export type SymbolCategory = keyof typeof SYMBOL_THRESHOLDS;

export const SYMBOL_CATEGORY_LABELS: Record<SymbolCategory, string> = {
  general: "Aliment préemballé en général — seuil de 15 % VQ",
  small: "Quantité de référence de 30 g ou 30 mL ou moins — seuil de 10 % VQ",
  mainDish:
    "Plat principal, quantité de référence de 200 g ou plus — seuil de 30 % VQ",
};

export function symbolCategoryInput(value: unknown): SymbolCategory {
  return value === "small" || value === "mainDish" ? value : "general";
}

export type SymbolNutrient = "saturated" | "sugars" | "sodium";
/**
 * reached : le % saisi atteint le seuil ; below : il est sous le seuil ;
 * missing : aucun % saisi ; unclear : saisie du type « <20 » qui ne permet
 * pas de trancher.
 */
export type SymbolState = "reached" | "below" | "missing" | "unclear";

const NUTRIENTS: {
  key: SymbolNutrient;
  field: keyof NutritionFacts;
  fr: string;
  en: string;
}[] = [
  { key: "saturated", field: "saturatedTransDv", fr: "gras saturés", en: "saturated fat" },
  { key: "sugars", field: "sugarsDv", fr: "sucres", en: "sugars" },
  { key: "sodium", field: "sodiumDv", fr: "sodium", en: "sodium" },
];

export function symbolState(text: string, threshold: number): SymbolState {
  const raw = text.trim();
  if (raw === "") return "missing";
  const lessThan = raw.startsWith("<");
  const value = Number(raw.replace("<", "").trim().replace(",", "."));
  if (!Number.isFinite(value)) return "missing";
  if (lessThan) return value <= threshold ? "below" : "unclear";
  return value >= threshold ? "reached" : "below";
}

export type SymbolReminder = {
  category: SymbolCategory;
  threshold: number;
  nutrients: { key: SymbolNutrient; fr: string; en: string; state: SymbolState }[];
  /** Au moins un % saisi atteint le seuil. */
  reached: boolean;
  /** Texte du rappel, français d'abord. Vide si aucun % n'a été saisi. */
  message: string;
};

const list = (items: string[]) =>
  items.length <= 1
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;

export function nutritionSymbolReminder(
  facts: NutritionFacts,
  categoryInput: unknown = "general",
): SymbolReminder {
  const category = symbolCategoryInput(categoryInput);
  const threshold = SYMBOL_THRESHOLDS[category];
  const nutrients = NUTRIENTS.map((n) => ({
    key: n.key,
    fr: n.fr,
    en: n.en,
    state: symbolState(facts[n.field] ?? "", threshold),
  }));
  const of = (state: SymbolState) =>
    nutrients.filter((n) => n.state === state).map((n) => n.fr);
  const reached = of("reached");
  const unclear = of("unclear");
  const missing = of("missing");
  const parts: string[] = [];
  if (missing.length < nutrients.length) {
    if (reached.length)
      parts.push(
        `D'après les % que vous avez saisis, le seuil de ${threshold} % de la valeur quotidienne est atteint pour : ${list(reached)}. Le symbole nutritionnel sur le devant de l'emballage (« Élevé en / High in ») pourrait être exigé.`,
      );
    else if (!unclear.length)
      parts.push(
        `D'après les % que vous avez saisis, aucun n'atteint le seuil de ${threshold} % de la valeur quotidienne.`,
      );
    if (unclear.length)
      parts.push(`Saisie à préciser (valeur « < ») pour : ${list(unclear)}.`);
    if (missing.length) parts.push(`Aucun % saisi pour : ${list(missing)}.`);
    parts.push(
      "Rappel seulement : le studio ne calcule pas les %, ne dessine pas le symbole et ne juge pas les exemptions. Le seuil officiel vise la quantité de référence ou la portion, selon la plus grande, et les gras saturés seuls. À vérifier dans le guide de Santé Canada avant la vente.",
    );
  }
  return {
    category,
    threshold,
    nutrients,
    reached: reached.length > 0,
    message: parts.join(" "),
  };
}
