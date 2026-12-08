# Dictionnaire de données — Attributs Merise (v2 exhaustif)

**Projet** : TreeYear Resurgence + socle client Resurgences 
**Réf.** : CDC v4.2 · client PDF §1–13 · RG01–13 · T01–T12 · faucet · multi · minotOR 
**Légende** : Code · Libellé · Type · Long. · Obl. (O/N) · Domaine · Entité · Contrainte · Source

---

## Package A — Socle client (obligatoire)

### USER (utilisateur / joueur)

| Code | Libellé | Type | Long. | Obl. | Domaine / valeurs | Entité | Contrainte | Source |
|------|---------|------|-------|------|-------------------|--------|------------|--------|
| COD_USER | Identifiant utilisateur | N | 10 | O | Auto-incrément | USER | PK | Client §4.1 / SQL |
| LIB_PSEUDO | Pseudo affiché | A | 50 | O | Alphanum. + `_-.` · **pseudos only** multi | USER | | Client §4.1 · Multi §1 |
| EML_EMAIL | Adresse e-mail | A | 180 | O | Format e-mail | USER | **UNIQUE** RG01 | Client §4.1 RG01 |
| COD_PASSWORD_HASH | Mot de passe haché | A | 255 | N* | bcrypt `password_hash` | USER | *NULL si OAuth/Discord pur | Client §4.1 §8 |
| COD_AUTH_PROVIDER | Fournisseur auth | A | 20 | O | `PASSWORD` \| `OAUTH2` \| `DISCORD` | USER | DEFAULT PASSWORD | Multi §6 · CDC p.06 |
| COD_OAUTH_SUB | Subject OAuth2/Discord | A | 128 | N | ID provider | USER | UNIQUE si non null | Multi §6 |
| DAT_CREATED | Création compte | DT | — | O | ISO | USER | DEFAULT NOW | Client SQL |
| DAT_UPDATED | MAJ profil | DT | — | N | ISO | USER | | Dérivé |
| COD_AVATAR_MODE | Mode rendu avatar | A | 10 | N | `2D` \| `3D` | USER | DEFAULT `2D` | Multi §1 |
| COD_AVATAR_VISIBILITY | Visibilité avatar | A | 10 | O | `public` \| `private` | USER | DEFAULT `public` | Multi §1 |
| COD_AVATAR_STYLE | Style avatar | A | 40 | O | `pixel_glass_cyberpunk` | USER | DEFAULT | Multi §1 |
| COD_ROLE | Rôle applicatif | A | 20 | O | `PLAYER` \| `ADMIN_GLOBAL` | USER | DEFAULT PLAYER · seed Rutkarf=ADMIN | Multi · Monitor |
| NBR_M4T3R_BALANCE | Solde M4T3R | N | 12 | O | ≥ 0 | USER | DEFAULT 0 | Faucet · Multi |
| NBR_M4T3R_EARNED_TODAY | Earn jour (wager cap) | N | 4 | O | 0–240 | USER | reset quotidien | Monitor §2 |
| DAT_EARNED_DAY | Jour du compteur earn | D | — | N | | USER | | Monitor §2 |
| COD_WALLET | Wallet mock / réel | A | 128 | N | Hex / mock | USER | | Faucet body |
| BOL_LEADERBOARD_PUBLIC | Classement public | B | 1 | O | 0\|1 | USER | DEFAULT 1 | Multi §4 |
| URL_LEADERBOARD_PRIVATE | URL privée ranking | A | 255 | N | Token path | USER | | Multi §4 |
| BOL_DEMO | Compte démo | B | 1 | O | 0\|1 | USER | seed demo@… | CDC §12 résilient |
| BOL_ACTIVE | Compte actif | B | 1 | O | 0\|1 | USER | DEFAULT 1 | Résilient |

\* Si `COD_AUTH_PROVIDER=PASSWORD` → `COD_PASSWORD_HASH` **obligatoire**.

