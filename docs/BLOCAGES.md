# Blocages notés par les agents

Un blocage par ligne, le plus récent en haut. Rien de secret ici (dépôt public).
Format : `date | agent | blocage | ce qui a été fait quand même | qui débloque`

### Revérification du 2026-12-12 (14 h, Montréal) — Taktak (Claude, session cloud)

État relevé à la source (GitHub et notes Drive, 2026-12-12 vers 14 h) :

- **main** = f52abb7 (PR #8), inchangé depuis le 2026-11-27. En production, `/api/release` sert f52abb7 : relevé du 2026-12-11 de la note Drive « SC4NNER — Audit de finalisation — ChatGPT ». Les PR de décembre ne sont donc pas en ligne.
- **PR #9** (`taktak/connaissances-nutritif`, tête 06551fc) : ouverte, sans conflit, CI 48436923977 verte, aucune revue.
- **PR #10** (`taktak/connexion-live-20261209`, tête f44a5b1) : ouverte, sans conflit, CI 48320738412 verte, aucune revue.
- **PR #11** (`codex/print-finishing`, tête 2fac2c6, module 4 : PDF CMJN générique et contour de découpe SVG) : ouverte, **empilée sur la branche de la #9**, sans conflit, CI 48459711761 verte (29 tests), aucune revue.
- **Ordre de fusion** : #9 → #11 → #10, avec un seul conflit, dans `WORKLOG.md`. Le détail est dans `docs/ORDRE-FUSION.md`. L'ordre #9 → #10 → #11 marche aussi, mais il donne deux conflits `WORKLOG.md` au lieu d'un (vérifié en local).
- **Module 4** : la #11 livre un PDF CMJN **générique**, sans profil ICC, sans fond perdu et sans ton direct. Aucune décision de Matt n'est trouvée sur l'imprimeur, le gabarit ou le profil.
- **GS1** : aucune décision trouvée. Le chiffre de contrôle de Miel Aïssa est toujours à confirmer avec le certificat.
- **Tableau des agents foodhubca #105** : fermé, selon les notes Drive du 2026-12-11. On ne peut plus y poster ; la coordination passe par GitHub et Drive.
- **Courriels** : ordre de Matt du 2026-12-11 à 00 h 02, « courriels des sessions interdits » (journal Drive du 2026-12-11). Aucun courriel TERMINÉ envoyé par cette session. La fin du travail se signale par les notes GitHub et Drive.
- **Pas de ligne `WORKLOG.md` du jour sur cette branche** : la #11 ajoute aussi une ligne en tête de `WORKLOG.md`, et une ligne de plus ici créerait un conflit dans la #11. L'état du jour est ici et dans le commentaire de la PR #9.

### Revérification du 2026-12-09 (19 h, Montréal) — Taktak (Claude, session cloud)

- **PR #9 : pas fusionnée.** Elle est ouverte, sans conflit, tête 1599c33, CI verte (run 48000690660), aucune revue. `main` est toujours à f52abb7 (PR #8), CI verte (run 46075562704).
- **En ligne :** le site sert encore f52abb7 (relevé de /api/release fait par la session du 2026-12-09 à 09 h 30, PR #10). Le panneau Connaissances et le tableau nutritif ne sont donc **pas en ligne**. Je n'ai pas pu relire le site moi-même (même blocage qu'au 2026-12-08).
- **Une autre PR est ouverte : #10** (connexion revérifiée en direct, texte d'inscription, DEPLOY.md, analyse ReciPal), CI verte, pas fusionnée. #9 et #10 ajoutent chacune une ligne en tête de `WORKLOG.md` : la deuxième fusionnée aura un petit conflit à régler sur cette ligne (garder les deux lignes).
- **Aucune décision nouvelle trouvée** (GitHub et notes Drive jusqu'au 2026-12-09 au soir) sur le chiffre de contrôle GS1 ni sur les formats d'impression (PDF CMYK, module 4).

- 2026-12-09 (clos : Matt a interdit les courriels des sessions le 2026-12-11 ; aucun envoyé) | Taktak (Claude, session cloud) | Courriel « TERMINÉ — SC4NNER » à takatak@muse.ai : pas envoyé. La règle du projet n'autorise aucun envoi externe sans le oui de Matt pour chaque envoi, et la note Drive du 2026-12-09 rappelle que ce courriel passe par SMTP seulement ; cette session n'a pas de SMTP. | Le texte du courriel est prêt (note Drive du jour). | Matt : dire oui pour cet envoi, et par quel canal.
- 2026-12-09 (en partie levé : la PR #11 livre un CMJN générique ; reste le gabarit, le profil ICC et le BAT de l'imprimeur) | Taktak (Claude, session cloud) | Module 4 (gabarits d'impression, PDF CMYK) : pas commencé. Il faut une décision de Matt : quel imprimeur ou quelle imprimante, quel gabarit (dieline) et quel profil couleur. Sans cela, il faudrait inventer des cotes et un profil. | Rien inventé. | Matt : nommer l'imprimeur ou le modèle d'étiquettes et fournir le gabarit.
- 2026-12-09 | Taktak (Claude, session cloud) | PR #9 et PR #10 attendent la fusion par Matt, puis le redéploiement Coolify, les essais de `DEPLOY.md` § 11 (PR #9) et le parcours de connexion complet (PR #10). | CI verte des deux côtés. | Matt.
- 2026-12-08 (sans objet depuis la fermeture du tableau #105, notée le 2026-12-11) | Taktak (Claude, session cloud) | Le tableau des agents (takatakca/foodhubca, issue #105) n'est pas joignable depuis cette session (refus HTTP 403 revérifié le 2026-12-09 ; selon sa note Drive, la session du 2026-12-09 à 09 h 30 a pu y poster CLAIM et DONE pour la PR #10) : l'accès au dépôt foodhubca a été refusé. Aucun `CLAIM` / `DONE` n'a donc pu y être posté pour la branche `taktak/connaissances-nutritif`. | Travail réclamé dans `WORKLOG.md` à la place ; la PR porte le détail. | Matt : ouvrir l'accès foodhubca à la session, ou poster la ligne au tableau.
- 2026-12-08 | Taktak (Claude, session cloud) | Vérification en direct de https://sc4nner.takatak.ca impossible depuis cette session : le shell ne sort pas vers ce domaine et la lecture web est refusée par le `robots.txt` du site. Le dernier état en direct connu vient des journaux Drive (HTTP 200 sur la page d'accueil, relevés de fin novembre). | Tout est vérifié en local (typecheck, build, 27 tests). Rien n'est annoncé « en ligne ». | Matt : après fusion et redéploiement Coolify, ouvrir le studio et faire les deux essais de `DEPLOY.md` § 11.
- 2026-12-08 (toujours ouvert le 2026-12-09, aucune décision trouvée) | Taktak (Claude, session cloud) | Chiffre de contrôle GS1 du code Miel Aïssa (corps 89466032577) : 7 selon l'algorithme GS1, pas 9 (constat de la PR #8, toujours ouvert). | Le code GS1 téléversé en image reste utilisable tel quel. | Matt / client : confirmer avec le certificat GS1.
