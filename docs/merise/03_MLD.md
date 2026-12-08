# MLD — Modèle Logique de Données v2 (CI4 / MySQL|MariaDB)

**Convention** : tables `snake_case` · Models CI4 · PDO Query Builder 
**Pas d’exécution live** : prépare `database.sql` livrable client (§12)

---

## 1. Mapping entité → table

| Entité | Table | PK |
|--------|-------|-----|
| USER | `users` | `id` |
| TASK | `tasks` | `id` |
| TAG | `tags` | `id` |
| TASK_TAG | `task_tags` | `id` |
| LOGIN_ATTEMPT | `login_attempts` | `id` |
| TREEYEAR | `treeyears` | `id` |
| BAND | `bands` | `code` |
| THEME | `themes` | `code` |
| SLOT_BLOCK | `slot_blocks` | `id` VARCHAR(40) |
| FAUCET_CLAIM | `faucet_claims` | `id` |
| CHALLENGE | `challenges` | `id` |
| SKUAD | `skuads` | `id` |
| SKUAD_MEMBER | `skuad_members` | `id` |
| SKUAD_UNION | `skuad_unions` | `id` |
| SKUAD_TREASURY_LEDGER | `skuad_treasury_ledger` | `id` |
| LEAGUE | `leagues` | `id` |
| LEAGUE_MEMBER | `league_members` | `id` |
| GUILD_MEMBER | `guild_members` | `id` |
| NAME_MIRROR | `name_mirrors` | `id` |
| DISCORD_PUNCH | `discord_punches` | `id` |
| ASSET_3D | `assets_3d` | `code` |
| AUDIO_REDEEM | `audio_redeems` | `code` |
| WEEKLY_EXPORT | `weekly_exports` | `id` |
| LEADERBOARD_CACHE | `leaderboard_cache` | `id` |
| PLAYER_SEED | `player_seeds` | `id` |
| MINOTOR_PREF | `minotor_prefs` | `id` |

Session PHP / CSRF : **pas de table obligatoire** (CI4 Session + Security filter).

---

## 2. Tables socle (SQL logique)

### `users`

| Colonne | Type SQL | Null | Défaut | Notes |
|---------|----------|------|--------|-------|
| id | INT UNSIGNED AI | N | | PK |
| pseudo | VARCHAR(50) | N | | affichage multi = pseudo only |
| email | VARCHAR(180) | N | | **UNIQUE** RG01 |
| password_hash | VARCHAR(255) | O | NULL | NOT NULL si auth=PASSWORD |
| auth_provider | VARCHAR(20) | N | `'PASSWORD'` | PASSWORD\|OAUTH2\|DISCORD |
| oauth_sub | VARCHAR(128) | O | NULL | UNIQUE nullable |
| created_at | DATETIME | N | CURRENT_TIMESTAMP | |
| updated_at | DATETIME | O | NULL | |
| avatar_mode | VARCHAR(10) | O | `'2D'` | |
| avatar_visibility | VARCHAR(10) | N | `'public'` | |
| avatar_style | VARCHAR(40) | N | `'pixel_glass_cyberpunk'` | |
| role | VARCHAR(20) | N | `'PLAYER'` | ADMIN_GLOBAL=Rutkarf |
| m4t3r_balance | INT UNSIGNED | N | 0 | |
| m4t3r_earned_today | SMALLINT UNSIGNED | N | 0 | cap wager |
| earned_day | DATE | O | NULL | reset compteur |
| wallet | VARCHAR(128) | O | NULL | |
| leaderboard_public | TINYINT(1) | N | 1 | |
| leaderboard_private_url | VARCHAR(255) | O | NULL | |
| is_demo | TINYINT(1) | N | 0 | demo@resurgences.local |
| is_active | TINYINT(1) | N | 1 | |

**Index** : `uk_users_email` · `uk_users_oauth_sub` · `idx_users_pseudo`

**Seed démo** : `demo@resurgences.local` / hash de `DemoResurgences2027!` · `is_demo=1`

### `tasks`

| Colonne | Type | Null | Défaut | Notes |
|---------|------|------|--------|-------|
| id | INT UNSIGNED AI | N | | PK |
| user_id | INT UNSIGNED | N | | FK CASCADE RG03 |
| title | VARCHAR(120) | N | | RG07 |
| description | TEXT | O | NULL | |
| status | VARCHAR(20) | N | `'A_FAIRE'` | RG08 RG10 |
| priority | VARCHAR(10) | N | `'MOYENNE'` | RG09 RG11 |
| due_date | DATE | O | NULL | RG12 |
| created_at | DATETIME | N | NOW | |
| updated_at | DATETIME | N | ON UPDATE | |
| archived | TINYINT(1) | N | 0 | bonus soft-delete |
| archived_at | DATETIME | O | NULL | |

