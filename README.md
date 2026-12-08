# TreeYear : ToDoList4Resurgences

> *Your year. Your blocks. Your M4T3R.*

Application web de gestion de tâches personnelles (socle CRUD) surmontée d’une couche année gamifiée **TreeYear** : atomes **5+1**, récompense **M4T3R**, multi (Skuad / ligues / guilde), shell minotOR, spatial Three.js, PWA.

| | |
|--|--|
| **Cliente** | Resurgences — 111 rue Consolat, 13001 Marseille |
| **Charte** | Baltique `#1A598C` · Gris `#737A85` · Or `#D9B340` |
| **Front** | Angular 22 · Bootstrap 5 · Three.js |
| **Back** | CodeIgniter 4 · API JSON · sessions PHP |
| **BDD** | SQLite (dev) · MySQL / MariaDB (prod, Merise) |

---

## Sommaire

1. [Fonctionnalités](#fonctionnalités)
2. [Prérequis](#prérequis)
3. [Installation](#installation)
4. [Compte démo](#compte-démo)
5. [Structure du dépôt](#structure-du-dépôt)
6. [Maquettes](#maquettes)
7. [API (aperçu)](#api-aperçu)
8. [Conventions UI](#conventions-ui)
9. [Recette socle (T01–T12)](#recette-socle-t01t12)
10. [Licence & confidentialité](#licence--confidentialité)

---

## Fonctionnalités

### Socle ToDoList (obligatoire)

- Inscription / connexion / déconnexion (session serveur, `password_hash` / `password_verify`)
- CRUD tâches isolées par utilisateur (RG01–RG13)
- Statuts `A_FAIRE` · `EN_COURS` · `TERMINE` · priorités `BASSE` · `MOYENNE` · `HAUTE`
- Filtres UI · signalement deadline dépassée (T12)
- Compte démo seedé

### Surcouche TreeYear

- Config année · bandes · slots (journée type 240 blocs)
- Apply / start / complete / skip · claim faucet **idempotent** (`POST /api/faucet/claim`)
- Challenge vs adversaire seed **Rutkarf** (`ADMIN_GLOBAL`) · wager 1–100
- Skuad / League / Guild **HolloR4V3nation**
- Leaderboards publics (`all_time` · `day_24h` · `streak`)
- Export weekly JSON / CSV · shell minotOR · scène Three.js (escalier 5+1)

---

## Prérequis

- **PHP** ≥ 8.1 (ext : `intl`, `json`, `mbstring`, `sqlite3` ou `mysqli`)
- **Composer** 2.x
- **Node.js** ≥ 20 · **npm** 10+
- Navigateur moderne (Chrome / Firefox / Edge)

Optionnel prod : MariaDB / MySQL 8 · Docker (dossier `docker/` prévu).

---

## Installation

### 1. Cloner

```bash
git clone <URL_DU_DEPOT> TreeYear
cd TreeYear
```

### 2. Backend (CodeIgniter 4)

```bash
cd apps/backend
composer install
cp env.example .env   # si besoin — sinon .env SQLite déjà prêt en local
```

Configurer `.env` (exemple SQLite) :

```ini
CI_ENVIRONMENT = development
app.baseURL = 'http://localhost:8080/'
database.default.database = /chemin/absolu/vers/writable/database/treeyear.db
database.default.DBDriver = SQLite3
database.default.foreignKeys = true
encryption.key = hex2bin:...   # php spark key:generate
```

Migrer + seed :

```bash
mkdir -p writable/database
touch writable/database/treeyear.db
php spark migrate --all
php spark db:seed TreeYearSeeder
php spark serve --host 127.0.0.1 --port 8080
```

API : [http://127.0.0.1:8080](http://127.0.0.1:8080)

### 3. Frontend (Angular)

```bash
cd apps/frontend
npm install
npm start
# équivalent : ng serve --proxy-config proxy.conf.json
```

App : [http://127.0.0.1:4200](http://127.0.0.1:4200)  
Le proxy redirige `/api` → `http://127.0.0.1:8080`.

### Routes front (CDC)

| Path | Description |
|------|-------------|
| `/dashboard` | Shell Desktop one-page (S01) + drawers S02–S10 |
| `/connexion` | Login |
| `/inscription` | Register |
| `/treeyear` | Même shell (entrée Year) |

---

## Compte démo

| Champ | Valeur |
|-------|--------|
| E-mail | `demo@resurgences.local` |
| Mot de passe | `DemoResurgences2027!` |
| Pseudo | `demo_player` |

Adversaire multi seed : **Rutkarf** (`ADMIN_GLOBAL`).

> Ne jamais committer de secrets réels (`.env`, clés OAuth Discord, etc.).

---

## Structure du dépôt

```
TreeYear/
├── apps/
│   ├── backend/          # CodeIgniter 4 — API JSON
│   │   ├── app/
│   │   │   ├── Controllers/Api/
│   │   │   ├── Models/
│   │   │   ├── Database/Migrations|Seeds/
│   │   │   └── Filters/AuthFilter.php
│   │   ├── public/
│   │   ├── writable/database/treeyear.db
│   │   └── database.sql  # dump schéma (SQLite / livrable)
│   └── frontend/         # Angular 22
│       ├── src/app/
│       │   ├── core/     # services, guards, models
│       │   └── features/ # desktop, auth, drawer
│       └── proxy.conf.json
├── docs/                 # CDC, Merise, specs, maquettes
│   └── maquettes/
│       ├── desktop/      # one-page 1440×900 + screens S01–S10
│       ├── mobile/       # 390×844 no-scroll + Offcanvas 4 côtés
│       └── uml/          # 50 use cases
├── docker/ · infra/      # (prévu)
└── README.md
```

Les maquettes sources vivent aussi à la racine workspace `../maquettes/` (miroir docs).

---

## Maquettes

| Surface | Fichier | UX |
|---------|---------|-----|
| Desktop | `docs/maquettes/desktop/index.html` | Navbar · 30/70 · 50/50 · Footer · **no scroll** · drawer central |
| Screens | `docs/maquettes/desktop/screens/index.html` | Galerie S01–S10 |
| Mobile | `docs/maquettes/mobile/index.html` | 390×844 · **no scroll** · Offcanvas Bootstrap haut/bas/gauche/droite + ✕ |
| Previews | `docs/maquettes/mobile/preview.png` · `preview_live_*.png` | Visuels |
| UML | `docs/maquettes/uml/index.html` | 50 UC |

Ouvrir en local :

```bash
cd docs/maquettes/mobile && python3 -m http.server 8765
# → http://127.0.0.1:8765
```

---

## API (aperçu)

Base : `/api` · JSON · cookies de session (`withCredentials` / proxy same-origin).

| Méthode | Chemin | Auth |
|---------|--------|------|
| POST | `/auth/register` · `/auth/login` · `/auth/logout` | public / session |
| GET | `/auth/me` | oui |
| GET/POST | `/tasks` | oui |
| GET/PATCH/DELETE | `/tasks/{id}` | oui (owner) |
| GET | `/treeyear` · `/treeyear/slots` · `/treeyear/slots/current` | oui |
| POST | `/treeyear/apply\|start\|complete\|skip` (body `slot_id`) | oui |
| POST | `/faucet/claim` | oui · idempotent |
| POST | `/treeyear/challenge` | oui |
| GET | `/public/leaderboard?scope=` · `/public/players/{pseudo}` | public |
| GET | `/export/weekly.{json\|csv}` | oui |

CORS autorise `http://localhost:4200` / `http://127.0.0.1:4200` avec credentials.

---

## Conventions UI

- **Bootstrap 5 uniquement** pour grille, forms, boutons, Offcanvas / landmarks
- Charte TreeYear = overrides CSS (tokens HSL), pas un second design system
- Markup **HTML5 / W3C** : `label for` · `aria-*` · skip link · pas de `user-scalable=no`
- Règle Cursor du dépôt : `.cursor/rules/treeyear-bootstrap-w3c.mdc` (workspace parent)

---

## Recette socle (T01–T12)

Avant de valider la surcouche TreeYear, le socle doit passer la recette CDC :

| ID | Attendu |
|----|---------|
| T01–T04 | Register / email UNIQUE / login OK / mauvais mdp |
| T05–T07 | Créer · modifier · supprimer (ses tâches) |
| T08–T09 | Filtres statut / priorité |
| T10 | Modification tâche d’autrui **refusée** |
| T11 | Dashboard sans session → connexion |
| T12 | Deadline dépassée non terminée **visible** |

Checklist go/no-go : RG01–13 · SQL + seed · responsive 375 / 768 / 1280 · owner check serveur.

---

## Licence & confidentialité

- Cahier des charges et persona : **STRICTEMENT CONFIDENTIEL** — cercle Resurgences + équipe projet.
- Code applicatif : à préciser au moment du push GitHub (MIT / propriétaire cliente).
- Hors scope : contenu confessionnel · données nominatives du commanditaire individuel (persona optionnel détaché).

---

## Liens docs internes

- `docs/CDC_TreeYear_ToDoList4Resurgences.md`
- `docs/merise/` (dictionnaire · MCD · MLD · matrice RG/T)
- `docs/SPEC_TREEYEAR_MULTIJOUEUR.md`
- `docs/HEBERGEMENT_CI4_TREEYEAR.md`
- `docs/maquettes/mobile/MOBILE_UX.md`

---

*TreeYear · ToDoList4Resurgences — préparation dépôt GitHub.*
