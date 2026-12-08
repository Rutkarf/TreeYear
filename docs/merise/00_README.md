# Dictionnaire de données Merise — TreeYear Resurgence

**Version** : 2.0 — 7 décembre 2026 (densification résiliente) 
**Méthode** : Merise (DD + MCD + MLD) · UML classes dérivée du MCD 
**Sources croisées (toutes citées)** :
- CDC TreeYear v4.2 `docs/CDC_TreeYear_18p_Persona_3p.md` (21 p.)
- Client PDF extract `docs/_client_cdc_extract.txt` (BROU Alexis / Resurgences 111 rue Consolat)
- `docs/EXIGENCES_ENTREPRISE_BLOCS_5MN.md`
- `docs/SPEC_TREEYEAR_MULTIJOUEUR.md` · `docs/SPEC_MONITOR_SKUAD_WAGER.md`
- `docs/data/faucet_m4t3r_contract.json` · `slots_2027_*` · `players_seed_pool.*`
- `docs/assets/ASSETS_3D_MANIFEST.json` · audio redeem · `HEBERGEMENT_CI4_TREEYEAR.md`

**Charte** : Baltique `#1A598C` · Gris `#737A85` · Or `#D9B340`

---

## Packages

| Package | Contenu | Statut |
|---------|---------|--------|
| **A — Socle client** | USER, TASK (+ bonus TAG/ARCHIVE), SESSION technique | Obligatoire T01–T12 |
| **B — TreeYear** | TREEYEAR, BAND, THEME, SLOT_BLOCK, FAUCET_CLAIM, CHALLENGE, SKUAD*, LEAGUE*, GUILD, NAME_MIRROR, DISCORD_PUNCH, ASSET_3D, AUDIO_REDEEM, WEEKLY_EXPORT, LEADERBOARD_CACHE, SKUAD_TREASURY_LEDGER, PLAYER_SEED, LOGIN_ATTEMPT, MINOTOR_PREF | Surcouche |
| **R — Résilience** | CSRF session, rate-limit login, `.env`, HTTPS, validation serveur, soft-archive optionnel | CDC p.15 + ajouts |

## Fichiers

| Fichier | Rôle |
|---------|------|
| [01_DICTIONNAIRE_DONNEES.md](01_DICTIONNAIRE_DONNEES.md) | Attributs typés exhaustifs |
| [02_MCD.md](02_MCD.md) | MCD + Mermaid EA + UML |
| [03_MLD.md](03_MLD.md) | Tables CI4/MySQL PK/FK/index/CHECK |
| [04_MATRICE_RG_T.md](04_MATRICE_RG_T.md) | RG01–13 & T01–T12 **verbatim** → attributs |

---

## Correctifs v2 (omissions v1 citées ici)

| Omis en v1 | Correction v2 |
|------------|---------------|
| **RG01–13 mal mappés** (ex. RG01=auth au lieu d’email unique) | Matrice alignée CDC/client PDF |
| **T01–T12 mal mappés** (T01≠compte, T08≠filtre terminées…) | Matrice CDC page 16 |
| Bandes `MORNING/WORK/EVENING/NIGHT` inventées | Bandes réelles : `SLEEP` `SPORT` `SOCIETE` `RESURGENCES` `TRANSITION` `CULTURE` `PERSO` |
| Atome 5+1 (`work_minutes`/`pause_minutes`) | Colonnes SLOT_BLOCK |
| `weekend`, `token`, `faucet`, `proof_url` | Dictionnaire + MLD |
| Auth OAuth2 / Discord | USER.auth_provider + COD_OAUTH_* |
| Avatar public\|privé + pixel glass | USER.avatar_visibility / avatar_style |
| Sleep 23–07 + ping | TREEYEAR.sleep_* + BOL_PING |
| Skuad taille **libre** (pas max 8) | NBR_MAX_MEMBERS nullable / 0 = ∞ |
| Skuad 5 % claim + caisse | SKUAD_TREASURY_LEDGER |
| Skuad défi / union | associations + table junction |
| Wager ≤ earned jour · ≤ 240 | CHALLENGE + compteurs USER/jour |
| Formats export DOCX/PPTX | WEEKLY_EXPORT (pas seulement CSV/JSON/PDF) |
| Discord punch 12:42 / 18:00 | thèmes + DISCORD_PUNCH |
| Rotation SOCIETE Lun–Ven | THEME + seed |
| 10 GLTF/STL + audio redeem | ASSET_3D seed + AUDIO_REDEEM |
| 26 joueurs seed · adversaire Rutkarf | PLAYER_SEED |
| Leaderboards 3 scopes | LEADERBOARD_CACHE (dérivé) |
| minotOR prefs / weekly dim 20h | MINOTOR_PREF |
| Bonus client (tags, archive, recherche) | TAG / TASK_TAG / BOL_ARCHIVED |
| Sécurité résiliente | LOGIN_ATTEMPT · notes CSRF/session |
| Compte démo | seed `demo@resurgences.local` |
| Name mirror hébergement sans domaine | champs host/path/tunnel |
| API publique paths | doc MCD annexes (non-entité) |

---

## Types Merise

| Code | Signification | Exemple |
|------|---------------|---------|
| **A** | Alphanumérique | A50, A180, A255 |
| **N** | Numérique | N10, N3 |
| **D** | Date | D |
| **DT** | DateTime / timestamptz | DT |
| **B** | Booléen | B |
| **T** | Texte long | T |
| **J** | JSON | J (visibilité, themes[]) |

## Préfixes code

`COD_` id/code · `LIB_` libellé · `DAT_`/`DT_` date · `BOL_` bool · `NBR_` nombre · `TXT_` texte · `EML_` email · `FK_` FK doc · `URL_` URL · `JSN_` JSON

## Cardinalités

`(0,1)` `(1,1)` `(0,n)` `(1,n)` — notation Merise classique.

## Décision d’unification

- **TASK** = vue métier CRUD client (T01–T12, RG01–13). 
- **SLOT_BLOCK** = instance calendaire TreeYear (5+1, 87 600). 
- `FK_TASK` nullable sur SLOT_BLOCK pour lier sans casser le socle.

## Export

```bash
.venv/bin/python scripts/export_merise_docs.py
```
