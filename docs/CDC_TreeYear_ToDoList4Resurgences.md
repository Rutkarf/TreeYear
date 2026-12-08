# CAHIER DES CHARGES

# TreeYear : ToDoList4Resurgences

**RELEASE** : 07.12.2026 · v1.0  
**Document** : STRICTEMENT CONFIDENTIEL  
**Volume** : 18 sections techniques densifiées · PDF fluide sans blancs  
**Persona** : document séparé **optionnel** (`Persona_Romain_Bouazza_TreeYear`) — **non joint** à la proposition par défaut

| | |
|--|--|
| **Cliente** | Resurgences — 111 rue Consolat, 13001 Marseille |
| **Produit** | TreeYear : ToDoList4Resurgences |
| **Sous-titre** | *Your year. Your blocks. Your M4T3R.* |
| **Prestataire** | Agence digitale (équipe projet) |
| **Charte** | Baltique `#1A598C` · Gris `#737A85` · Or `#D9B340` (10 %) |
| **Hors scope** | Contenu confessionnel |

---

## Page 01 — Couverture

### CAHIER DES CHARGES

**TreeYear : ToDoList4Resurgences**

Application web de gestion de tâches personnelles (socle CRUD)  
surmontée d’une couche année gamifiée TreeYear (blocs 5+1, M4T3R, multi, PWA).

| Partie | Contenu |
|--------|---------|
| Cliente | Resurgences — formation / accompagnement numérique |
| Adresse | 111 rue Consolat · 13001 Marseille |
| Prestataire | Agence digitale · représentation projet |
| Classification | STRICTEMENT CONFIDENTIEL |
| Diffusion | Cercle client + équipe projet uniquement |

*Le présent cahier décrit le produit de façon anonymisée (pas de données nominatives du commanditaire individuel).*  
*L’étude persona est un livrable **optionnel** et détaché — hors de ce CDC.*

---

## Page 02 — Table des matières

| Page | Rubrique |
|------|----------|
| 01 | Couverture |
| 02 | Table des matières |
| 03 | Présentation de l’entreprise : Cliente |
| 03 | Présentation du prestataire : Agence |
| 04 | Contexte · Objectifs · Notre proposition |
| 05 | Les rôles · Confidentialité |
| 06 | Sécurité · Notre intervention |
| 07 | Arborescence applicative |
| 08 | Intégration des pages (socle CRUD) |
| 09 | Modèle de données & règles RG01–RG13 |
| 10 | Parcours utilisateur · Interface |
| 11 | Scénarios de recette T01–T12 · Livrables |
| 12 | Surcouche TreeYear — atome 5+1 & bandes |
| 13 | Économie M4T3R · faucet · tokens |
| 14 | Multijoueur · organisations · assets 3D |
| 15 | Stack · auth · hébergement · API |
| 16 | Charte graphique · Design · Cible |
| 17 | Benchmarking / synthèse technique |
| 18 | Communication · Délai de livraison · Checklist |

---

## Page 03 — Présentation Cliente & Prestataire

### Présentation de l’entreprise : Cliente

**Resurgences** est un organisme de formation et d’accompagnement situé au **111 rue Consolat, 13001 Marseille**.  
Le présent cahier formalise la commande d’une **application web de gestion de tâches personnelles** destinée aux apprenants / utilisateurs connectés, avec exigence d’intégralité du CDC métier « gestionnaire de tâches » (CRUD, auth, RG, recette).

**Double contrat produit**
- **Couche A (obligatoire)** — ToDoList CRUD : inscription, connexion, tâches isolées par utilisateur, filtres, sécurité minimale, T01–T12.  
- **Couche B (surcouche)** — TreeYear : année découpée en blocs 5+1, récompense M4T3R, multi, spatial Three.js, PWA.

### Présentation du prestataire : Agence

Équipe projet pluridisciplinaire (conception, développement front/back, intégration, QA) chargée de :
- concevoir et livrer le socle CRUD conforme ;  
- préparer puis brancher la surcouche TreeYear ;  
- produire SQL, README, seeds démo, documentation technique.

Rôles types : chef de projet · développeur Angular · développeur CI4 · intégrateur UI · QA.

---

## Page 04 — Contexte · Objectifs · Proposition

### Contexte

Besoin d’une application web pédagogique et opérationnelle permettant à chaque utilisateur de **créer un compte**, **se connecter**, puis **gérer exclusivement ses propres tâches** (créer, consulter, modifier, supprimer, classer par statut et priorité).  
La surcouche TreeYear transforme la même logique de « tâche / bloc » en **année calendaire traçable** (87 600 blocs gagnants), avec preuve gamifiée (M4T3R) et dimensions multi / spatiales.

### Objectifs

