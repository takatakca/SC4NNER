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


## Mise à jour du benchmark — 2026-12-13 23:42 EST

Cette section actualise les prix et les capacités à partir des pages publiques officielles consultées le 2026-12-13. Elle corrige les prix historiques ci-dessus; elle ne remplace pas les observations datées du 2026-12-09. Aucun compte ReciPal n'a été créé, aucun achat ni essai payant effectué.

### ReciPal — faits publics actuels

- **Prix affichés en USD** : Single Serving 29 $ US par recette; Business 59 $ US/mois (49 $ US/mois facturé annuellement), 1 utilisateur et 50 recettes/mois; Business Plus 129 $ US/mois (107 $ US/mois facturé annuellement), 5 utilisateurs et recettes illimitées. La page annonce un accès gratuit d'essai/une recette gratuite selon la formule; vérifier les conditions exactes à l'inscription avant toute comparaison commerciale.
- **Nutrition** : formats CFIA/Canada verticaux, horizontaux et linéaires en anglais, français et bilingue; la page produit énumère aussi les formats FDA/CFIA, y compris double colonne et 100 g. ReciPal calcule les nutriments depuis une recette et sa base d'ingrédients; son AI Jumpstart propose de faire correspondre les ingrédients et quantités.
- **Données de produit** : listes d'ingrédients et allergènes générés depuis les recettes, ingrédients personnalisés, sous-recettes, ajustements de rendement/perte d'humidité, rapports nutritionnels détaillés et API.
- **Opérations** : coût par recette/lot/emballage, main-d'œuvre et frais généraux; inventaire, lots/traçabilité, production et bons de commande sont aussi annoncés dans les pages ReciPal.
- **Codes-barres** : ReciPal annonce la génération en un clic de UPC-A, EAN-13 et Code 128. La documentation publique consultée ne démontre pas un parcours de validation par lecture d'un scanner physique; absence de preuve publique n'est pas preuve d'absence de fonction.
- **Portée du design** : ReciPal décrit ses sorties comme des panneaux/éléments d'information nutritionnelle à télécharger (PDF/PNG) et à placer dans l'artwork du paquet. Son propre comparatif publié indique que ReciPal n'est pas un outil de package design. Donc ne pas le décrire comme dépourvu de personnalisation, mais son offre publique ne démontre pas le canevas complet multi-panneaux et glisser-déposer de SC4NNER.

### Comparaison mise à jour — périmètre réellement prouvé

| Capacité | ReciPal (pages publiques) | SC4NNER — état GitHub vérifié |
|---|---|---|
| Nutrition facts Canada | Calcul de recette, formats CFIA, variantes FR/EN/bilingues | PR #9 ouverte : panneau vectoriel bilingue à valeurs saisies par l'utilisateur; aucun calcul nutritionnel automatique |
| Analyse nutritionnelle depuis recette | Oui, base ingrédients + AI Jumpstart | Non, et ne pas ajouter de valeurs calculées/inventées sans décision du propriétaire |
| Ingrédients/allergènes | Génération depuis la recette annoncée | Ne pas assimiler les champs de l'étiquette à une génération automatique équivalente |
| Coût de revient | Oui, coût recette/lot/emballage et historique | Pas d'équivalent confirmé dans le périmètre SC4NNER audité |
| Inventaire/traçabilité | Gestion d'inventaire, lots et production annoncée | Lecture seule depuis l'inventaire TAKATAK V1; SC4NNER ne modifie pas le stock |
| Codes-barres | Génération UPC-A, EAN-13, Code 128 annoncée | Génération GS1/UPC/EAN et contrôle de chiffre sur main f52abb7 |
| Lecture scanner | Aucun essai matériel ou parcours de vérification physique trouvé dans les pages publiques examinées | Champ de test présent; preuve automatisée jsdom seulement. Issue #13 exige la matrice complète et une recette matérielle réelle |
| Design complet du paquet | Personnalisation des panneaux; pas un outil de package design selon la page comparative de ReciPal | Studio multi-éléments, logo, images, déplacement/redimensionnement/rotation et PDF sur main après PR #8 |
| PDF/print | PDF/PNG des panneaux nutritionnels | PDF standard sur main; PDF CMJN et dieline dans PR #11 ouverte, pas en production |
| Prix | 29 $ US/recette; 59/129 $ US mensuel ou 49/107 $ annuel | Droit gratuit sc4nner_free; pas de tarif payant à comparer |

### Décision stratégique recommandée — sans exécution ni nouvelle promesse

1. Préserver l'avantage SC4NNER : studio complet et tactile, code-barres, essai de lecture et pont d'inventaire TAKATAK V1, avec interface française d'abord.
2. Conserver l'ordre existant et owner-only des PR #9 → #11 → #10. Ne pas fusionner, fermer ni réordonner.
3. Terminer le panneau nutritif de #9 comme outil de mise en page à partir de valeurs fournies, sans prétendre calculer ou certifier la conformité.
4. Garder la recette de scanner physique de l'issue #13 distincte des tests simulés; aucun appareil n'a encore été certifié.
5. Considérer le symbole nutritionnel avant (front-of-package), le coût de revient et les fonctions de lot/traçabilité comme des écarts concurrentiels à faire décider par Matt, pas comme des autorisations d'implémentation.
6. Ne pas copier AI Jumpstart ou les calculs de recette sans une décision explicite du propriétaire et une source de données autorisée.

### Sources publiques consultées

- ReciPal pricing (prix courants affichés) : https://www.recipal.com/pricing
- ReciPal product/features (nutrition, API, allergènes, coût, inventaire, codes-barres) : https://www.recipal.com/nutrition-label-software/
- ReciPal FAQ (formats, export, fonctions et premier accès) : https://www.recipal.com/faq
- ReciPal Canadian nutrition labels (formats anglais/français/bilingues) : https://support.recipal.com/help/canadian-nutrition-labels
- ReciPal own market comparison (limits package design; self-published, therefore not independent) : https://www.recipal.com/blog/features/best-food-software

