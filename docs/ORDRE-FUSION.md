# Ordre de fusion proposé — PR #9, #11, #10

> **Archive du 12 décembre.** Ne plus appliquer cet ordre. Les PR #9 et #10 ont rejoint `main`. La PR #11 a rejoint la branche de #9 après son intégration. Voir [la vérification du 20 décembre](ops/SC4NNER-503-RECOVERY-RUNBOOK-2026-12-13.md#stage-4--pr-integration-gate-separate-from-incident-recovery).

Préparé le 2026-12-10 et revérifié le 2026-12-12 vers 14 h (Montréal) par Taktak (Claude, session cloud). **Rien n'est fusionné** : seul Matt fusionne.

## État relevé à la source (GitHub, 2026-12-12 ; mêmes têtes que le 2026-12-10)

| PR | Branche | Tête | Cible | État | CI |
|---|---|---|---|---|---|
| #9 | `taktak/connaissances-nutritif` | 06551fc | `main` (f52abb7) | ouverte, sans conflit | 48436923977 verte |
| #11 | `codex/print-finishing` | 2fac2c6 | **branche de la #9** (empilée) | ouverte, sans conflit | 48459711761 verte (2/2 jobs) |
| #10 | `taktak/connexion-live-20261209` | f44a5b1 | `main` (f52abb7) | ouverte, sans conflit | 48320738412 verte |

`main` = f52abb7 (PR #8), inchangé depuis le 2026-11-27, CI 46075562704 verte.

## Ordre proposé

1. **PR #9** vers `main`, avec un **commit de fusion** (« Create a merge commit », pas « Squash »). Un squash donnerait à `main` un historique différent de celui sur lequel la #11 est construite, et la #11 montrerait ensuite des conflits.
2. **PR #11** : changer sa cible pour `main` (bouton « Edit » à côté du titre), attendre la CI verte, puis la fusionner avec un commit de fusion.
3. **PR #10** en dernier. Un seul conflit, dans `WORKLOG.md` (les deux PR ajoutent une ligne en tête). Le régler en **gardant toutes les lignes**, la plus récente en haut. Aucun autre fichier n'entre en conflit (`index.html` et `DEPLOY.md` se fusionnent seuls).
4. Après les trois fusions : **Redeploy** dans Coolify, puis les essais de `DEPLOY.md` (§ 11 pour la #9, nouvelle section de la #11, parcours de connexion de la #10).

## Pourquoi pas #9 → #10 → #11

Cet ordre marche aussi, mais il donne **deux** conflits dans `WORKLOG.md` au lieu d'un : un en fusionnant la #10, puis un autre en fusionnant la #11, qui ajoute elle aussi une ligne en tête. Vérifié en local le 2026-12-12.

## Vérifié en local, sans rien pousser

- Sur une copie de `main` (f52abb7) : fusion de la #9, puis de la #11, puis de la #10, avec le conflit de `WORKLOG.md` réglé en gardant les quatre lignes.
- Sur le résultat : `npm run typecheck`, `npm run build` et `npm test` passent, **29 tests sur 29**.
- Ceci prouve seulement que l'assemblage compile et passe les tests. Ce n'est ni un déploiement, ni un essai d'impression.
