# Vérification conformité — Accessibilité (WCAG 2.2 / RGAA) & RGPD

> Contrôles effectués le 12/12/2026 sur la branche
> `feat/jarvis-hoop-orbit-stars-ci` : probes CDP en conditions réelles
> (gate, beside, dashboard), calculs de contraste, parcours clavier
> complets, appels API de bout en bout (inscription → suppression de
> compte), lecture du code backend. Chaque écart trouvé est corrigé
> dans la même passe ; les limites restantes sont nommées.

## 1. Accessibilité — résultats mesurés

| Critère | Mesure | Verdict |
|---|---|---|
| Nom accessible (1.3.1 / 4.1.2) | Probe : **0 élément interactif sans nom** (gate + dashboard), labels `for` résolus | ✅ |
| Infobulles des icônes | 53 boutons icônes sans `title` → **tous titrés** (Voir/Modifier/Supprimer FR, fermetures) | ✅ |
| Focus visible (2.4.7) | Tab réel ×3 → `outline: 3px solid` mesuré sur le bouton focalisé | ✅ |
| Ordre de tabulation | Answer atteint en ≤ 2 Tab ; grips/canvas/jeton inclus dans l'ordre | ✅ |
| Clavier intégral | Grip panneau +24px/3 flèches mesurés ; jeton ←/→ (capture différente) ; canvas O.V.N.I. ←/→ (fiche changée) ; articles liste Entrée ; `N`, Échap | ✅ |
| Cibles tactiles (2.5.8 AA) | `@media (pointer:coarse)` → **44px** mesurés ; plancher fixe 24px en pointeur fin (était 22px ×38 boutons) | ✅ |
| Contrastes (1.4.3) | Paires sombres ≥ 5,3:1 (calculé) ; nom d'appelant : pastille sombre locale ≥ ~5:1 sur fond clair ; badges d'erreur sombres sur fond clair | ✅ (les textes sur dégradés translucides des panneaux restent à re-mesurer à chaque retouche de fond) |
| Structure (1.3.1) | **1 seul `<h1>`** (l'ancien doublon shell retiré) ; landmarks présents ; `lang="fr"` corrigé (était `en` sur UI française) | ✅ |
| Mouvement (2.3.3) | `prefers-reduced-motion` : yaw/pitch à 0, boucles décoratives coupées ; tilt désactivable par le reset | ✅ |
| Texte incliné | Repos 12° desktop assumé (signature), **0–6° en tablette/téléphone** | ✅ |

### Limites restantes (documentées)

- L'ordre de tabulation sur la home beside reste long (~120 éléments
  selon l'état) : les panneaux superposés sont par nature denses ;
  le mode dashboard direct et les `inert` sur états fermés bornent le parcours.
- Les infobulles `title` sont natives (délai navigateur) : les libellés
  longs vivent dans les `aria-label` et l'aide, pas dans `title`.
- Le contenu 3D (canvas) reste inaccessible en soi : alternatives clavier
  + fiches texte adjacentes lues par les lecteurs d'écran.

## 2. RGPD — inventaire et corrections

| Donnée | Où / combien de temps | Correction appliquée |
|---|---|---|
| Compte (pseudo, e-mail, mot de passe haché) | Base locale, durée du compte | ✅ **Suppression complète** : `DELETE /api/auth/me` (transaction sur toutes les tables `user_id` + tentatives par e-mail + session détruite) — vérifié : re-login → 401. Bouton « Supprimer mon compte » dans Réglages |
| Tentatives de connexion (e-mail + IP) | `login_attempts`, **7 jours** | ✅ Purge automatique à chaque login (`attempted_at < now-7j`) — avant : rétention infinie |
| Mesure d'audience (entonnoir) | `writable/funnel.jsonl`, aucun contenu utilisateur, aucune IP | ✅ Rotation : au-delà de 256 Ko, conservation des 1000 dernières lignes ; envoi `sendBeacon` premier-party avec token CSRF |
| Cookie de session | `ci_session` httpOnly, nécessaire | ✅ Aucun traceur tiers ; exemption « strictement nécessaire » documentée dans la page confidentialité |
| Stockage local navigateur | Préférences d'affichage + tampon d'événements (aucun contenu de tâches) | ✅ Inventorié dans la page `/confidentialité` |
| Bannissement d'IP | **Supprimé** : endpoints neutralisés `{banned:false}`, plus aucune écriture de liste d'IP | ✅ Le refus d'âge n'est plus une sanction |
| Export des données | Bouton Export existant (drawer Réglages) | ✅ Inchangé, vérifié présent |
| Information des personnes | Page **`/confidentialite`** créée (données, durées, droits, contact dépôt) + liens depuis la préface et les Réglages | ✅ |

> Note de transparence : la suppression de compte a d'abord été livrée
> avec une liste de tables incomplète — la transaction échouait en
> silence (rollback) alors que l'API répondait OK. Le test de bout en
> bout l'a détecté (re-login accepté). La version actuelle balaye
> **toutes** les tables portant `user_id` et retourne 500 si la
> transaction rollback — vérifié : inscription → suppression → re-login 401.

## 3. Reste à faire pour une conformité totale (hors de cette passe)

- Audit RGAA complet par un auditeur certifié (cette passe couvre les
  critères mesurables en conditions réelles, pas l'audit exhaustif des 106 critères).
- Validation des contrastes sur les textes posés sur les dégradés
  translucides des panneaux beside à chaque retouche de fond.
- Politique de confidentialité relue par un juriste avant production
  (la page actuelle est une information de bonne foi, pas un acte juridique).
- Durées de conservation des sauvegardes base (30 jours, script en place)
  à aligner avec la politique publiée.

## 4. Gates de non-régression

- Build production vert + budgets en erreurs (CI à pousser avec un token
  scope `workflow` — fichier `.github/workflows/ci.yml` prêt en local).
- Suite de tests verte (27 tests) incluant `AnalyticsService`.
- Recette manuelle des parcours §1 (Tab complet gate→dashboard,
  flèches grip/jeton/canvas, tactile 44px) à chaque release touchant ces surfaces.
