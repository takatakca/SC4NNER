# Origine du code

Source : `takatakca/takatak-v1`, PR #218 « feat(inventory): add owned product, barcode and wraparound label workflow », fusionnée dans `main` le 2026-11-13 à 02:16 UTC, commit `ecc7d481f4a0ad571e97fcb475256458a522f652` (tête de branche `e844321a04fb8ab7830f2f421ea2488ab73a077e`).

## Fichiers repris

| Ici | Dans takatak-v1 | Changement |
|---|---|---|
| `index.html` | `tools/etiquettes-web/index.html` | Titre et bandeau : « SC4NNER par TAKATAK » |
| `client.ts` | `tools/etiquettes-web/client.ts` | Aucun |
| `worker.mjs` | `tools/etiquettes-web/worker.mjs` | L'espace vient du serveur (`WORKSPACE_ID`) quand il est défini, sinon de l'en-tête de l'ancien hébergement |
| `build.mjs` | `tools/etiquettes-web/build.mjs` | Manifeste de l'ancien hébergement retiré ; construction possible sous Windows |
| `src/*.ts` | `tools/etiquettes-web/src/*.ts` | Aucun. Même code que `src/lib/inventory/*.ts` de V1, aux chemins d'import près |
| `drizzle/` | `tools/etiquettes-web/drizzle/` | Aucun |
| `tests/studio.test.mjs` | `tools/etiquettes-web/tests.mjs` | Chemins seulement |
| `docs/MIEL_AISSA_*.md`, `docs/TAKATAK_INVENTORY*.md` | `docs/` | Aucun |
| `docs/registres-quebec/` | `docs/inventory-quebec-templates/` | Aucun |
| `docs/dossier-quebec/` | `public/inventory/` | Aucun |
| `docs/PUBLICATION_SITES_2026-10-20.md` | `tools/etiquettes-web/DEPLOYMENT.md` | Aucun |
| `BRAND.md` | `takatakca/C4ISSE` → `BRAND.md` | Aucun |

## Nouveau dans ce dépôt

`server.mjs`, `server/app.mjs` (serveur Node, base SQLite, `/api/release`, blocage par adresse), `tests/server.test.mjs`, `scripts/hash-password.mjs`, `scripts/dev.mjs`, `Dockerfile`, `tsconfig.json`, `.env.example`, `README.md`, `AGENTS.md`, `DEPLOY.md`, `WORKLOG.md`.

## Resté dans takatak-v1

Le module du tableau de bord n'est pas copié ici, parce qu'il dépend de la connexion, des espaces et de la base de V1 :

- Écrans : `src/app/dashboard/inventory/` (inventaire, `labels`, `labels/setup`, `quebec`).
- Composants : `src/components/inventory/` (`inventory-workspace.tsx`, `label-studio.tsx`, `label-preview.tsx`, `quebec-review.tsx`).
- API : `src/app/api/inventory/` (`products`, `stock`, `labels`).
- Base : `src/lib/db/inventory.ts`, migrations `20261020152736_takatak_inventory` et `20261020154310_inventory_label_layout`.
- Tests : `scripts/inventory-tests.ts`, `scripts/inventory-label-tests.ts`, `scripts/inventory-db-tests.ts`.

La PR #218 indique que ces deux migrations n'ont été appliquées que sur une base locale jetable. Leur application sur la base hébergée de V1 relève du coordinateur de publication de V1.

## Divergence du moteur d'étiquettes (2026-11-14)

Le moteur `src/` de ce dépôt a évolué sans report dans `takatak-v1/src/lib/inventory` (ordre du propriétaire : ne pas toucher takatak-v1 dans cette passe) : champs de configuration `logoImage` / `logoRatio` / `logoWidthMm` (logo d'entreprise imprimé sur le panneau avant), preset miel pur (`honeyPreset`, `noBestBefore`, mention d'ingrédient unique « Miel / Honey »), et contournements de prérequis consignés au modèle (`overrides`, créés uniquement par l'endpoint serveur dédié, jamais par une sauvegarde ordinaire). À reporter dans V1 lors d'une passe dédiée, si le propriétaire le demande.

## Divergence du moteur d'étiquettes (2026-11-27)

Le moteur `src/` de ce dépôt a de nouveau évolué sans report dans `takatak-v1/src/lib/inventory` (même ordre du propriétaire : ne pas toucher takatak-v1 dans cette passe ; branche `taktak/studio-visuel-canva`, issue #7) :

- **Studio visuel** : éléments placés librement (`elements` dans la configuration : texte, logo, affiche nutritive, code-barres généré, code-barres/QR en image, image libre), fond personnalisé (`background`, `backgroundImage`, `backgroundRatio`), nouveau genre d'élément de scène `textblock`, boîtes de sélection (`scene.boxes`) et rotation autour du centre respectée dans l'aperçu SVG et le PDF (`rotatedAnchor`, `rotatePointCw`).
- **Vérifications non bloquantes** : `buildLabelScene` ne produit plus d'état « épreuve » (`draft` toujours faux, plus de bandeau) ; `labelReadiness` ne sert qu'à la liste des points à vérifier (facultatif). Les `overrides` ne sont plus que de l'historique lu dans les anciens modèles.
- **GS1 durci** : `gtinCheckDigit`, `completeRetailBarcode`, `upcA`, `retailBarcode`, `barcodeSvg` dans `barcodes.ts` ; `ean13` complète ou valide le chiffre de contrôle au lieu d'accepter n'importe quels 13 chiffres ; `normalizeGtin` réutilise le même algorithme et ses messages sont en français.
- **Build** : `build.mjs` produit aussi `dist/engine/` (paquet du moteur pour les tests unitaires Node).

À reporter dans V1 lors d'une passe dédiée, si le propriétaire le demande.

## Divergence du moteur d'étiquettes (2026-12-08)

Nouvel écart, toujours sans report dans `takatak-v1/src/lib/inventory` (branche `taktak/connaissances-nutritif`, issue #7 module 2) :

- **Tableau de la valeur nutritive généré** : nouveau fichier `src/nutrition-facts.ts` (saisie validée, lignes du tableau bilingue, aucune valeur calculée ni inventée), champ de configuration `nutritionFacts`, genre d'élément placé `nutritionTable` dessiné en traits et textes vectoriels par `nutritionTableElements` (`label-layout.ts`), toujours droit.
- `labelReadiness` : l'option « Tableau approuvé fourni » n'affiche plus le rappel si des valeurs ont été saisies pour le tableau généré (rappel facultatif, jamais bloquant).
- `build.mjs` empaquette aussi `src/nutrition-facts.ts` dans `dist/engine/`.
- **Rappel du symbole sur le devant de l'emballage** (branche `taktak/symbole-nutritionnel-20261216`, 2026-12-16) : nouveau fichier `src/nutrition-symbol.ts`, sans équivalent dans `takatak-v1/src/lib/inventory`. Il ne change aucun fichier partagé du moteur ; `build.mjs` l'empaquette dans `dist/engine/`.

À reporter dans V1 lors d'une passe dédiée, si le propriétaire le demande.

## Export imprimeur SC4NNER (2026-12-09)

`src/label-pdf.ts` ajoute un export d'une étiquette à la cote, en DeviceCMYK avec noir 100 % K, et un tracé rectangulaire SVG autonome. Écart conservé dans SC4NNER pour cette passe. Aucun report dans le moteur de takatak-v1.
