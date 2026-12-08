# MCD — Modèle Conceptuel de Données (Merise) v2

**Référence** : `01_DICTIONNAIRE_DONNEES.md` 
**Sources** : CDC v4.2 · client PDF · Exigences 5+1 · Multi · Monitor/Skuad · faucet · slots_2027

---

## 1. Inventaire entités (complet)

### Package A — Socle
| Entité | Description | Id |
|--------|-------------|-----|
| USER | Compte (mdp / OAuth2 / Discord) | COD_USER |
| TASK | Tâche CRUD personnelle | COD_TASK |
| TAG | Étiquette bonus | COD_TAG |
| TASK_TAG | Liaison N-N | COD_TASK_TAG |
| LOGIN_ATTEMPT | Rate-limit auth | COD_ATTEMPT |
| SESSION | Session PHP (+ CSRF) — souvent technique | COD_SESSION |

### Package B — TreeYear
| Entité | Description | Id |
|--------|-------------|-----|
| TREEYEAR | Config année 87600 | COD_TREEYEAR |
| BAND | 7 bandes CDC | COD_BAND |
| THEME | Thèmes + rotation SOCIETE + Discord | COD_THEME |
| SLOT_BLOCK | Bloc 5+1 | COD_SLOT |
| FAUCET_CLAIM | +1 M4T3R idempotent | COD_CLAIM |
| CHALLENGE | Wager 1–100 | COD_CHALLENGE |
| SKUAD | Squad taille libre | COD_SKUAD |
| SKUAD_MEMBER | Adhésion | COD_SM |
| SKUAD_UNION | Union / rivalité | COD_UNION |
| SKUAD_TREASURY_LEDGER | Caisse 5% | COD_LEDGER |
| LEAGUE | Ligue ∞ | COD_LEAGUE |
| LEAGUE_MEMBER | Multi-appartenance | COD_LM |
| GUILD_MEMBER | HolloR4V3nation | COD_GM |
| NAME_MIRROR | Pseudos + miroir host | COD_MIRROR |
| DISCORD_PUNCH | Pointeuse hello/bye | COD_PUNCH |
| ASSET_3D | 10 GLTF/STL | COD_ASSET |
| AUDIO_REDEEM | Son claim | COD_AUDIO |
| WEEKLY_EXPORT | CSV/JSON/DOCX/PPTX | COD_EXPORT |
| LEADERBOARD_CACHE | 3 scopes | COD_LB |
| PLAYER_SEED | Pool 26 | COD_SEED |
| MINOTOR_PREF | Coach minotOR | COD_MINO |

---

## 2. Associations & cardinalités

| Association | A | Card A | Card B | B | Règle / source |
|-------------|---|--------|--------|---|----------------|
| possède | USER | (0,n) | (1,1) | TASK | RG03 RG04 — 0 tâche OK (empty msg) |
| étiquette | TASK | (0,n) | (0,n) | TAG | via TASK_TAG · bonus |
| tente | — | — | — | LOGIN_ATTEMPT | lié email/IP |
| sessionne | USER | (0,n) | (1,1) | SESSION | RG02 |
| configure | USER | (0,1) | (1,1) | TREEYEAR | 1 année active |
| contient | TREEYEAR | (1,n) | (0,1) | SLOT_BLOCK | 87600 seed |
| classifie | BAND | (1,n) | (1,1) | SLOT_BLOCK | 7 bandes |
| thématise | THEME | (0,n) | (0,1) | SLOT_BLOCK | |
| unifie | TASK | (0,n) | (0,1) | SLOT_BLOCK | FK_TASK nullable |
| claim | USER | (0,n) | (1,1) | FAUCET_CLAIM | |
| déclenche | SLOT_BLOCK | (0,1) | (1,1) | FAUCET_CLAIM | 1 claim / slot |
| taxe | FAUCET_CLAIM | (0,1) | (0,n) | SKUAD_TREASURY_LEDGER | 5% |
| challenger | USER | (0,n) | (1,1) | CHALLENGE | |
| opponent | USER | (0,n) | (1,1) | CHALLENGE | défaut Rutkarf |
| compose_s | SKUAD | (1,n)* | (1,1) | SKUAD_MEMBER | *taille libre |
| rejoint_s | USER | (0,n) | (1,1) | SKUAD_MEMBER | |
| unit | SKUAD | (0,n) | (0,n) | SKUAD | via SKUAD_UNION |
| compose_l | LEAGUE | (0,n) | (1,1) | LEAGUE_MEMBER | ∞ |
| rejoint_l | USER | (0,n) | (1,1) | LEAGUE_MEMBER | multi-ligues OK |
| appartient_g | USER | (0,1) | (1,1) | GUILD_MEMBER | ouverte à tous |
| miroir | USER | (0,1) | (1,1) | NAME_MIRROR | |
| pointe | USER | (0,n) | (1,1) | DISCORD_PUNCH | |
| punch_slot | SLOT_BLOCK | (0,n) | (0,1) | DISCORD_PUNCH | HELLO/BYE |
| génère | USER | (0,n) | (1,1) | WEEKLY_EXPORT | |
| score | USER | (1,1) | (0,n) | LEADERBOARD_CACHE | 3 scopes |
| seed | PLAYER_SEED | (0,1) | (0,1) | USER | provision |
| coach | USER | (0,1) | (1,1) | MINOTOR_PREF | |
| catalogue | ASSET_3D | — | — | — | référentiel |
| son | AUDIO_REDEEM | — | — | — | référentiel |

\* Skuad : pas de plafond membres (corrige v1 « max 8 »).

---

## 3. Diagramme EA principal