1. Pratiquer et livrer un **CRUD** complet (Create, Read, Update, Delete).  
2. Formulaires HTML + **validation serveur**.  
3. BDD relationnelle **PHP + PDO** (via CodeIgniter 4).  
4. Inscription + connexion + **sessions serveur**.  
5. Règles métier simples (RG01–RG13).  
6. Sécurité : hash mots de passe, requêtes préparées, contrôle des droits.  
7. Interface **responsive** et lisible (Bootstrap).  
8. Surcouche TreeYear : atome 5+1, faucet M4T3R, multi, PWA, API publique.

### Notre proposition

| Couche | Livrable |
|--------|----------|
| ToDoList4Resurgences | App Angular + Bootstrap + API CI4 JSON · auth session |
| TreeYear | Slots année · claim faucet · Skuad/ligues · Three.js · PWA widget |
| Preuves | SQL · README · compte démo · recette T01–T12 verte avant surcouche |

---

## Page 05 — Les rôles · Confidentialité

### Les rôles

| Rôle | Droits |
|------|--------|
| Visiteur | Inscription · connexion uniquement |
| Utilisateur connecté | Dashboard · CRUD sur **ses** tâches · filtres |
| Joueur TreeYear | Config année · slots · claim · multi (pseudos) |
| Admin global (système) | Rôle technique `ADMIN_GLOBAL` (adversaire seed multi) — **sans identité civile** |
| Équipe projet | Accès dépôt · CI · doc — hors données perso nominatives du CDC corps |

Affichage multi : **pseudos uniquement** (pas de nom civil).

### Confidentialité

- Document **STRICTEMENT CONFIDENTIEL**.  
- Pas de diffusion hors cliente Resurgences + équipe projet.  
- Secrets (`.env`, mots de passe, clés) hors Git.  
- Données nominatives du commanditaire individuel → **hors CDC** (fichier persona optionnel, non obligatoire).

---

## Page 06 — Sécurité · Notre intervention

### Sécurité (socle + résilient)

- Jamais de mot de passe en clair · `password_hash()` / `password_verify()`.  
- Requêtes préparées PDO (CI4 Query Builder / Models).  
- Échapper l’affichage (`htmlspecialchars` / équivalent front).  
- Contrôler la **session** avant toute page privée.  
- Contrôler le **propriétaire** côté serveur (pas seulement UI).  
- Ne jamais faire confiance aux IDs URL / formulaire.  
- **CSRF** sur mutations · **rate-limit** login · HTTPS dès exposition · validation serveur même si le front valide.

### Notre intervention

1. Analyse CDC client + specs TreeYear.  
2. Scaffold Angular + CI4 + Bootstrap.  
3. Implémentation socle → recette T01–T12.  
4. Brancher TreeYear (slots, faucet, multi, spatial).  
5. Livraison SQL + README + démo + doc.

---

## Page 07 — Arborescence applicative

```
/
├── /inscription
├── /connexion
├── /dashboard          (liste + filtres statut/priorité)
├── /taches/ajouter
├── /taches/:id/modifier
├── /taches/:id         (détail facultatif)
├── /treeyear/          (année · bandes · slots)
├── /treeyear/arene
├── /treeyear/skuad
├── /api/*              (JSON CI4)
└── /export/weekly.*
```

**API publique (esquisse)**  
`GET /api/public/leaderboard` · `GET /api/public/players/:pseudo` · `POST /api/treeyear/challenge` · `POST /api/treeyear/skuad` · `POST /api/treeyear/guild/join` · `POST /api/faucet/claim` · `GET /api/export/weekly.(csv|json|docx|pptx)`

---

## Page 08 — Intégration des pages (socle CRUD)

### Inscription
Champs min : pseudo, e-mail, mot de passe (+ confirmation si prévu) · e-mail UNIQUE · hash avant INSERT · messages d’erreur clairs · validations : format e-mail · mdp ≥ 8 · sanitize.

### Connexion / déconnexion
Login e-mail + mot de passe · `password_verify()` · session · destroy à la déconnexion · redirect si non auth.

### Création / consultation / modification / suppression
Champs tâche : titre*, description, statut*, priorité*, date limite, propriétaire FK.  
Dashboard : titre, statut, priorité, échéance · badge terminées · message si liste vide.  
Modification : formulaire prérempli · vérif propriétaire.  
Suppression : confirmation · vérif propriétaire · delete définitif (version minimale).

### Statuts & priorités imposés
Statuts : **À faire** · **En cours** · **Terminé**.  
Priorités : **Basse** · **Moyenne** · **Haute**.  
Date limite : facultative · signalement visuel si dépassée et non terminée.

---

## Page 09 — Modèle de données & RG01–RG13

### Schéma SQL socle