### TASK (tâche CRUD)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_TASK | Identifiant tâche | N | 10 | O | Auto | TASK | PK | Client §4.3 |
| FK_USER | Propriétaire | N | 10 | O | → USER | TASK | FK CASCADE · RG03 | Client §4.3 |
| LIB_TITLE | Titre | A | 120 | O | Non vide trim | TASK | RG07 | Client |
| TXT_DESCRIPTION | Description | T | — | N | | TASK | | Client |
| COD_STATUS | Statut | A | 20 | O | `A_FAIRE` \| `EN_COURS` \| `TERMINE` | TASK | RG08 RG10 | Client §4.7 |
| COD_PRIORITY | Priorité | A | 10 | O | `BASSE` \| `MOYENNE` \| `HAUTE` | TASK | RG09 RG11 · DEF MOYENNE | Client §4.8 |
| DAT_DUE | Date limite | D | — | N | | TASK | RG12 | Client §4.9 |
| DAT_CREATED | Création | DT | — | O | | TASK | DEFAULT NOW | Client SQL |
| DAT_UPDATED | Mise à jour | DT | — | O | | TASK | ON UPDATE | Client SQL |
| BOL_ARCHIVED | Archivée (bonus) | B | 1 | O | 0\|1 | TASK | DEFAULT 0 · soft del | Client §11 bonus |
| DAT_ARCHIVED | Date archivage | DT | — | N | | TASK | | Bonus |

**UI dérivée (non stockée)** : `overdue_flag` = DAT_DUE < today AND COD_STATUS ≠ TERMINE (T12 / RG12 signalement). 
**UI** : badge terminée toujours visible si non supprimée (RG13).

### TAG / TASK_TAG (bonus §11)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_TAG | Id étiquette | N | 10 | O | Auto | TAG | PK | Bonus |
| FK_USER | Propriétaire tag | N | 10 | O | → USER | TAG | FK | Bonus |
| LIB_TAG | Libellé | A | 40 | O | | TAG | UNIQUE(user,lib) | Bonus |
| COD_TASK_TAG | Id liaison | N | 10 | O | Auto | TASK_TAG | PK | Bonus |
| FK_TASK | Tâche | N | 10 | O | → TASK | TASK_TAG | FK | Bonus |
| FK_TAG | Tag | N | 10 | O | → TAG | TASK_TAG | UNIQUE(task,tag) | Bonus |

### LOGIN_ATTEMPT (résilience rate-limit)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_ATTEMPT | Id | N | 12 | O | Auto | LOGIN_ATTEMPT | PK | CDC p.15 résilient |
| EML_TRIED | Email tenté | A | 180 | O | | LOGIN_ATTEMPT | | |
| COD_IP | Adresse IP | A | 45 | N | IPv4/IPv6 | LOGIN_ATTEMPT | | |
| BOL_SUCCESS | Succès | B | 1 | O | | LOGIN_ATTEMPT | | |
| DAT_ATTEMPT | Horodatage | DT | — | O | | LOGIN_ATTEMPT | | |

### SESSION (technique — souvent hors table, documentée)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_SESSION | Id session PHP | A | 128 | O | | SESSION | | Client §4.2 |
| FK_USER | User connecté | N | 10 | O | → USER | SESSION | RG02 | |
| DAT_EXPIRES | Expiration | DT | — | O | | SESSION | | |
| COD_CSRF | Token CSRF | A | 64 | N | | SESSION | mutative APIs | Résilient |

*Implémentation CI4 : session fichier/redis ; CSRF filter natif — table optionnelle.*

---

## Package B — TreeYear

