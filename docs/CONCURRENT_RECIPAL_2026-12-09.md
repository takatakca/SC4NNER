# Analyse d'un concurrent direct — ReciPal

— Taktak (Claude Fable 5.2) · 2026-12-09 · sources publiques seulement, relevées le 2026-12-09. Rien n'a été acheté ni essayé avec un compte.

## Pourquoi ReciPal

ReciPal (recipal.com) vise le même client que SC4NNER : le petit producteur alimentaire qui doit sortir une étiquette prête à imprimer. C'est l'outil en ligne le plus installé du créneau, et il couvre le Canada.

## Ce que ReciPal offre (d'après son site et son aide)

- Tableau de la valeur nutritive aux formats FDA et ACIA. Formats canadiens : vertical, linéaire, horizontal, double colonne, agrégé, 100 g ; anglais, français ou bilingue.
- Liste d'ingrédients en anglais et en français.
- Symbole nutritionnel canadien sur le devant de l'emballage, avec détection automatique des nutriments visés.
- Analyse nutritionnelle calculée à partir de la recette (base d'ingrédients), sans laboratoire.
- Calcul du coût de revient : ingrédients, emballage, main-d'œuvre, frais généraux.
- Export PDF ou PNG prêt à imprimer ; partenariat avec Avery pour l'étiquette complète.
- Générateur de tableau gratuit, sans inscription, pour qui connaît déjà ses valeurs.

## Prix (fiche Capterra Canada, en dollars américains)

- 19 $ par recette (formule à l'unité)
- Business : 49 $ par mois
- Business Pro : 99 $ par mois

À revérifier sur recipal.com avant toute décision de prix : la fiche Capterra peut être en retard.

## Comparaison avec SC4NNER

| Sujet | ReciPal | SC4NNER (main f52abb7) |
|---|---|---|
| Tableau de la valeur nutritive | Généré, nombreux formats ACIA | Image téléversée ; tableau généré dans la PR #9 (ouverte, pas fusionnée) |
| Analyse depuis la recette | Oui | Non (règle du dépôt : rien d'inventé sur une étiquette) |
| Étiquette complète (mise en page, logo, glisser-déposer) | Non, renvoie vers Avery | Oui (studio visuel, PR #8) |
| Code-barres GS1 / UPC / EAN avec chiffre de contrôle | Pas annoncé sur les pages lues | Oui |
| Essai de lecture au scanner | Pas annoncé | Oui |
| Lien avec un inventaire | Non | Oui (inventaire TAKATAK V1) |
| Français d'abord, Québec | Interface en anglais | Oui, guides Québec (miel) |
| Coût de revient | Oui | Non |
| Symbole sur le devant de l'emballage | Oui | Non |
| Prix | 19 $ US / recette, 49–99 $ US / mois | Gratuit (droit `sc4nner_free`) |

## Ce qu'on en tire (propositions, pas des décisions)

1. **Finir le tableau nutritif généré** (PR #9) : c'est le cœur de l'offre de ReciPal, et le trou le plus visible chez nous.
2. **Ajouter le symbole nutritionnel canadien sur le devant de l'emballage** : ReciPal l'a déjà. La saisie reste déclarée par l'utilisateur, sans promesse de conformité.
3. **Garder notre avantage** : l'étiquette entière dans un seul outil (mise en page + code-barres + essai de lecture + inventaire), en français. ReciPal s'arrête au tableau et renvoie ailleurs pour le reste.
4. **Ne pas copier l'analyse par recette** sans décision du propriétaire : elle produit des valeurs calculées, ce que la règle « rien d'inventé sur une étiquette » interdit aujourd'hui.

## Voisins du créneau (non analysés en détail)

- Labelify : outil canadien, tableaux bilingues à partir de recettes, formats ACIA et symbole sur le devant.
- Food Label Maker (foodlabelmaker.com/en-ca) : tableaux ACIA bilingues, icônes d'allergènes, coût de revient.

## Sources

- https://recipal.com/
- https://support.recipal.com/help/canadian-nutrition-labels
- https://www.recipal.com/resources
- https://www.capterra.ca/software/173924/recipal
- https://www.capterra.ca/software/1067892/Labelify
- https://foodlabelmaker.com/en-ca/