`users(id, pseudo, email UNIQUE, password_hash, created_at)`  
`tasks(id, user_id FK, title, description NULL, status, priority, due_date NULL, created_at, updated_at)` · index `(user_id, status)`.

### Règles de gestion (texte intégral)

| RG | Énoncé |
|----|--------|
| RG01 | Une adresse e-mail ne peut appartenir qu’à un seul compte. |
| RG02 | Un utilisateur doit être connecté pour gérer ses tâches. |
| RG03 | Une tâche appartient à un seul utilisateur. |
| RG04 | Un utilisateur peut posséder plusieurs tâches. |
| RG05 | Un utilisateur ne peut modifier que ses propres tâches. |
| RG06 | Un utilisateur ne peut supprimer que ses propres tâches. |
| RG07 | Une tâche possède obligatoirement un titre. |
| RG08 | Une tâche possède obligatoirement un statut. |
| RG09 | Une tâche possède obligatoirement une priorité. |
| RG10 | Statuts = À faire, En cours, Terminé. |
| RG11 | Priorités = Basse, Moyenne, Haute. |
| RG12 | La date limite est facultative. |
| RG13 | Une tâche terminée reste visible tant qu’elle n’est pas supprimée. |

Lien optionnel TreeYear : `slot_blocks.task_id` nullable (TASK = vue métier · SLOT = instance calendaire).

---

## Page 10 — Parcours utilisateur · Interface

### Parcours (§7)
1 Arrive → 2 crée compte → 3 se connecte → 4 dashboard → 5 crée 1ʳᵉ tâche → 6 apparaît en liste → 7 modifie statut/priorité → 8 **filtres JavaScript** → 9 modifie/supprime → 10 se déconnecte.

### Pages attendues
Inscription · Connexion · Tableau de bord (liste + filtres) · Ajouter · Modifier · Détail (facultatif).

### Interface
Simple, cohérente, adaptée débutants : navbar + nom app · bouton « Ajouter une tâche » · liste ou cartes · badges statut/priorité · Modifier/Supprimer · zone filtres identifiable · **responsive** mobile + desktop · charte Baltique / gris / or.

---

## Page 11 — Recette T01–T12 · Livrables · Bonus

| ID | Action | Résultat | RG |
|----|--------|----------|-----|
| T01 | Compte données valides | Compte créé | — |
| T02 | Deux comptes même e-mail | Second refusé | RG01 |
| T03 | Bons identifiants | Dashboard | RG02 |
| T04 | Mauvais mdp | Message d’erreur | — |
| T05 | Créer tâche | En liste | RG04,07–09 |
| T06 | Modifier tâche | Données enregistrées | RG05,07–09 |
| T07 | Supprimer | Disparu BDD + liste | RG06 |
| T08 | Filtrer terminées | Seules terminées | RG10,13 |
| T09 | Filtrer priorité haute | Seules hautes | RG11 |
| T10 | Modifier tâche d’autrui | **Refusé** | RG03,05 |
| T11 | Dashboard sans connexion | Redirect connexion | RG02 |
| T12 | Deadline dépassée non terminée | Identifiable visuellement | RG12 |

**Livrables** : code source · SQL BDD · README install · compte démo · Git propre · doc courte.  
**Démo (placeholder)** : `demo@resurgences.local` / `DemoResurgences2027!`.  
**Bonus (non bloquants)** : recherche · tri · compteurs · progression % · dark mode · tags · archivage · DnD · AJAX · API REST.

---

## Page 12 — TreeYear — atome 5+1 & bandes

| Atome | Valeur |
|-------|--------|
| Focus / Pause | 5 min / 1 min |
| Densité | 10 / h · 240 / j · **87 600** / an |
| Reward | +1 M4T3R si `done` · pause = 0 · SLEEP reward ON |

| Bande | Heures | n typique | Rôle |
|-------|--------|-----------|------|
| SLEEP | 23–07 | 80 | Récup · ping ~23h |
| SPORT | 07–08 | 10 | Corps |
| SOCIETE | 08–12 | 40 | Société / admin / projets |
| RESURGENCES | 12–18 | 60 | Produit / formation |
| TRANSITION | 18–19 | 10 | Buffer · Discord bye 18:00–18:05 |
| CULTURE | 19–20 | 10 | Culture indoor |
| PERSO | 20–23 | 30 | Libre · thèmes modifiables |

États bloc : `todo` → Apply → `doing` → `done` (+ son redeem) · `skipped` grisé · `/OFF` cendre.  
Pointeuse Discord : hello **12:42–12:47** · bye **18:00–18:05**.  
Data seed : `slots_2027.jsonl` (87 600) · template jour 240.

---

## Page 13 — Économie M4T3R · faucet · tokens