**CHECK** : `status IN ('A_FAIRE','EN_COURS','TERMINE')` · `priority IN ('BASSE','MOYENNE','HAUTE')` 
**Index** : `idx_tasks_user_status (user_id, status)` · `idx_tasks_user_priority (user_id, priority)` · `idx_tasks_user_due (user_id, due_date)` 
**RG13** : pas de filtre SQL qui cache `TERMINE` par défaut (sauf `archived=1` bonus).

### `tags` / `task_tags`

| tags | task_tags |
|------|-----------|
| id, user_id FK, name VARCHAR(40), UNIQUE(user_id,name) | id, task_id FK, tag_id FK, UNIQUE(task_id,tag_id) |

### `login_attempts`

`id, email_tried, ip VARCHAR(45), success TINYINT, attempted_at` · index `(email_tried, attempted_at)` · `(ip, attempted_at)`

---

## 3. Tables TreeYear

### `treeyears`

| Colonne | Type | Notes |
|---------|------|-------|
| id | INT PK | |
| user_id | INT UNIQUE FK | 1 config active |
| product | VARCHAR(64) DEFAULT 'TreeYear Resurgence' | |
| year | SMALLINT | 2027 |
| tz | VARCHAR(64) DEFAULT 'Europe/Paris' | |
| slot_total | INT DEFAULT 87600 CHECK | |
| slots_day | SMALLINT DEFAULT 240 | |
| blocks_per_hour | TINYINT DEFAULT 10 | |
| work_min | TINYINT DEFAULT 5 | |
| pause_min | TINYINT DEFAULT 1 | |
| sleep_start | CHAR(5) DEFAULT '23:00' | |
| sleep_end | CHAR(5) DEFAULT '07:00' | |
| ping_sleep | TINYINT DEFAULT 1 | |
| reward_night | TINYINT DEFAULT 1 | |
| all_nighter_ok | TINYINT DEFAULT 1 | |
| themes_modifiable | TINYINT DEFAULT 1 | |
| perso_editable | TINYINT DEFAULT 1 | |
| visibility_fields | JSON NULL | |
| active | TINYINT DEFAULT 1 | |
| created_at | DATETIME | |

### `bands` (seed 7 — **corrige v1**)

| code | label | hours | slots_typical | sort |
|------|-------|-------|---------------|------|
| SLEEP | Sommeil | 23–07 | 80 | 0 |
| SPORT | Sport | 07–08 | 10 | 1 |
| SOCIETE | Studio | 08–12 | 40 | 2 |
| RESURGENCES | Resurgences | 12–18 | 60 | 3 |
| TRANSITION | Transition | 18–19 | 10 | 4 |
| CULTURE | Culture | 19–20 | 10 | 5 |
| PERSO | Perso | 20–23 | 30 | 6 |

### `themes`

`code PK, label, band_default FK NULL, weekday VARCHAR(10) NULL, is_system TINYINT` 
Seed minimal : `Discord_bonjour`, `Discord_aurevoir`, `Plan`, `Factu`, `Pi`, `Moon`, `Admin_Societe`, thèmes SLEEP/CULTURE…

### `slot_blocks`

| Colonne | Type | Notes |
|---------|------|-------|
| id | VARCHAR(40) PK | ISO + offset |
| user_id | INT FK | |
| treeyear_id | INT FK NULL | |
| task_id | INT FK NULL ON DELETE SET NULL | unification |
| slot_date | DATE | |
| hour | TINYINT CHECK 0–23 | |
| block_index | TINYINT CHECK 0–9 | |
| band | VARCHAR(20) FK bands | |
| theme_code | VARCHAR(40) FK themes NULL | |
| objective | TEXT NULL | |
| status | VARCHAR(15) DEFAULT 'todo' | todo\|doing\|done\|skipped\|OFF |
| work_starts_at | DATETIME | |
| work_ends_at | DATETIME | |
| pause_ends_at | DATETIME | |
| work_minutes | TINYINT DEFAULT 5 | |
| pause_minutes | TINYINT DEFAULT 1 | |
| reward_m4t3r | SMALLINT DEFAULT 1 | |
| token | VARCHAR(10) DEFAULT 'M4T3R' | |
| faucet | VARCHAR(40) DEFAULT 'R4V3chain' | |
| m4t3r_claimed | TINYINT DEFAULT 0 | |
| predefined | TINYINT DEFAULT 1 | |
| weekend | TINYINT DEFAULT 0 | |
| priority | VARCHAR(10) NULL | |
| apply_state | VARCHAR(20) NULL | |
| updated_at | DATETIME NULL | |

**Index** : `idx_slot_user_date_band (user_id, slot_date, band)` · `idx_slot_user_status (user_id, status)` · `idx_slot_task (task_id)` · `idx_slot_theme (theme_code)`

### `faucet_claims`

