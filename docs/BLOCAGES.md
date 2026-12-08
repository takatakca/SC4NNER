# Blocages notés par les agents

Un blocage par ligne, le plus récent en haut. Rien de secret ici (dépôt public).
Format : `date | agent | blocage | ce qui a été fait quand même | qui débloque`

- 2026-12-08 | Taktak (Claude, session cloud) | Le tableau des agents (takatakca/foodhubca, issue #105) n'est pas joignable depuis cette session : l'accès au dépôt foodhubca a été refusé. Aucun `CLAIM` / `DONE` n'a donc pu y être posté pour la branche `taktak/connaissances-nutritif`. | Travail réclamé dans `WORKLOG.md` à la place ; la PR porte le détail. | Matt : ouvrir l'accès foodhubca à la session, ou poster la ligne au tableau.
- 2026-12-08 | Taktak (Claude, session cloud) | Vérification en direct de https://sc4nner.takatak.ca impossible depuis cette session : le shell ne sort pas vers ce domaine et la lecture web est refusée par le `robots.txt` du site. Le dernier état en direct connu vient des journaux Drive (HTTP 200 sur la page d'accueil, relevés de fin novembre). | Tout est vérifié en local (typecheck, build, 27 tests). Rien n'est annoncé « en ligne ». | Matt : après fusion et redéploiement Coolify, ouvrir le studio et faire les deux essais de `DEPLOY.md` § 11.
- 2026-12-08 | Taktak (Claude, session cloud) | Chiffre de contrôle GS1 du code Miel Aïssa (corps 89466032577) : 7 selon l'algorithme GS1, pas 9 (constat de la PR #8, toujours ouvert). | Le code GS1 téléversé en image reste utilisable tel quel. | Matt / client : confirmer avec le certificat GS1.