### TREEYEAR (config année joueur)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_TREEYEAR | Id config | N | 10 | O | Auto | TREEYEAR | PK | Multi §3 |
| FK_USER | Joueur | N | 10 | O | → USER | TREEYEAR | UNIQUE active | Multi |
| LIB_PRODUCT | Nom produit | A | 64 | O | `TreeYear Resurgence` | TREEYEAR | | Multi |
| NBR_YEAR | Année | N | 4 | O | 2027 | TREEYEAR | | Exigences |
| COD_TZ | Fuseau | A | 64 | O | `Europe/Paris` | TREEYEAR | | slots +01:00 |
| NBR_SLOT_TOTAL | Slots année | N | 6 | O | **87600** | TREEYEAR | CHECK | Exigences |
| NBR_SLOTS_DAY | Slots / jour | N | 3 | O | **240** | TREEYEAR | CHECK | |
| NBR_BLOCKS_PER_HOUR | Blocs / h | N | 2 | O | **10** | TREEYEAR | CHECK=10 | |
| NBR_WORK_MIN | Focus min | N | 2 | O | **5** | TREEYEAR | | Atome |
| NBR_PAUSE_MIN | Pause min | N | 2 | O | **1** | TREEYEAR | | Atome |
| DAT_SLEEP_START | Début SLEEP | A | 5 | O | `23:00` | TREEYEAR | | Multi §3 |
| DAT_SLEEP_END | Fin SLEEP | A | 5 | O | `07:00` | TREEYEAR | | Multi |
| BOL_PING_SLEEP | Ping ~23h | B | 1 | O | 1 | TREEYEAR | | Multi |
| BOL_REWARD_NIGHT | Reward nuit ON | B | 1 | O | 1 | TREEYEAR | | Multi |
| BOL_ALL_NIGHTER_OK | Nuit blanche OK | B | 1 | O | 1 | TREEYEAR | | Multi |
| BOL_THEMES_MODIFIABLE | Thèmes éditables | B | 1 | O | 1 | TREEYEAR | | Multi |
| BOL_PERSO_EDITABLE | PERSO libre | B | 1 | O | 1 | TREEYEAR | | Multi |
| JSN_VISIBILITY_FIELDS | Champs visibles aux autres | J | — | N | JSON array | TREEYEAR | | Multi §3 |
| BOL_ACTIVE | Config active | B | 1 | O | | TREEYEAR | | |
| DAT_CREATED | Création | DT | — | O | | TREEYEAR | | |

### BAND (bandes horaires — **7 bandes CDC**, pas MORNING/WORK…)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_BAND | Code bande | A | 20 | O | `SLEEP`\|`SPORT`\|`SOCIETE`\|`RESURGENCES`\|`TRANSITION`\|`CULTURE`\|`PERSO` | BAND | PK | CDC p.03 · Exigences §2 |
| LIB_BAND | Libellé FR | A | 40 | O | | BAND | | |
| LIB_HOURS | Plage | A | 20 | O | ex. `23–07` | BAND | | |
| NBR_SLOTS_TYPICAL | n blocs typiques/j | N | 3 | O | 80,10,40,60,10,10,30 | BAND | | CDC p.03 |
| NBR_ORDER | Ordre | N | 2 | O | 0–6 | BAND | | |
| COD_COLOR | Couleur UI | A | 7 | N | Hex | BAND | | Charte |
| TXT_ROLE | Rôle métier | T | — | N | | BAND | | CDC |

### THEME (thèmes / rotation SOCIETE)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_THEME | Code thème | A | 40 | O | ex. `Discord_bonjour` | THEME | PK | slots seed |
| LIB_THEME | Libellé | A | 80 | O | | THEME | | |
| COD_BAND_DEFAULT | Bande défaut | A | 20 | N | → BAND | THEME | | |
| COD_WEEKDAY | Jour rotation | A | 10 | N | `MON`…`FRI` \| NULL | THEME | Lun Plan…Ven Admin | CDC p.03 |
| BOL_SYSTEM | Thème système | B | 1 | O | | THEME | Discord punches | Exigences |

Thèmes système cités : `Discord_bonjour` (12:42–12:47) · `Discord_aurevoir` (18:00–18:05) · rotation SOCIETE Lun Plan · Mar Factu · Mer Pi · Jeu Moon · Ven Admin.