```mermaid
erDiagram
 USER ||--o{ TASK : possede
 USER ||--o{ TAG : definit
 TASK }o--o{ TAG : etiquette
 USER ||--o{ LOGIN_ATTEMPT : tente
 USER ||--o| TREEYEAR : configure
 TREEYEAR ||--o{ SLOT_BLOCK : contient
 BAND ||--o{ SLOT_BLOCK : classifie
 THEME ||--o{ SLOT_BLOCK : thematique
 TASK ||--o{ SLOT_BLOCK : unifie
 USER ||--o{ FAUCET_CLAIM : claim
 SLOT_BLOCK ||--o| FAUCET_CLAIM : declenche
 FAUCET_CLAIM ||--o{ SKUAD_TREASURY_LEDGER : taxe_5pct
 USER ||--o{ CHALLENGE : challenger
 USER ||--o{ CHALLENGE : opponent
 SKUAD ||--o{ SKUAD_MEMBER : compose
 USER ||--o{ SKUAD_MEMBER : rejoint
 SKUAD ||--o{ SKUAD_UNION : unit
 LEAGUE ||--o{ LEAGUE_MEMBER : compose
 USER ||--o{ LEAGUE_MEMBER : rejoint
 USER ||--o| GUILD_MEMBER : HolloR4V3nation
 USER ||--o| NAME_MIRROR : miroir
 USER ||--o{ DISCORD_PUNCH : pointe
 SLOT_BLOCK ||--o{ DISCORD_PUNCH : hello_bye
 USER ||--o{ WEEKLY_EXPORT : genere
 USER ||--o{ LEADERBOARD_CACHE : score
 USER ||--o| MINOTOR_PREF : coach
 PLAYER_SEED ||--o| USER : provisionne
```

---

## 4. UML classes (lecture Cursor)

```mermaid
classDiagram
 class USER {
 +COD_USER
 +LIB_PSEUDO
 +EML_EMAIL UK
 +COD_PASSWORD_HASH
 +COD_AUTH_PROVIDER
 +COD_ROLE
 +NBR_M4T3R_BALANCE
 +NBR_M4T3R_EARNED_TODAY
 }
 class TASK {
 +COD_TASK
 +LIB_TITLE
 +COD_STATUS
 +COD_PRIORITY
 +DAT_DUE
 +BOL_ARCHIVED
 }
 class SLOT_BLOCK {
 +COD_SLOT
 +COD_BAND
 +COD_SLOT_STATUS
 +NBR_WORK_MINUTES
 +NBR_PAUSE_MINUTES
 +BOL_M4T3R_CLAIMED
 }
 class FAUCET_CLAIM {
 +FK_SLOT UK
 +NBR_AMOUNT=1
 +URL_PROOF
 }
 class CHALLENGE {
 +NBR_WAGER 1..100
 +COD_METRIC
 }
 class SKUAD {
 +LIB_SKUAD
 +NBR_MAX_MEMBERS null=inf
 }
 USER "1" --> "*" TASK
 USER "1" --> "0..1" TREEYEAR
 TREEYEAR "1" --> "*" SLOT_BLOCK
 TASK "0..1" --> "*" SLOT_BLOCK
 SLOT_BLOCK "1" --> "0..1" FAUCET_CLAIM
 USER "1" --> "*" CHALLENGE
 USER "1" --> "*" SKUAD_MEMBER
```

---

## 5. Règles métier MCD (socle + produit + résilience)

| ID | Énoncé | Source |
|----|--------|--------|
| RM-RG01 | Email UNIQUE | RG01 |
| RM-RG02 | Pas de CRUD TASK sans session | RG02 |
| RM-RG03-06 | Isolation propriétaire serveur | RG03–06 |
| RM-RG07-11 | Title/status/priority domaines | RG07–11 |
| RM-RG12 | due nullable · overdue UI | RG12 T12 |
| RM-RG13 | TERMINE reste listé si non delete/archive | RG13 |
| RM-SEC | password_hash · PDO · htmlspecialchars · owner check · CSRF · rate-limit | Client §8 + p.15 |
| RM-ATOM | 5+1 · 10/h · 240/j · 87600/an | Exigences |
| RM-FAUCET | claim si done · amount=1 · UNIQUE slot · year_cap 87600 | faucet JSON |
| RM-PAUSE | pause_minutes ne génère pas M4T3R | Exigences |
| RM-WAGER | 1–100 · ≤ balance · ≤ earned_today ≤240 | Monitor |
| RM-SKUAD | taille libre · 5% claim · défi/union | Monitor |
| RM-GUILD | HolloR4V3nation ouverte | Multi |
| RM-BAND | 7 codes CDC (pas MORNING/WORK inventés) | CDC p.03 |
| RM-DISCORD | HELLO 12:42 · BYE 18:00 pour jour conforme | Exigences §5 |
| RM-EXPORT | CSV JSON DOCX PPTX | Multi API |
| RM-MINO | ton safe · weekly dim 20h · no shame | Monitor |

---

## 6. Hors modèle relationnel (cité volontairement)

| Élément | Pourquoi hors MCD table |
|---------|-------------------------|
| Filtres JavaScript statut/priorité | UI · T08 T09 |
| Viewport 375/768/1280 | UI CDC p.06 |
| Charte couleurs | Design tokens non-entité |
| Paths API `/api/...` | Contrat HTTP · voir Multi §8 |
| Mesh Tor/HackRF/Cardputer/Bruce | Infra · HEBERGEMENT |
| Tokens IA R4V3 / SAWT / Merch Caps | Économie future · pas MVP socle |
| Confessionnel | **Hors scope** explicite CDC |
