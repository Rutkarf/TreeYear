# TreeYear · ToDoList4Resurgences

> Your year. Your blocks. Your M4T3R.

TreeYear is a personal task manager with a gamified year on top. The required base is a per-user task CRUD. The TreeYear layer turns the year into **87,600 five-minute atoms** (240 blocks a day × 365), pays **1 M4T3R** when a finished block is claimed, and stages that work inside a spatial Three.js scene.

The interface, API messages, and route names in this repository are English so another developer can join the project without reading French. A few **stable identifiers stay in their original form** on purpose. They are the database and specification contract, not display copy. See [Language and stable identifiers](#language-and-stable-identifiers).

| | |
|--|--|
| Client | Resurgences — 111 rue Consolat, 13001 Marseille |
| Charter | Baltic `#1A598C` · Grey `#737A85` · Gold `#D9B340` |
| Front | Angular 22 · Bootstrap 5.3 · Three.js r187 |
| Back | CodeIgniter 4.7 · JSON API · PHP sessions |
| Database | SQLite (development) · MySQL / MariaDB (production, Merise model) |
| Time zone | `Europe/Paris` · year **2027** |

---

## Contents

1. [What the product is](#what-the-product-is)
2. [Language and stable identifiers](#language-and-stable-identifiers)
3. [First-run journey](#first-run-journey)
4. [Requirements](#requirements)
5. [Install and run](#install-and-run)
6. [Demo account](#demo-account)
7. [Repository map](#repository-map)
8. [Frontend architecture](#frontend-architecture)
9. [Spatial scene and token pickup](#spatial-scene-and-token-pickup)
10. [Routes](#routes)
11. [HTTP API](#http-api)
12. [Data model](#data-model)
13. [M4T3R economy](#m4t3r-economy)
14. [UI rules](#ui-rules)
15. [Performance](#performance)
16. [Acceptance tests T01–T12](#acceptance-tests-t01t12)
17. [Specification archive](#specification-archive)
18. [License and confidentiality](#license-and-confidentiality)

---

## What the product is

### Task base (required)

- Register, sign in, sign out. Passwords use PHP `password_hash` / `password_verify`. The session is a server cookie, not a JWT in local storage.
- Tasks are isolated per user (rules RG01–RG13).
- Stored status codes: `A_FAIRE` · `EN_COURS` · `TERMINE`. Stored priorities: `BASSE` · `MOYENNE` · `HAUTE`. The UI shows **To do**, **In progress**, **Done**, **Low**, **Medium**, **High**.
- Filters, bulk move, list / table / PillzTask board.
- An unfinished task past its due date is flagged overdue (T12).
- A seeded demo account.

### TreeYear layer

- One year configuration, bands, themes, and a day template of **240 blocks**.
- Slot transitions: apply → start → complete → skip → off.
- Faucet claim is **idempotent**: `POST /api/faucet/claim` with `slot_id` pays 1 M4T3R once per finished slot.
- Challenge against the seeded opponent **Rutkarf** (`ADMIN_GLOBAL`). Wager 1–100, capped by M4T3R earned today.
- Skuad, league, and the guild **HolloR4V3nation**.
- Public leaderboards: `all_time`, `day_24h`, `streak`.
- Weekly export JSON / CSV.
- minotOR shell, the Three.js relief-mosaic day-map floor (the former central 5+1 stairs now live in the tiles themselves), and the O.V.N.I. organism chooser.
- PWA manifest and a service worker (`apps/frontend/public`).

The **5+1 atom** is six minutes: five minutes of focus and one minute of pause. Ten atoms fill an hour. Twenty-four hours fill 240 blocks. A non-leap year is 87,600 blocks. That number is the championship denominator shown in the UI.

---

## Language and stable identifiers

English is the language of the running site and of the messages another developer reads in the network tab.

These values are **not** renamed, because existing rows, migrations, and the Merise specification already use them:

| Kind | Examples | What the UI shows |
|------|----------|-------------------|
| Task status | `A_FAIRE`, `EN_COURS`, `TERMINE` | To do, In progress, Done |
| Task priority | `BASSE`, `MOYENNE`, `HAUTE` | Low, Medium, High |
| Minute state | `held`, `in progress`, `upcoming`, `pause` | same words (this one was renamed; it is not stored in SQL) |
| Taxon rank keys | `regne`, `embranchement`, `classe`, `ordre`, `famille`, `genre`, `espece` | Kingdom, Phylum, Class, Order, Family, Genus, Species |
| User field | `pseudo` | Username |
| API paths that are domain names | `/api/treeyear/arene/...` | the front route is `/treeyear/arena` |
| Merise column codes in the chrome | `LIB_TITLE`, `COD_STATUS`, `NBR_M4T3R_BALANCE`, `FK_USER` | kept as instrument labels |
| Rule ids | `RG01`–`RG13`, `T01`–`T12` | kept; they point at the specification |

French URLs still resolve:

| Old path | Now |
|----------|-----|
| `/connexion` | `/login` |
| `/inscription` | `/register` |
| `/taches/ajouter` | `/tasks/new` |
| `/taches/:id` | `/tasks/:id` |
| `/taches/:id/modifier` | `/tasks/:id/edit` |
| `/treeyear/arene` | `/treeyear/arena` |

The specification folder `docs/` is still French. It is the client archive (CDC, Merise, persona), not the application locale. Do not treat those pages as the current UI copy.

Some comments inside the age-call WebGL gate and the organism carousel still describe the original French implementation. New gameplay code (token pickup, preface cover, routes, API failures) is written in English. When you touch a French comment, rewrite it in English in the same change.

---

## First-run journey

The page is one spatial stack. Later layers sit on top of earlier ones.

1. **Age call** (`app-age-call-gate`). An incoming call from `@R4V3army`. **Decline** (under 21) leaves the page. **Answer** (21 or over) dives the R4V3 token into the preface. The call owns a small WebGL context and pauses the stairs scene while it is opaque.
2. **ToDoList preface** (`app-todolist-preface`). Sign in, register, or pick a Free plan (Personal, PhD researcher, Team, Organization). **Continue to O.V.N.I.** parks the preface as a cover (`parkAsCover`) instead of unmounting it. The cover stays painted behind the scene at `z-index: 0` and does not receive pointer events.
3. **O.V.N.I. drawer** (`app-organism-select-drawer`). O.V.N.I. means *Living Digital Intelligent Organism*. Three locked chains compose the avatar: taxonomy × ROI LIF motif × brain atlas. Confirming all three mounts the chimera on PillzBot.
4. **Stairs scene** (`app-stairs-canvas`). A circular arena, the relief-mosaic day-map floor (288 tiles, each 1 cm higher than the previous slot), and a field of standing R4V3 tokens. Dashboard shells (north, west, east, south-east, dock) sit in a 10vw / 10vh gutter.
5. **Walk and pick up.** Incarnate with **C** or a click. Move with WASD, arrows, the on-bot stick, or a gamepad. Crossing a token hides it, floats a gold **+1**, and adds that amount to the session M4T3R pill. The credit is local until the next profile refresh; the server ledger still moves only through `POST /api/faucet/claim`.

Hide the organism scrim (`.fond`) if you need to see the dashboard during a review. The stairs loop sleeps while `.age-call`, `.fond`, or a preface that is not the cover is on screen.

---

## Requirements

- PHP ≥ 8.2 with `intl`, `json`, `mbstring`, and `sqlite3` (or `mysqli` in production)
- Composer 2
- Node.js ≥ 20 and npm 10+ (this repo pins `packageManager` to npm 12)
- A current Chromium, Firefox, or Edge

Production option: MariaDB or MySQL 8. A `docker/` folder is reserved and not required to run locally.

---

## Install and run

The Angular dev server proxies `/api` to `http://127.0.0.1:8080` (`apps/frontend/proxy.conf.json`). Start the API before the UI.

### Backend

```bash
cd apps/backend
composer install
cp env.example .env   # skip if a local SQLite .env is already present
mkdir -p writable/database
touch writable/database/treeyear.db
php spark migrate --all
php spark db:seed TreeYearSeeder
php spark serve --host 127.0.0.1 --port 8080
```

`.env` sketch:

```ini
CI_ENVIRONMENT = development
app.baseURL = 'http://127.0.0.1:8080/'
database.default.database = /absolute/path/to/apps/backend/writable/database/treeyear.db
database.default.DBDriver = SQLite3
database.default.foreignKeys = true
encryption.key = hex2bin:...   # php spark key:generate
```

API: http://127.0.0.1:8080

If `php spark serve` is started inside a sandbox, the port is not reachable from the browser. Run it on the host.

### Frontend

```bash
cd apps/frontend
npm install
npm start
# same as: ng serve --proxy-config proxy.conf.json
```

App: http://127.0.0.1:4200

### Tests

```bash
cd apps/backend && vendor/bin/phpunit
cd apps/frontend && npm test
```

---

## Demo account

| Field | Value |
|-------|--------|
| Email | `demo@resurgences.local` |
| Password | `DemoResurgences2027!` |
| Username | `demo_player` |

Seeded opponent: **Rutkarf**, role `ADMIN_GLOBAL`.

Do not commit real secrets (`.env`, Discord OAuth, encryption keys).

---

## Repository map

```
TreeYear/
├── apps/
│   ├── backend/                 # CodeIgniter 4 JSON API
│   │   ├── app/Controllers/Api/ # Auth, Tasks, TreeYear, Faucet, Org, Tags, Public
│   │   ├── app/Libraries/       # ClaimService, WagerService, SlotDayMaterializer
│   │   ├── app/Database/        # Migrations and TreeYearSeeder
│   │   ├── app/Filters/         # AuthFilter, CORS
│   │   └── writable/database/treeyear.db
│   └── frontend/                # Angular 22
│       ├── src/app/core/        # auth, treeyear, perf profile, guards
│       ├── src/app/features/    # shell, desktop, mobile, drawer, auth
│       ├── src/app/preface/     # ToDoList cover and Free plans
│       ├── src/app/organism-select/
│       ├── src/app/shared/      # stairs, age call, task board, shells
│       └── proxy.conf.json
├── docs/                        # French CDC, Merise, mockups (archive)
└── README.md
```

Desktop mockups: `docs/maquettes/desktop/index.html` (1440×900, no page scroll).
Mobile mockups: `docs/maquettes/mobile/index.html` (390×844, Bootstrap offcanvas on four sides).
Use cases: `docs/maquettes/uml/index.html` (50 UC).

---

## Frontend architecture

`ShellComponent` is the only page `h1` (`TreeYear · Resurgence`, visually hidden). Login and register are separate routes and keep their own `h1`. Overlay titles are `h2` or `p`, wired with `aria-labelledby`.

Below 768px the shell mounts `MobileComponent`. Otherwise it mounts `DesktopComponent`. Both reuse `app-bg-shell` slots and the same task board.

`app-root` can take the class `ty-center-space`. That mode drops the 10vw / 10vh margin and lets the shells pin to the edges of the live scene. The Trident backdrop and the grid drift run only in that mode.

Global CSS (`src/styles.css`) is Bootstrap plus TreeYear overrides. Do not invent a second button or form system. The preface host is `display: contents`, so a parent `pointer-events: none` would punch through it. The preface sets `pointer-events: auto !important`, and the cover mode turns events back off.

Auth state lives in `AuthService` (`user` signal, `setBalance`). Task state lives in `TasksService`. Year, slots, claims, and challenges live in `TreeYearService`. The selected chimera lives in `InstrumentStore` and is applied to PillzBot by `applyChimeraPillz()`.

---

## Spatial scene and token pickup

Three WebGL contexts exist. They must not all run at full rate.

| Scene | File | Budget |
|-------|------|--------|
| Stairs + token field | `stairs-canvas.component.ts`, `r4v3-token-field.ts` | DPR 1, no antialias, no shadow map, low-power, `mediump`. The loop sleeps while a modal covers it or the tab is hidden. |
| O.V.N.I. carousel | `organism-carousel.ts` | Same GPU budget. Sleeps when the tab is hidden. Disposed when the drawer closes. |
| Age-call token | `age-call-gate.ts` | DPR 1. The answer dive is capped at 1280×720. |

`?perf=low` or `isLowPerf()` (integrated GPU, few cores, data saver) skips per-frame token motion (all 288 day-map coins stay, statically).

Tokens are one `InstancedMesh` of standing hexagonal coins, ported from R4V3chain `token-cell.service.ts`. The floor is the day map (`day-map-layout.ts`): 1 map = 24 h, 288 small tiles of 5 mn grouped in 24 large tiles of 1 h (16×18 grid, 1.2 m cells), one coin per slot. Relief mosaic, animated by a synchronised two-scale breathing wave, summed on every tile: each small tile has its own wave and each large 1 h square has its own wave (its 12 small tiles ride it together as a block), both locked to the same 16 s breath clock — the large-square breath (±16 cm, 0.9/0.7 rad per square) and the small-tile harmonic at twice the frequency, phase-locked so crests align (8 s cycle, 0.55 rad/tile ≈ 11-tile wavelength, ±10 cm). The slow, coherent rise-and-fall is the intended "breathing sea" effect; the waves can cross the +1 cm/slot base locally, while the base ramp still runs low at 00:00 (NW) to high at 23:55 (SE) overall. For performance the relief math is allocation-free and tile/label heights refresh at ~30 Hz (the bot and coins still follow the continuous clock). Slabs are solid down to a common base and PillzBot walks the stepped tops (`groundYAt`); the former central stairs are gone, their past/now/next tones and 5-minute history now apply to the occupied tile. Slab colours are relative to the OVNI — its exact tile gold, the next slot Baltic blue, the previous slot granite grey (repainted whenever it crosses a tile; other tiles keep claimed/past/future colours) — and every tile is labelled with its slot start time (HH:MM) on the overlay texture. PillzBot spawns on the current-time slot at first display; the **Reset Spatial** button (`resetHomeView`) instead places it on block 0 (00:00–00:05, slot 0) and frames the camera on it. `collectAlongSlots(x0, z0, x1, z1)` hides every coin whose center is within `0.48 × cell` of the movement segment, provided the step is between 0.02 m and 1.6 m — every accessible slot (not claimed, not already collected) is collectable when PillzBot crosses it, future slots included. Standing still collects nothing (sub-0.02 m creep accumulates into the next segment instead of being lost). A reused sprite named `m4t3r-pickup-plus-one` shows the count. Picking a slot up marks it `done` and claims +1 M4T3R via the atomic `treeyear/game-pickup` endpoint (idempotent); without a session the pickup stays local to the session.

Controls, matching the R4V3chain stick model:

| Input | Effect |
|-------|--------|
| WASD / arrows | Move PillzBot |
| IJKL | Camera, when keyboard joysticks are on |
| `*` | Toggle keyboard joysticks |
| Space | Jump |
| C | Incarnate / first-person chase |
| B | Build mode |
| Stick past the walk ring (`0.62`) | Run, ×3 |
| Gamepad | Sticks, A to place |

Build pieces: floor, wall, stair, pyramid.

---

## Routes

| Path | Screen |
|------|--------|
| `/` | Redirects to `/dashboard` |
| `/dashboard` | Desktop or mobile shell |
| `/desktop`, `/mobile` | Forced shell, useful for layout checks |
| `/login`, `/register` | Auth cards |
| `/tasks/new`, `/tasks/:id`, `/tasks/:id/edit` | Shell plus the matching drawer |
| `/treeyear`, `/treeyear/skuad`, `/treeyear/arena` | Shell plus year, skuad, or challenge drawer |

Guarded routes call `authGuard`. A 401 from the API sends the browser to `/login` (`session.interceptor.ts`).

---

## HTTP API

Base path `/api`. JSON. Session cookie. The browser calls it same-origin through the dev proxy (`withCredentials`).

CORS allows `http://localhost:4200` and `http://127.0.0.1:4200`.

Error body shape: `{ "message": "...", "error": "CODE" }` via `BaseApiController::fail`. Messages are English. `error` is a stable code (`VALIDATION`, `NOT_FOUND`, `FORBIDDEN`, `EMAIL_TAKEN`, `RATE_LIMIT`, `NOT_DONE`, `DAILY_CAP`, …).

### Auth

| Method | Path | Auth |
|--------|------|------|
| GET | `/auth/csrf` | public |
| POST | `/auth/register` | public · body `pseudo`, `email`, `password` (≥ 8) |
| POST | `/auth/login` | public · body `email`, `password` |
| POST | `/auth/logout` | session |
| GET, PATCH | `/auth/me` | yes |

### Tasks and tags

| Method | Path | Notes |
|--------|------|-------|
| GET, POST | `/tasks` | owner scoped |
| GET, PUT, PATCH, DELETE | `/tasks/{id}` | owner check, RG05 / RG06 |
| POST | `/tasks/{id}/archive` | soft archive |
| GET, POST | `/tags` | |
| POST | `/tasks/{id}/tags` | |
| DELETE | `/tasks/{id}/tags/{tagId}` | |

Create and update reject a bad status (RG10), a bad priority (RG11), or an empty title (RG07).

### Year, slots, faucet

| Method | Path | Notes |
|--------|------|-------|
| GET | `/treeyear` | year config |
| GET | `/treeyear/conformite`, `/bands`, `/themes` | |
| GET | `/treeyear/slots`, `/slots/current`, `/slots/{id}` | |
| PATCH | `/treeyear/slots/{id}` | |
| POST | `/treeyear/slots/{id}/apply\|start\|complete\|skip\|off` | state machine |
| POST | `/treeyear/apply\|start\|complete\|skip` | same transitions, body `slot_id` |
| POST | `/faucet/claim` | body `slot_id` · idempotent · only when `status=done` · daily cap 240 |

Slot messages: `Apply armed`, `Slot in progress`, `Slot done — claim available`, `Slot skipped`, `Slot OFF`. A second claim returns the idempotent success, it does not pay again.

### Challenge, org, export

| Method | Path | Notes |
|--------|------|-------|
| POST | `/treeyear/challenge` | wager 1–100, not against yourself |
| POST | `/treeyear/challenges/{id}/accept` | opponent only, while `OPEN` |
| POST | `/treeyear/challenges/{id}/resolve` | participant |
| GET | `/treeyear/challenges` | |
| GET | `/treeyear/arene/{a}/{b}` | legacy arena path, still on the API |
| POST, GET | `/treeyear/skuad` | create, list mine |
| POST | `/treeyear/skuad/{id}/join` | |
| GET | `/treeyear/skuad/{id}/treasury` | members only |
| POST | `/treeyear/skuad/{id}/union` and `/rival` | |
| POST | `/treeyear/guild/join` | |
| GET | `/treeyear/leagues` | |
| POST | `/treeyear/leagues/{id}/join` | |
| GET | `/assets/3d`, `/assets/audio` | |
| GET | `/export/weekly.{json\|csv}` | |
| GET, PUT | `/minotor/prefs` | |
| POST | `/discord/punch` | |

### Public

| Method | Path |
|--------|------|
| GET | `/public/leaderboard?scope=all_time\|day_24h\|streak` |
| GET | `/public/players/{pseudo}` |
| GET | `/public/mirrors`, `/public/seeds` |

---

## Data model

Migrations live in `apps/backend/app/Database/Migrations`. The Merise dictionary, MCD, MLD, and the RG/T matrix are in `docs/merise/`. Read those before changing a column.

Tables you will touch first:

- `users` — `pseudo`, `email` unique, `password_hash`, `role`, `auth_provider`, `is_demo`, `m4t3r_balance`, `m4t3r_earned_today`
- `tasks` — owner `user_id`, title, status, priority, due date
- `treeyears`, `bands`, `themes`
- `slot_blocks` — one row per atom: `slot_date`, `hour`, `block_index`, `status`, `apply_state`, `m4t3r_claimed`, `reward_m4t3r`
- `faucet_claims` — unique on `slot_id` (the idempotency key)
- challenges, skuads, leagues, guilds — Package B and Package C migrations

`TreeYearSeeder` creates the demo user, today’s 240 slots, the Rutkarf opponent, and the guild. Re-seeding is safe to inspect; do not point it at a production database.

`SlotDayMaterializer` inserts the day’s 240 blocks the first time that date is read for a user.

---

## M4T3R economy

- Finishing a slot does not pay. **Claim** pays, and only once.
- Daily cap: **240 M4T3R** (one per block). Year target: **87,600**.
- A challenge escrows the wager from `m4t3r_balance`. Accept matches it. Resolve pays the winner. You cannot wager more than you earned today.
- Walking over a ground token updates the **session** balance in `AuthService.setBalance` so the pill moves immediately. It does not insert a `faucet_claims` row. A reload reads the server balance again. If you add a real trail credit, do it as a new idempotent API, not by calling claim once per coin.

---

## UI rules

- Bootstrap 5 for structure: `container`, `row`, `col-*`, `btn`, `form-control`, `form-select`, `offcanvas`, utilities.
- TreeYear skin is CSS overrides on those classes. Tokens: Baltic `#1A598C`, grey `#737A85`, gold `#D9B340`.
- Valid HTML5: one `h1` per route, `label for` on every control, icon buttons have `aria-label`, skip link `visually-hidden-focusable`, no `user-scalable=no`, no invented attributes without a `data-` prefix.
- Drawers are Bootstrap offcanvas (`offcanvas-start|end|top|bottom`) with `data-bs-dismiss="offcanvas"`.
- Do not put `backdrop-filter` on full-viewport layers. The stairs canvas is the expensive surface; shells are opaque enough to stay readable without a blur.
- Green on the O.V.N.I. confirm buttons is validation, not a second brand color.
- `html lang` is `en`. Number pipes use `en-US`.

The workspace rule file is `.cursor/rules/treeyear-bootstrap-w3c.mdc` in the parent Resurgences folder.

---

## Performance

The expensive path is three live WebGL contexts plus full-screen blurs and infinite CSS animation. The current budget:

- Pixel ratio 1, antialias off, shadows off, `powerPreference: 'low-power'`.
- Stairs `requestAnimationFrame` is cancelled while the age call, the O.V.N.I. scrim, or the modal preface covers the scene. A 480 ms timeout polls until the scene is visible again. The preface **cover** does not pause the scene, because the arena is a window onto it.
- Token matrices are rewritten every frame only when motion is enabled. Low-perf mode keeps them static.
- `body::before` grid drift and the Trident starfield run only under `app-root.ty-center-space`.
- Fonts: Inter, Orbitron, and Roboto come from `index.html`. Do not import Inter a second time from `styles.css`.

`THREE.Clock` still warns that `THREE.Timer` is preferred. That warning is not a frame-cost bug.

---

## Acceptance tests T01–T12

Run these before calling the TreeYear layer done.

| ID | Expected |
|----|----------|
| T01–T04 | Register, duplicate email rejected, login succeeds, wrong password fails |
| T05–T07 | Create, update, delete your own tasks |
| T08–T09 | Filter by status and by priority |
| T10 | Updating someone else’s task is refused |
| T11 | Dashboard data without a session redirects to sign-in |
| T12 | An overdue unfinished task is visible |

Also check RG01–RG13, the seed, owner checks on the server (never only in the client), and layout at 375, 768, and 1280.

---

## Specification archive

These files are the French client specification. They explain *why* a code exists. They are not the locale of the app.

- `docs/CDC_TreeYear_ToDoList4Resurgences.md` — statement of work
- `docs/merise/` — data dictionary, MCD, MLD, RG/T matrix
- `docs/SPEC_TREEYEAR_MULTIJOUEUR.md` — multiplayer
- `docs/SPEC_MONITOR_SKUAD_WAGER.md` — wager monitor
- `docs/HEBERGEMENT_CI4_TREEYEAR.md` — hosting
- `docs/EXIGENCES_ENTREPRISE_BLOCS_5MN.md` — 5-minute block requirements
- `docs/maquettes/` — desktop, mobile, UML

Open a mockup locally:

```bash
cd docs/maquettes/mobile && python3 -m http.server 8765
```

---

## License and confidentiality

- The statement of work and the persona are **strictly confidential** to Resurgences and the project team.
- Application code license is still to be chosen at the GitHub publication step (MIT or client-owned).
- Out of scope: confessional content, and the named personal data of the individual sponsor. The persona document is optional and detachable.

---

*TreeYear · ToDoList4Resurgences — English working copy for collaborating developers.*