### SLOT_BLOCK (bloc 6 min = 5+1)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_SLOT | Id ISO start | A | 40 | O | `YYYY-MM-DDTHH:MM:00+01:00` | SLOT_BLOCK | PK | slots_2027 |
| FK_USER | Propriétaire | N | 10 | O | → USER | SLOT_BLOCK | FK | TreeYear |
| FK_TREEYEAR | Config année | N | 10 | N | → TREEYEAR | SLOT_BLOCK | FK | |
| FK_TASK | Tâche CRUD liée | N | 10 | N | → TASK | SLOT_BLOCK | FK nullable | Plan unif. |
| DAT_SLOT | Date | D | — | O | | SLOT_BLOCK | | slots |
| NBR_HOUR | Heure 0–23 | N | 2 | O | 0–23 | SLOT_BLOCK | CHECK | |
| NBR_BLOCK_INDEX | Index / heure | N | 1 | O | **0–9** | SLOT_BLOCK | CHECK | |
| COD_BAND | Bande | A | 20 | O | → BAND | SLOT_BLOCK | FK | |
| COD_THEME | Thème | A | 40 | N | → THEME | SLOT_BLOCK | | |
| TXT_OBJECTIVE | Objectif | T | — | N | | SLOT_BLOCK | predefined | Exigences §4 |
| COD_SLOT_STATUS | Statut bloc | A | 15 | O | `todo`\|`doing`\|`done`\|`skipped`\|`OFF` | SLOT_BLOCK | | Multi §1 |
| DT_WORK_STARTS | Début focus | DT | — | O | | SLOT_BLOCK | | slots |
| DT_WORK_ENDS | Fin focus | DT | — | O | | SLOT_BLOCK | +5 min | |
| DT_PAUSE_ENDS | Fin pause | DT | — | O | | SLOT_BLOCK | +1 min | |
| NBR_WORK_MINUTES | Durée focus | N | 2 | O | **5** | SLOT_BLOCK | | atom |
| NBR_PAUSE_MINUTES | Durée pause | N | 2 | O | **1** | SLOT_BLOCK | pause **ne paye pas** | Exigences |
| NBR_REWARD_M4T3R | Reward | N | 4 | O | **1** | SLOT_BLOCK | DEFAULT 1 | Faucet |
| COD_TOKEN | Jeton | A | 10 | O | `M4T3R` | SLOT_BLOCK | | faucet JSON |
| COD_FAUCET | Faucet | A | 40 | O | `R4V3chain` | SLOT_BLOCK | | |
| BOL_M4T3R_CLAIMED | Claimé | B | 1 | O | 0\|1 | SLOT_BLOCK | DEF 0 | |
| BOL_PREDEFINED | Seed année | B | 1 | O | 1 pour 87600 | SLOT_BLOCK | | Exigences |
| BOL_WEEKEND | Week-end | B | 1 | O | | SLOT_BLOCK | | slots JSON |
| COD_PRIORITY | Priorité alignée | A | 10 | N | BASSE\|MOYENNE\|HAUTE | SLOT_BLOCK | | Client/TY |
| COD_APPLY_STATE | Apply mental | A | 20 | N | `idle`\|`prepare`\|`armed` | SLOT_BLOCK | | Multi Apply |
| DAT_UPDATED | MAJ | DT | — | N | | SLOT_BLOCK | | |