| Règle | Valeur |
|-------|--------|
| Earn | 1 / bloc done · max 240 / j · 87 600 / an |
| Claim | `POST /api/faucet/claim` · idempotent · 1 claim / `slot_id` |
| Body | `{ slot_id, proof_url?, wallet_or_user }` |
| Wager | 1–100 obligatoire · ≤ balance · ≤ earned jour (≤ 240) |
| Skuad | 5 % auto sur claim + dépôt manuel · caisse collective |
| Son | `m4t3r_redeem_rawtekno.wav` (RAW TEKNO) |

Tokens : **M4T3R** · **IA R4V3** (validateur → studio) · **SAWT**. Merch Caps 100 € / 1 000 € (hors MVP socle).

---

## Page 14 — Multijoueur · organisations · assets

- Pool seed **26** pseudos · adversaire système **Admin Global** (pseudo seed).  
- Avatar public/privé · style pixel glass cyberpunk.  
- Classements simultanés : M4T3R all-time · blocs done 24 h · streak.  
- Ligues taille ∞ · multi-appartenance OK.  
- **Skuad** taille libre · défi / union · wager collectif.  
- Guilde **HolloR4V3nation** ouverte à tous.  
- Ranking public ou URL privée.  
- **minotOR** : familier 3D coach safe (Apply, claim, weekly dim. 20 h) · no shame.  
- Assets **GLTF/STL ×10** : marche · pierre · étoile · porte · capsule · colonne · arbre · nid · bouclier · cendre.  
- Vues : TreeYear · Arène · Leaderboard 3D · Guild Hall.

---

## Page 15 — Stack · auth · hébergement · API

| Couche | Choix |
|--------|-------|
| Front | Angular · **Bootstrap only** · Three.js · fallback 2D · PWA |
| Back | CodeIgniter 4 LTS · API JSON · PDO |
| Auth | Mot de passe · OAuth2 · Discord |
| Export | CSV · JSON · DOCX · PPTX |
| Host | PaaS Docker + local + ngrok · Pi · Tor post-PaaS |
| Mesh | Routeur · edge (HackRF / Cardputer) · mirroring sans domaine classique |
| Viewport QA | 375 / 768 / 1280 obligatoires |

---

## Page 16 — Charte graphique · Design · Cible

| Token | Valeur | Usage |
|-------|--------|-------|
| Baltique | `#1A598C` | Titres, CTA, navbar, liens |
| Gris R4V3 | `#737A85` | Meta, bordures, secondaires |
| Or fracturé | `#D9B340` | Accents 10 %, badges claim |
| Style | Pixel art + glassmorphisme | Avatars, panneaux, Apply |

**Cible Y1** : utilisateurs formation Resurgences → tribu / devs → clients events (cyberpunk / cypherpunk / solarpunk).  
UI débutant-friendly sur le socle · gamification progressive sur TreeYear.

---

## Page 17 — Benchmarking / synthèse technique

| Exigence cliente | Couverture TreeYear : ToDoList4Resurgences |
|------------------|--------------------------------------------|
| CRUD tâches | API CI4 + UI Angular/Bootstrap |
| Auth session PHP | Session CI4 (+ OAuth2/Discord en plus) |
| PDO préparé | Models / Query Builder |
| Filtres JS | Dashboard statut / priorité |
| T01–T12 | Recette go/no-go avant surcouche |
| Bonus API REST | Cible TreeYear native |
| Traçabilité année | 87 600 slots · faucet M4T3R |
| Multi / spatial | Skuad · arène · GLTF · PWA |

**Forces** : conformité CDC client + différenciation année gamifiée.  
**Vigilances** : isolation owner · idempotence faucet · perf slots · responsive 3 viewports.

---

## Page 18 — Communication · Délai · Checklist

### Communication
Livrables documentaires : le présent CDC · dictionnaire Merise · specs multi / faucet · seeds `slots_2027` · manifeste assets.

### Délai de livraison (jalons)

| Phase | Contenu |
|-------|---------|
| 1 | Scaffold Angular + CI4 + Bootstrap |
| 2 | Socle CRUD → **T01–T12 verts** |
| 3 | TreeYear slots + faucet + exports |
| 4 | Multi · minotOR · spatial · PWA |
| 5 | Recette globale · README · SQL · démo |

### Checklist go/no-go socle
- [ ] T01–T12 verts  
- [ ] RG01–13  
- [ ] SQL + README  
- [ ] Responsive 375/768/1280  
- [ ] Owner check serveur  

**Puis** TreeYear : 87 600 blocs · M4T3R · multi · spatial.

---

*Fin du cahier des charges — TreeYear : ToDoList4Resurgences (corps technique anonymisé).*  
*Persona optionnel : voir `Persona_Romain_Bouazza_TreeYear` — à joindre seulement si souhaité.*