| Colonne | Type | Notes |
|---------|------|-------|
| id | BIGINT AI PK | |
| slot_id | VARCHAR(40) **UNIQUE** FK | idempotence |
| user_id | INT FK | |
| amount | SMALLINT DEFAULT 1 CHECK (=1) | |
| token | VARCHAR(10) DEFAULT 'M4T3R' | |
| txid_or_mock | VARCHAR(80) NULL | |
| proof_url | VARCHAR(255) NULL | |
| wallet_or_user | VARCHAR(128) NULL | |
| skuad_tax_bp | SMALLINT DEFAULT 500 | 5% |
| claimed_at | DATETIME | |

### `challenges`

`id, challenger_id FK, opponent_id FK, wager_m4t3r SMALLINT CHECK (1..100), metric, duration_h, status, winner_id NULL, skuad_a_id NULL, skuad_b_id NULL, created_at, ends_at` 
Index : `(status)`, `(challenger_id, opponent_id)`

### Skuad cluster

| Table | Colonnes clés | Contraintes |
|-------|---------------|-------------|
| skuads | id, name, motto, owner_id, max_members **NULL=∞**, league_id NULL, created_at | |
| skuad_members | id, skuad_id, user_id, role, joined_at | UNIQUE(skuad_id,user_id) |
| skuad_unions | id, skuad_left_id, skuad_right_id, kind UNION\|RIVAL, created_at | CHECK left≠right · UNIQUE pair |
| skuad_treasury_ledger | id, skuad_id, claim_id NULL, user_id NULL, delta_m4t3r, reason, created_at | |

### Ligues / guilde / miroirs / punches

Identiques dictionnaire ; indexes UNIQUE membership ; `guild_members.user_id UNIQUE` ; `discord_punches (user_id, punched_at)` + `slot_id` nullable.

### Assets / audio / export / LB / seed / minotOR

| Table | PK / notes |
|-------|------------|
| assets_3d | `code` VARCHAR(40) · paths gltf/stl · usable flags |
| audio_redeems | `code` · wav/raw · trigger `done_claim` |
| weekly_exports | UNIQUE(user_id, week_start, format) · format CSV\|JSON\|DOCX\|PPTX |
| leaderboard_cache | UNIQUE(scope, user_id) · scopes all_time\|day_24h\|streak |
| player_seeds | pseudo UNIQUE · is_admin_default · provisioned |
| minotor_prefs | user_id UNIQUE · tone safe_kind · weekly_sun_20h |

---

## 4. FK résumé

```
tasks.user_id → users.id ON DELETE CASCADE
tags.user_id → users.id CASCADE
task_tags.task_id → tasks.id CASCADE
task_tags.tag_id → tags.id CASCADE
treeyears.user_id → users.id CASCADE
slot_blocks.user_id → users.id CASCADE
slot_blocks.treeyear_id → treeyears.id SET NULL
slot_blocks.task_id → tasks.id SET NULL
slot_blocks.band → bands.code
slot_blocks.theme_code → themes.code
faucet_claims.slot_id → slot_blocks.id CASCADE
faucet_claims.user_id → users.id
challenges.*_id → users.id / skuads.id
skuad_* → skuads / users / faucet_claims
league_members → leagues / users
guild_members.user_id → users.id
name_mirrors.user_id → users.id
discord_punches.user_id → users.id
discord_punches.slot_id → slot_blocks.id SET NULL
weekly_exports.user_id → users.id
leaderboard_cache.user_id → users.id
minotor_prefs.user_id → users.id
```

---

## 5. Index prioritaires (recette + perf)

| Besoin | Index |
|--------|-------|
| T02 / RG01 | UNIQUE users.email |
| T05–T09 listes | (user_id, status) (user_id, priority) |
| T10 isolation | filtre `user_id = session` obligatoire en Model |
| T12 overdue | (user_id, due_date, status) |
| Faucet idempotent | UNIQUE faucet_claims.slot_id |
| Vue jour TreeYear | (user_id, slot_date, band) |
| Wager / multi | challenges players · leaderboard_cache scope |
| Rate-limit | login_attempts (email, attempted_at) |

---

## 6. Enums / CHECK stratégie

VARCHAR + CHECK (portable) **ou** ENUM MySQL pour domaines stables. 
Validation **serveur obligatoire** même si Angular valide (CDC p.15).

---

## 7. Livrable SQL client (§12) — contenu minimal attendu

1. CREATE DATABASE + tables `users`, `tasks` (+ index) 
2. Option TreeYear : reste des tables 
3. SEED bands ×7 · themes Discord · assets ×10 · audio · player_seeds ×26 · user demo · admin Rutkarf 
4. README installation (hors MLD fichier)

---

## 8. Alignement Models CI4 (prévision)

`UserModel`, `TaskModel`, `SlotBlockModel`, `FaucetClaimModel`, `ChallengeModel`, `SkuadModel`, … 
`$useTimestamps = true` où `created_at`/`updated_at` · `$allowedFields` hors PK · callbacks owner-check.