### FAUCET_CLAIM

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_CLAIM | Id claim | N | 12 | O | Auto | FAUCET_CLAIM | PK | faucet contract |
| FK_SLOT | Slot | A | 40 | O | → SLOT_BLOCK | FAUCET_CLAIM | **UNIQUE** idempotent | |
| FK_USER | Claimant | N | 10 | O | → USER | FAUCET_CLAIM | FK | |
| NBR_AMOUNT | Montant | N | 4 | O | **=1** | FAUCET_CLAIM | CHECK=1 | |
| COD_TOKEN | Token | A | 10 | O | `M4T3R` | FAUCET_CLAIM | | |
| COD_TXID | Tx mock/réel | A | 80 | N | | FAUCET_CLAIM | | response |
| URL_PROOF | Preuve optionnelle | A | 255 | N | | FAUCET_CLAIM | | body proof_url |
| COD_WALLET_OR_USER | Wallet/user claim | A | 128 | N | | FAUCET_CLAIM | | body |
| DAT_CLAIMED | Horodatage | DT | — | O | | FAUCET_CLAIM | | |
| NBR_SKUAD_TAX_BP | Taxe Skuad (bp) | N | 4 | O | **500** = 5% | FAUCET_CLAIM | DEF 500 | Monitor §3 |

### CHALLENGE (wager)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_CHALLENGE | Id | N | 10 | O | Auto | CHALLENGE | PK | Multi §4 |
| FK_CHALLENGER | Challenger | N | 10 | O | → USER | CHALLENGE | FK | |
| FK_OPPONENT | Adversaire | N | 10 | O | → USER | CHALLENGE | ≠ challenger · seed Rutkarf | |
| NBR_WAGER | Mise | N | 3 | O | **1–100** | CHALLENGE | CHECK · ≤ balance · ≤ earned_today | Monitor §2 |
| COD_METRIC | Métrique | A | 40 | O | `slots_done`\|`streak`\|`m4t3r_day`… | CHALLENGE | | Multi classements |
| NBR_DURATION_H | Durée h | N | 4 | O | >0 | CHALLENGE | | |
| COD_CH_STATUS | Statut | A | 20 | O | `OPEN`\|`ACTIVE`\|`DONE`\|`CANCELLED` | CHALLENGE | | |
| FK_WINNER | Gagnant | N | 10 | N | → USER | CHALLENGE | | |
| FK_SKUAD_A | Skuad A (coll.) | N | 10 | N | → SKUAD | CHALLENGE | wager collectif | Monitor |
| FK_SKUAD_B | Skuad B | N | 10 | N | → SKUAD | CHALLENGE | | |
| DAT_CREATED | Création | DT | — | O | | CHALLENGE | | |
| DAT_ENDS | Fin | DT | — | N | | CHALLENGE | | |

### SKUAD / SKUAD_MEMBER / SKUAD_UNION / SKUAD_TREASURY_LEDGER

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_SKUAD | Id | N | 10 | O | Auto | SKUAD | PK | Multi |
| LIB_SKUAD | Nom | A | 80 | O | | SKUAD | | |
| TXT_MOTTO | Devise | A | 160 | N | | SKUAD | | |
| FK_OWNER | Créateur | N | 10 | O | → USER | SKUAD | FK | |
| NBR_MAX_MEMBERS | Capacité | N | 4 | N | **NULL = ∞** (taille libre) | SKUAD | | Monitor §4 (corrige max 8 v1) |
| FK_LEAGUE | Ligue optionnelle | N | 10 | N | → LEAGUE | SKUAD | dans ou hors ligue | Multi |
| DAT_CREATED | Création | DT | — | O | | SKUAD | | |
| COD_SM | Id membre | N | 10 | O | Auto | SKUAD_MEMBER | PK | |
| FK_SKUAD | Skuad | N | 10 | O | | SKUAD_MEMBER | FK | |
| FK_USER | Membre | N | 10 | O | | SKUAD_MEMBER | UNIQUE(skuad,user) | |
| COD_SM_ROLE | Rôle | A | 20 | O | `LEADER`\|`MEMBER` | SKUAD_MEMBER | | |
| DAT_JOINED | Adhésion | DT | — | O | | SKUAD_MEMBER | | |
| COD_UNION | Id union | N | 10 | O | Auto | SKUAD_UNION | PK | Monitor défi/union |
| FK_SKUAD_LEFT | Skuad A | N | 10 | O | | SKUAD_UNION | | |
| FK_SKUAD_RIGHT | Skuad B | N | 10 | O | | SKUAD_UNION | CHECK ≠ | |
| COD_UNION_KIND | Type | A | 20 | O | `UNION`\|`RIVAL` | SKUAD_UNION | | |
| DAT_UNION | Date | DT | — | O | | SKUAD_UNION | | |
| COD_LEDGER | Id écriture caisse | N | 12 | O | Auto | SKUAD_TREASURY_LEDGER | PK | 5% claim |
| FK_SKUAD_LEDGER | Skuad | N | 10 | O | | SKUAD_TREASURY_LEDGER | FK | |
| FK_CLAIM | Claim source | N | 12 | N | → FAUCET_CLAIM | SKUAD_TREASURY_LEDGER | auto 5% | |
| FK_USER_DEPOT | Dépôt manuel | N | 10 | N | → USER | SKUAD_TREASURY_LEDGER | | |
| NBR_DELTA | Mouvement M4T3R | N | 12 | O | signed | SKUAD_TREASURY_LEDGER | | |
| COD_LEDGER_REASON | Motif | A | 40 | O | `TAX_5PCT`\|`MANUAL`\|`WAGER` | SKUAD_TREASURY_LEDGER | | |
| DAT_LEDGER | Horodatage | DT | — | O | | SKUAD_TREASURY_LEDGER | | |

