# SC4NNER — audit de fiabilité scanner et checkpoint de finalisation
Date : 2026-12-13, 22:17 EST
Portée : SC4NNER uniquement. Lecture des sources GitHub/Drive, état production rapporté par checkpoint récent, fiabilité du flux scanner, prochaines preuves. Aucun changement applicatif.

## État vérifié
- Dépôt : takatakca/SC4NNER, main = f52abb719392a34568a09dc55dc0dfc76d02db73.
- PR #9 ouverte, tête 256033b66815b6db6e7761723996bf695ca12b63, base main; PR #10 ouverte, tête f44a5b1b7af637d83e47f6b1d82717fd2c5d8586, base main; PR #11 ouverte, tête 2fac2c61a46018212d4a46ad894154936c166406, empilée sur la branche de #9. Toutes mergeable=true lors de la lecture.
- PR #12 fermée, non fusionnée, draft, VALIDATION ONLY. Run 49102033157 : 2/2 jobs success, typecheck/build/tests et Docker/container health. Ne pas fusionner.
- CI exacte : #9 run 49013977201 success 2/2; #10 run 48320738412 success; #11 run 48459711761 success 2/2. Les jobs #9 et #12 ont été relus étape par étape et sont tous verts. Main n'a pas de run PR identifié dans le fetch par SHA.
- Ordre de fusion documenté : #9 commit de fusion → retarget #11 vers main et CI fraîche → #11 → #10, préserver les quatre lignes WORKLOG. Matt seul fusionne.
- Le checkpoint Drive 18:57 rapporte SC4NNER canonique, SC4NNER sslip et takatak.ca HTTP 503 sur les endpoints sondés; ancien ChatGPT Site 401. Cause non déterminée, aucun runtime SHA/DB/session lisible. Production NO-GO.
- Coolify non inspectable en lecture seule dans le contexte disponible : 0/5 contrôles actuels certifiés (source/branche, deploy-on-push, volume /app/data, noms de variables, rollback).
- DEPLOY.md décrit historiquement SQLite sc4nner.db et fichiers WAL/SHM dans /app/data. L'exigence technique globale PostgreSQL sur Coolify n'est pas satisfaite/validée par ces preuves. Bloquant de cohérence à résoudre avant certification.

## Lecture scanner — code main
- index.html : champ #scan sous « Tester une lecture de scanner », statut #scan-result.
- client.ts : écoute l'événement input; affiche immédiatement succès/attente en appelant barcodeMatchesScan(product(), value).
- src/label-config.ts : trim périphérique; comparaison SKU insensible à la casse; GTIN accepté uniquement s'il est numérique de 12 ou 13 chiffres, comparé après padStart(13, "0").
- tests/studio.test.mjs : test jsdom saisit SKU AISSA et déclenche input; il prouve le câblage simulé, pas l'usage d'un lecteur physique.
- tests/label-engine.test.mjs : couvre calcul/validation UPC-A/EAN-13, chiffre GS1, SVG, géométrie et PDF; cela ne prouve pas la lecture d'un code imprimé par un vrai lecteur.
- Aucun défaut de lecture n'a été reproduit. Les suffixes CR/LF/CRLF, préfixes, cadence, perte de focus, caractères de contrôle GS1/FNC1, scanner matériel, orientation sur pot et répétabilité ne sont pas prouvés dans les fichiers/tests consultés.

## Avancées de cette passe
- Création de GitHub issue #13 « Fiabilité du parcours scanner — matrice de tests et recette matérielle » avec état vérifié, limites des tests actuels, matrice de tests proposée, critères d'acceptation et bloqueurs.
- Aucun code, dépendance, migration, configuration, secret, déploiement, redémarrage, DNS ou fusion modifié.

## Matrice de certification à exécuter après restauration
1. UPC-A valide et EAN-13 valide; comparer aux valeurs de test non attribuées du moteur.
2. SKU interne valide; casse mixte; espaces périphériques.
3. Suffixes scanner CR, LF, CRLF et aucun suffixe; vitesse normale et haute.
4. Préfixes et caractères de contrôle; politique explicite GS1/FNC1, sans suppression silencieuse.
5. GTIN tronqué, trop long, non numérique, checksum invalide, checksum valide d'un autre produit.
6. SKU d'un autre produit, champ vide, double scan, scan pendant changement de produit.
7. Focus conservé après scan, focus perdu/repris, tabulation, lecteur reconnecté.
8. Statut accessible : l'ancien succès ne persiste pas après une entrée invalide/incomplète.
9. Aucune écriture d'inventaire, de modèle ou de sauvegarde déclenchée par le scan.
10. Test réel avec étiquette imprimée à 100 %, scanner USB/Bluetooth, pot fini; consigner modèle, symbologie, support, orientation, distance, essais et résultats répétés.

## Critères de sortie
- Tous les cas négatifs/positifs ont des tests automatisés reproductibles.
- Les paramètres de lecteur et suffixes sont documentés.
- Aucun succès périmé après lecture invalide/incomplète.
- Aucun effet secondaire sur stock ou données.
- Test matériel documenté sur code imprimé et pot fini.
- Runtime SHA, santé, release, session, sauvegarde persistante et isolation des identités sont certifiés séparément.

## Bloqueurs owner-only
1. Diagnostiquer le 503 depuis Coolify, sans exposer de valeurs secrètes; confirmer source/branche, volume et rollback.
2. Résoudre la divergence SQLite existante vs PostgreSQL requis, et approuver la stratégie de migration/backup avant toute opération.
3. Matt autorise l'ordre de fusion #9 → #11 → #10; ne pas fusionner #12.
4. Après redéploiement autorisé, exécuter la recette de session/deux identités, persistance, scanner, imprimante et pot.
5. Confirmer le chiffre GS1 Miel Aïssa avec le certificat (le calcul du dépôt indique 7, non 9; ne pas certifier sans certificat).
6. Fournir le gabarit d'imprimeur, profil ICC, fond perdu/ton direct et BAT pour PDF Print.

## Sources
- AGENTS.md: https://github.com/takatakca/SC4NNER/blob/main/AGENTS.md
- WORKLOG.md: https://github.com/takatakca/SC4NNER/blob/main/WORKLOG.md
- DEPLOY.md: https://github.com/takatakca/SC4NNER/blob/main/DEPLOY.md
- ORIGINE.md: https://github.com/takatakca/SC4NNER/blob/main/docs/ORIGINE.md
- Bridge: https://github.com/takatakca/SC4NNER/blob/main/docs/TAKATAK_V1_BRIDGE.md
- PR #9: https://github.com/takatakca/SC4NNER/pull/9
- PR #10: https://github.com/takatakca/SC4NNER/pull/10
- PR #11: https://github.com/takatakca/SC4NNER/pull/11
- Validation-only PR #12: https://github.com/takatakca/SC4NNER/pull/12
- Scanner reliability issue #13: https://github.com/takatakca/SC4NNER/issues/13
- Latest Drive checkpoint 18:57: https://docs.google.com/document/d/18zHqIu4pXyqDu0AlleAufigDL_8969r4uyvF7Xzv6Ks/edit
- Drive audit 23:59: https://docs.google.com/document/d/1JOtK9qpzYb2-YTmpzUiJyZ6f-YJor93vJDEODeUqCNk/edit
