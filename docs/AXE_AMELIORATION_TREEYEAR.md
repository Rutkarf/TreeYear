# Axe d’amélioration TreeYear — résilient, étape par étape

> Synthèse opérationnelle de la [revue PhD canvas](https://cursor.com/canvas/store-a1f57c28-2808-4336-a7de-02a4f58f04e8/e6e156af-e69e-4244-a1c8-61dc7fef05ef).

## Statut livré (Phases 0 → 4, cœur fonctionnel + immersif)

| Phase | Item | Statut |
|------|------|--------|
| 0 | Filtre priorité T09, erreurs/loading, overdue Paris | fait |
| 0 | Export blob, scroll/wheel, doApply résilient | fait |
| 0 | Escalier ↔ slot + glow claim | fait |
| 0 | Machine d’états slots + materialize 240/j | fait |
| 0 | Claim TX + streak + session path | fait |
| 1 | GLTF décor (arbre, étoile, colonne, capsule) | fait |
| 1 | WAV redeem au claim | fait |
| 1 | HUD année earned/87600 | fait |
| 1 | Drawer focus trap + Escape | fait |
| 1 | CSRF + intercepteur 401 | fait |
| 1 | Routes taches/:id, treeyear/skuad, arene | fait |
| 2 | Wager escrow + accept/resolve | fait |
| 2 | skuad_unions + audio_redeems (Package C) | fait |
| 2 | Tags API + archive tâche + PATCH /auth/me | fait |
| 2 | Conformité jour endpoint | fait |
| 3 | PWA manifest + service worker | fait |
| 3 | Tests unit libraries | fait |
| 4 | Dispose Three.js + rate-limit IP login | fait |
| 4 | Treasury membership + max_members | fait |

## Reste optionnel (hors boucle critique)

- OAuth Discord réel (colonnes prêtes)
- Exports DOCX/PPTX binaires
- Remplacer marches procédurales par `01_marche_escalier.gltf` par palier
- Scheduler Discord 12:42 / 18:00 + weekly retro cron
- Tests feature CI4 contre DB de test dédiée
- FK CHECK SQL strictes multi-SGBD

## Go / no-go

- [x] Apply → start → timer → complete → claim idempotent
- [x] User / jour : 240 slots via `GET /treeyear/slots`
- [x] CSRF login OK
- [x] Audio redeem + GLTF assets publics
- [x] Trois scopes leaderboard + HUD année