### LEAGUE / LEAGUE_MEMBER

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_LEAGUE | Id | N | 10 | O | Auto | LEAGUE | PK | Multi · taille ∞ |
| LIB_LEAGUE | Nom | A | 80 | O | | LEAGUE | UNIQUE | |
| COD_SEASON | Saison | A | 20 | O | `2027-S1` | LEAGUE | | |
| DAT_START | Début | D | — | N | | LEAGUE | | |
| DAT_END | Fin | D | — | N | | LEAGUE | | |
| COD_LM | Id | N | 10 | O | Auto | LEAGUE_MEMBER | PK | multi-appartenance OK |
| FK_LEAGUE | Ligue | N | 10 | O | | LEAGUE_MEMBER | FK | |
| FK_USER | Joueur | N | 10 | O | | LEAGUE_MEMBER | UNIQUE(league,user) | |
| NBR_SCORE | Score | N | 10 | O | ≥0 | LEAGUE_MEMBER | DEF 0 | |
| DAT_JOINED | Adhésion | DT | — | O | | LEAGUE_MEMBER | | |

### GUILD_MEMBER (HolloR4V3nation ouverte)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_GM | Id | N | 10 | O | Auto | GUILD_MEMBER | PK | Multi |
| FK_USER | Joueur | N | 10 | O | → USER | GUILD_MEMBER | UNIQUE | |
| LIB_GUILD | Guilde | A | 64 | O | `HolloR4V3nation` | GUILD_MEMBER | DEF | |
| COD_RANK | Rang | A | 30 | N | | GUILD_MEMBER | | |
| DAT_JOINED | Adhésion | DT | — | O | | GUILD_MEMBER | | |

### NAME_MIRROR (pseudo + hébergement sans domaine)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_MIRROR | Id | N | 10 | O | Auto | NAME_MIRROR | PK | Multi §7 · Host |
| FK_USER | User | N | 10 | O | → USER | NAME_MIRROR | UNIQUE | |
| LIB_DISCORD | Pseudo Discord | A | 64 | N | | NAME_MIRROR | | |
| LIB_INGAME | Pseudo in-game | A | 64 | N | | NAME_MIRROR | | |
| LIB_WEB_ALIAS | Alias web | A | 128 | N | path/tunnel | NAME_MIRROR | | Hébergement |
| COD_MIRROR_KIND | Type miroir | A | 20 | N | `PATH`\|`TUNNEL`\|`NGROK`\|`TOR` | NAME_MIRROR | | Mesh |
| URL_TARGET | Cible reverse-proxy | A | 255 | N | | NAME_MIRROR | | |
| DAT_SYNCED | Sync | DT | — | N | | NAME_MIRROR | | |

### DISCORD_PUNCH

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_PUNCH | Id | N | 12 | O | Auto | DISCORD_PUNCH | PK | Exigences pointeuse |
| FK_USER | User | N | 10 | O | → USER | DISCORD_PUNCH | FK | |
| FK_SLOT | Slot lié | A | 40 | N | → SLOT_BLOCK | DISCORD_PUNCH | hello/bye | |
| COD_CHANNEL | Canal | A | 40 | N | | DISCORD_PUNCH | | |
| DAT_PUNCH | Horodatage | DT | — | O | | DISCORD_PUNCH | | |
| COD_PUNCH_TYPE | Type | A | 20 | O | `IN`\|`OUT`\|`KEEPALIVE`\|`HELLO_1242`\|`BYE_1800` | DISCORD_PUNCH | | |

### ASSET_3D (10 GLTF/STL)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_ASSET | Id métier | A | 40 | O | `01_marche_escalier`…`10_cendre_off` | ASSET_3D | PK | MANIFEST |
| LIB_ASSET | Nom | A | 80 | O | | ASSET_3D | | |
| COD_KIND | Kind | A | 20 | O | stairs\|box\|star\|door\|capsule\|column\|tree\|nest\|shield\|ash | ASSET_3D | | |
| LIB_PATH_GLTF | Chemin gltf | A | 255 | O | | ASSET_3D | | |
| LIB_PATH_STL | Chemin stl | A | 255 | N | | ASSET_3D | | |
| COD_COLOR_TOKEN | Token couleur | A | 20 | O | baltic\|grey\|gold | ASSET_3D | | |
| BOL_USABLE_STRUCTURE | Structure | B | 1 | O | 1 | ASSET_3D | | Multi |
| BOL_USABLE_TEXTURE | Texture | B | 1 | O | 1 | ASSET_3D | | |
| NBR_COST_M4T3R | Coût redeem | N | 6 | N | | ASSET_3D | | |
| BOL_PUBLIC | Store | B | 1 | O | 1 | ASSET_3D | | |

### AUDIO_REDEEM

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_AUDIO | Id | A | 40 | O | `m4t3r_redeem_rawtekno` | AUDIO_REDEEM | PK | Monitor §6 |
| LIB_PATH_WAV | WAV | A | 255 | O | | AUDIO_REDEEM | | |
| LIB_PATH_RAW | RAW s16le | A | 255 | N | | AUDIO_REDEEM | | |
| LIB_STYLE | Style | A | 80 | O | RAW TEKNO cypherpunk | AUDIO_REDEEM | | |
| COD_TRIGGER | Déclencheur | A | 20 | O | `done_claim` | AUDIO_REDEEM | | |

### WEEKLY_EXPORT

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_EXPORT | Id | N | 10 | O | Auto | WEEKLY_EXPORT | PK | Multi §5 |
| FK_USER | User | N | 10 | O | → USER | WEEKLY_EXPORT | FK | |
| DAT_WEEK_START | Lundi | D | — | O | | WEEKLY_EXPORT | | |
| COD_FORMAT | Format | A | 10 | O | `CSV`\|`JSON`\|`DOCX`\|`PPTX` | WEEKLY_EXPORT | (PDF optionnel) | Multi API |
| BOL_RITUAL_SUNDAY | Rituel dim 20h | B | 1 | O | | WEEKLY_EXPORT | minotOR weekly | Monitor |
| LIB_PATH | Fichier | A | 255 | N | | WEEKLY_EXPORT | | |
| DAT_GENERATED | Génération | DT | — | O | | WEEKLY_EXPORT | | |

### LEADERBOARD_CACHE (dérivé des 3 classements)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_LB | Id | N | 12 | O | Auto | LEADERBOARD_CACHE | PK | Multi §4 |
| COD_SCOPE | Scope | A | 20 | O | `all_time`\|`day_24h`\|`streak` | LEADERBOARD_CACHE | | |
| FK_USER | Joueur | N | 10 | O | | LEADERBOARD_CACHE | UNIQUE(scope,user) | |
| NBR_VALUE | Valeur | N | 12 | O | | LEADERBOARD_CACHE | | |
| DAT_COMPUTED | Calcul | DT | — | O | | LEADERBOARD_CACHE | | |

### PLAYER_SEED (pool 26)

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_SEED | Id | N | 10 | O | Auto | PLAYER_SEED | PK | players_seed_pool |
| LIB_PSEUDO | Pseudo seed | A | 50 | O | | PLAYER_SEED | UNIQUE | |
| BOL_ADMIN_DEFAULT | Adversaire base | B | 1 | O | Rutkarf=1 | PLAYER_SEED | | Monitor §5 |
| BOL_PROVISIONED | Créé en USER | B | 1 | O | | PLAYER_SEED | | |

### MINOTOR_PREF

| Code | Libellé | Type | Long. | Obl. | Domaine | Entité | Contrainte | Source |
|------|---------|------|-------|------|---------|--------|------------|--------|
| COD_MINO | Id | N | 10 | O | Auto | MINOTOR_PREF | PK | Monitor §3 |
| FK_USER | User | N | 10 | O | → USER | MINOTOR_PREF | UNIQUE | |
| BOL_ENABLED | Actif | B | 1 | O | 1 | MINOTOR_PREF | | |
| COD_TONE | Ton | A | 20 | O | `safe_kind` | MINOTOR_PREF | no shame | |
| COD_SILHOUETTE | Silhouette | A | 40 | O | `minotaure_soft_baltic_gold` | MINOTOR_PREF | | |
| BOL_WEEKLY_SUN_20H | Weekly auto | B | 1 | O | 1 | MINOTOR_PREF | | |
| BOL_APPLY_COACH | Coach Apply | B | 1 | O | 1 | MINOTOR_PREF | | |

---

## Enums récapitulatifs (corrigés)

| Domaine | Valeurs |
|---------|---------|
| TASK.COD_STATUS | A_FAIRE, EN_COURS, TERMINE |
| TASK.COD_PRIORITY | BASSE, MOYENNE, HAUTE |
| USER.COD_ROLE | PLAYER, ADMIN_GLOBAL |
| USER.COD_AUTH_PROVIDER | PASSWORD, OAUTH2, DISCORD |
| USER.COD_AVATAR_VISIBILITY | public, private |
| BAND.COD_BAND | SLEEP, SPORT, SOCIETE, RESURGENCES, TRANSITION, CULTURE, PERSO |
| SLOT_BLOCK.COD_SLOT_STATUS | todo, doing, done, skipped, OFF |
| CHALLENGE.COD_CH_STATUS | OPEN, ACTIVE, DONE, CANCELLED |
| WEEKLY_EXPORT.COD_FORMAT | CSV, JSON, DOCX, PPTX |
| LEADERBOARD_CACHE.COD_SCOPE | all_time, day_24h, streak |
| FAUCET_CLAIM.COD_TOKEN | M4T3R |
| SKUAD_TREASURY.COD_LEDGER_REASON | TAX_5PCT, MANUAL, WAGER |

---

## Attributs dérivés / non persistés (cités pour résilience UI)

| Dérivé | Calcul | Usage |
|--------|--------|-------|
| overdue_visual | due < today ∧ status ≠ TERMINE | T12 · badges |
| empty_dashboard_msg | count(tasks)=0 | Client §4.4 |
| progress_pct | terminées / total | Bonus barre |
| day_conform | 240 slots + HELLO + BYE done | Exigences §5 |
| year_cap_remaining | 87600 − claims user year | Faucet year_cap |
