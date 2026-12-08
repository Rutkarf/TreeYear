# Cahier des charges — Resurgences 2027

**Document** : CDC_Resurgences_2027_Romain  
**Version** : 1.5 — 7 décembre 2026  
**Auteur** : Romain (assistant développeur web)  
**Workspace** : `/home/rutkarf/Resurgences`  
**Livrables associés** : `CDC_Resurgences_2027_Romain.docx` · `Pitch_Resurgences_2027.pptx` · `EXIGENCES_ENTREPRISE_BLOCS_5MN.md`  
**Statut** : documentation de recherche / exigence produit — **aucun code applicatif** dans cette version.  
**Règle entreprise prioritaire** : bloc gagnant = **5 min + 1 min pause** · **10 / heure** · **+1 M4T3R** faucet R4V3chain · **87 600** blocs prédéfinis (année 24 h, nuit incluse).  
**Produit nom officiel** : **TreeYear** (TODO List spatiale 3D — concurrent multijoueur, configurable, year-first).

---

## Page 1 — Garde & confidentialité

### Titre
**TREEYEAR RESURGENCE** — Cahier des charges personnel & produit  
TreeYear Resurgence · Multijoueur · M4T3R · SOCIETE · Moon Bounce

### Objet
Ce document compile le profil, les objectifs 2027, le calendrier horaire, le catalogue des **Marches Success** et les exigences produit pour l’application **Resurgences** (front Angular + Bootstrap, back CodeIgniter 4 LTS, navigation spatiale Three.js).

**Unité atomique entreprise (v1.2)** : **1 bloc gagnant = 5 min focus + 1 min pause** (10 / heure). Chaque bloc `done` ⇒ **+1 M4T3R** via faucet **R4V3chain**. **Tous** les blocs de l’année sont prédéfinis (24 × 365 × 10 = **87 600**).

### Confidentialité
Document destiné à l’usage personnel de Romain et à l’accompagnement formation entreprise. Ne pas diffuser hors cercle autorisé. Données de santé, budget et stratégie commerciale : traitement restreint.

### Périmètre exclu
Sujets spirituels / confessionnels : **hors scope définitif** de ce CDC et de l’application documentée ici.

---

## Page 2 — Synthèse exécutive (North star 31/12/2027)

Au 31 décembre 2027, la réussite se mesure ainsi :

| Axe | Critère objectif |
|-----|------------------|
| Moon Bounce | Pipeline live : hash ledger → trame SAWT → HackRF (gate légal) → relecture Cardputer ; greffe mesh LoRa *la-buche* ; 1er message = hash TX créatrice du boog R4V3 |
| Sociétés | Studio + Pi créées (jalon janvier, accompagnement création) |
| CA | Plafond de verre visé **1 000 000 €** (seuil opérationnel initial **100 000 €**) |
| Perso | **50 000 €** encaissés sur compte Revolut **hors** sociétés |
| Posture | Sportif · Expert monétique / crypto · Entrepreneur (socle : solidaire, safe, respectueux) |
| Corps | 80 kg au 01/01/2028 · végétarien strict · reset nicotine + caféine |
| Produit | **TreeYear** opérationnel : blocs prédéfinis, multijoueur, faucet M4T3R, browsing spatial, KPI acquisition |

**Resurgences** = façon de mettre en pratique les skills web avec un parcours formateur / pédagogique pour les développeurs, dans une société qui prône l’inclusion — et cockpit de toutes les marches vers le plafond 1 M€.

---

## Page 2c — minotOR · Wager · Pool · Mesh

| Élément | Décision |
|---------|----------|
| Coach IA | **minotOR** — familier 3D, safe, bienveillant |
| Son redeem | `assets/audio/m4t3r_redeem_rawtekno.wav` (RAW TEKNO cypherpunk) |
| Earn | 1 M4T3R/bloc · **240/jour** · **87 600/an** |
| Wager | 1–100 · ≤ earned du jour · obligatoire |
| Skuad | Taille libre · défi ou union · wager collectif |
| Admin Global | **Rutkarf** · pool 26 : `data/players_seed_pool.json` |
| Host | PaaS Docker + local ngrok + mesh Tor/Pi/HackRF/Cardputer/Bruce |

Spec : `SPEC_MONITOR_SKUAD_WAGER.md`

---

## Page 2b — TreeYear Resurgence (décisions produit)

| Champ | Décision |
|-------|----------|
| Nom produit | **TreeYear Resurgence** |
| PO final | Romain |
| Admin adversaire | **Rutkarf** |
| Joueurs seed | **26** pseudos |
| Visuel | Pixel art glassmorphisme cyberpunk · bleu Baltique · gris R4V3 · 10% or fracturé |
| Assets | **10 GLTF/STL** structure+texture (dont marche d’escalier) |
| Apply | Cadre gamifié préparation mentale |
| Done | Son redeem M4T3R + claim faucet |
| Skipped | Grisé |
| /OFF | Cendre |
| Classements | all-time · 24h · streak |
| Wager | M4T3R **obligatoire** |
| Org | Ligues infinies · Skuad · HolloR4V3nation ouverte |
| Client | PWA + widget logo 3D · CSV/JSON/DOCX/PPTX weekly |
| Auth | Pseudo+mdp · OAuth2 · Discord |
| Réseau | API publique · mirroring nom web · sans domaine dédié |

Specs : `SPEC_TREEYEAR_MULTIJOUEUR.md` · `HEBERGEMENT_CI4_TREEYEAR.md` · `assets/ASSETS_3D_MANIFEST.json`

---

## Page 3 — Portrait professionnel

| Champ | Valeur |
|-------|--------|
| Prénom | Romain |
| Âge | 31 |
| Base | Marseille (jusqu’en 2030) puis Suisse (Lausanne / Genève) |
| Situation | Célibataire ; tribu d’ami·e·s large, lifestyle décentralisé / autonome / survivaliste |
| Origines | Italo-français-kabyle, né à Paris ; racines sociales niçoises ; valeur centrale : l’humain |
| Présentation 10 s | Jeune talentueux à force de travail, diplomate, « nounours » très sociable |
| Rôle actuel | Assistant développeur web en formation — debug / soutien des développeurs |
| Langues | Français, anglais (aisé) ; notions d’espagnol et d’italien |
| Mobilité formation | Intégration École 42 visée **juillet** |
| Sens du mot Resurgences | Sentiment de **sécurité dans une situation d’urgence** grâce au réseau social et humain |

**Adjectifs aujourd’hui** : solidaire · safe · respectueux  
**Adjectifs 2027** : sportif · expert monétique/crypto · entrepreneur  
**Refus** : perdre le socle solidaire / safe / respectueux.

Association cible : **HolloR4V3nation** — utilité décentralisée et solidaire.

---

## Page 4 — Parcours de formation

| Élément | Détail |
|---------|--------|
| Scolaire | BAC L de niveau (sans obtention) |
| Pro | 14 mois de formation rémunérée : Concepteur Développeur d’Applications + Développeur web |
| Expérience | 2–3 ans en tant que développeur web (courant / professionnel) |
| Autodidaxie | Ondes / RF · cybersécurité · intérêts quantiques (exploration) |
| Pédagogie | Ateliers événementiel I.T. ; formation de la tribu aux nouvelles techs |
| Soft skills forts | Collaboration · gestion du stress · pragmatisme |
| Apprentissage | Pomodoro / deep work à structurer dans Resurgences ; pair programming apprécié |

---

## Page 5 — Stack & contraintes techniques Resurgences

### Stack quotidienne (niveau auto-déclaré)

| Techno | Niveau (1–5) | Note |
|--------|--------------|------|
| HTML / CSS / JS / TS | 5 | Base solide |
| Angular | 5 | Front exclusif Resurgences |
| Spring Boot | 5 | Usage quotidien hors Resurgences |
| PHP / SQL / Git / Linux | 5 | |
| CodeIgniter 4 | **3** | Backend **imposé** pour Resurgences (LTS) — montée en compétence |

### Règles non négociables produit

1. **Frontend** : Angular uniquement.  
2. **Responsive** : **Bootstrap uniquement** (leçon R4V3chain-en : mobile/desktop divergents = échec).  
3. **Backend** : CodeIgniter 4 LTS — API JSON (pas de vues serveur pour l’UI).  
4. **Spatial** : Three.js pour le browsing des marches / calendrier.  
5. **Outils hors code** : déjà maîtrisés (Figma, Notion, Obsidian, Excel, wallets, etc.) — intégrables comme preuves de marche.

Point de douleur historique : **responsive**. Resurgences doit prouver mobile = desktop en structure Bootstrap dès le MVP.

---

## Page 6 — Inventaire projets locaux (1/2)

Corpus sous `/home/rutkarf/dev` (76 entrées). Synthèse orientée produit :

| Projet | Une ligne |
|--------|-----------|
| **O.V.N.I** | Organisme Vivant Numérique Intelligent — fierté majeure, forte composante 3D / science |
| **niha0** | Network Intelligence Hub Access Open — AI Office (agents + CEO) |
| **MoonBounce** | Pont R4V3chain → Cardputer ADV → écho EME (sim / HackRF) — SAWT |
| **R4V3chain / R4V3chain-en** | Chaîne / front ; EN = échec responsive mobile ≠ desktop |
| **R4V3chainzFaucet** | Faucet local Angular + mock API |
| **DartChainz-app / DartVz** | Blockchain pédagogique Angular full-stack |
| **cardputer** | Workspace M5Stack Cardputer ADV (Stamp-S3A) |
| **GlobalStructure** | Cartographie SAS / Sàrl / Association HolloR4V3nation |
| **AchatMaterielRessourceR1D** | Liste matériel Studio (~8 459 € TTC, 41 lignes) |
| **CahierDesCharges** | CDC historiques (M00nB0unce, Resillience, SPEKTR, BookMeBitch…) |
| **RivieraPrestigeTransfer** | Site + API VTC premium Côte d’Azur |
| **SumUpExpert** | Vitrine + API vendeur SumUp |
| **FreeToyz / CDAExamen*** | Parcours examen CDA / Angular |
| **AECDIDEVmediateurNumerique** | Médiateur numérique (scaffold reconstruit) |
| **CLIENTsiteWeb** | Clients : potager, sneakers, VTC |
| **wardrive** | Exports / outils wardrive |
| **PWN-TAG (fork ekomsSavior)** | Outil réseau / ngrok |
| **SozietyBOTz** | Bot Discord |
| **Resillience / azertyuiop / SpawnKiller** | Projets Angular pay / variants |
| **BlockchainNaiveCoin / Chainz / Rutkarf** | Expérimentations ledger / JS |

Inventaire exhaustif : voir annexe page 26 et fichier `docs/inventaire_repos.md`.

---

## Page 7 — Leçons projets (fierté vs échec)

### Fierté — O.V.N.I & niha0
- Beaucoup de **3D** et d’ambition systémique.  
- Référence UX pour Resurgences spatial : présence, profondeur, « monde » plutôt que liste plate.  
- niha0 : hub de contrôle / agents — inspiration cockpit KPI.

### Échec — R4V3chain ENG
- Responsive **non fini** : vue mobile et desktop **complètement différentes**.  
- Leçon produit Resurgences : **une seule grille Bootstrap**, composants partagés, tests viewport obligatoires avant « Done » d’une marche UI.

### Autres signaux
- Multiples CDC déjà écrits → culture documentation à conserver (SPEKTR, M00nB0unce).  
- Récupération USB / photorec → besoin de **sauvegarde structurée** dans les marches Admin.

---

## Page 8 — Écosystème juridique & entités

### Studio
Optimise et accompagne le client de **l’idée au déploiement** (tous stades).  
Matin pro (08:15–12:00) : plan Q1–Q4, facturation mensuelle, extraction vers Pi.

### Pi
Possède les entités juridiques liées aux **possessions** : code, noms de domaine, noms d’entreprise.  
Règle économique : **Pi facture ×7 le coût** à Studio quand le dossier est **INPI** ; sinon revente / don direct au client (**non incorporation** dans Pi).

### Association HolloR4V3nation
Association d’utilité **décentralisée et solidaire** (gouvernance / communauté — à jalonner après création SOCIETE).

### Cartographie locale (`GlobalStructure`)
Présence de dossiers : Association H0LL0W R4V3 NATI0N · SAS R4V3chain · SAS Pi / Scripture · Sàrl RES1LIENCE · BookMeBitch · For Human Conception · 611 Korp Store — base de narration groupe à clarifier administrativement avec expert-comptable.

### Accompagnement
- **Création** : validation parcours + système achat matériel.  
- **Matériel technique** : dossier commun ~**9 000 €** (relevé 4 déc. 2026 : **8 459,35 € TTC**, 41 lignes Amazon).  
- Compétences manquantes assumées : **legal** & **accounting** → marches dédiées + prestataires.

---

## Page 9 — Offre commerciale & tokens

### Clients idéaux
Événementiel **physique ou virtuel** — growth hacking techno · cyberpunk · cypherpunk · solarpunk.

### Offres merch
| Offre | Prix | Contenu |
|-------|------|---------|
| Chrono Caps | 100 € | Merch + redeem **100 R4V3** |
| Chrono Caps Année 2028 | 1 000 € | Merch premium annuel |

### Tokens / utilitaires
| Token | Rôle |
|-------|------|
| **m4T3R** | Micro-token IA / matière service |
| **IA R4V3** | Token validateur / utility professionnel : validation d’étapes projet → renvoi tokens vers Studio (SaaS de service) |
| **SAWT** | Token de gouvernance (+ message / SMS vers la Lune dans Moon Bounce) |

### Embauche (politique inclusion)
- Niveau **MASTER** ;  
- sinon **RQTH** si en dessous de Master.  
Pédagogie : startup limitless / formation continue.

### Canaux KPI
La TODO Resurgences doit **remplir le plafond de verre 1 M€** via marches calculées : démarchage, canaux d’acquisition, conversion — sans KPI « mensongers ».

---

## Page 10 — Moon Bounce (vision produit)

### Définition
Envoyer un **SAWT** (SMS / message court vers la Lune) depuis un **HackRF Pro**, pouvoir **relire / replay** avec un **Cardputer**.  
Pont documenté : **R4V3chain → Cardputer ADV → écho EME (simulé ou HackRF) → retour**.

### État
~**20 %** idée / codebase locale. S’appuyer sur `/home/rutkarf/dev/MoonBounce` (protocol R4E1, canal, devices, firmware, tests).

### Deadline
**Sortie 31 janvier** (jalon critique Q1).

### Premier message
Hash de la transaction créatrice du **boog R4V3**.

### Extension
Greffe au projet mesh **LoRa « la-buche »**.

### Garde-fous (extrait LEGAL_TX)
Émission RF **jamais** implicite : `--demo` par défaut ; TX réelle seulement avec `--arm-tx` + `EME_TX_AUTHORIZED=1` + `--freq`. Illégal TX = 0.

---

## Page 11 — Moon Bounce — Marches Success jusqu’au 31 janvier

Séquence type (à cocher dans Resurgences) :

| # | Marche (20 min) | Done observable |
|---|-----------------|-----------------|
| MB-01 | Relire `research/CHAMP.md` + noter H0 en 5 puces | Note datée |
| MB-02 | Faire tourner `python -m unittest` MoonBounce | Tests verts screenshot |
| MB-03 | Demo bounce `--fixture` sans RF | Rapport hash match |
| MB-04 | Vérifier firmware Cardputer `r4v3_eme.ino` | Flash plan écrit |
| MB-05 | Brancher Cardputer série 115200 / ACK | Log ACK |
| MB-06 | Préparer fixture = hash TX boog R4V3 | JSON fixture versionné |
| MB-07 | Documenter gate TX (checklist LEGAL) | Checklist signée |
| MB-08 | Spécifier greffe LoRa la-buche (1 page) | Spec MD |
| MB-09 | Script replay Cardputer | Commande reproductible |
| MB-10 | Répétition générale demo 31 jan | Vidéo / IQ dump si autorisé |
| MB-11 | Landing / preuve publique (sans TX illégale) | URL ou PDF |
| MB-12 | Post-mortem 31 jan + backlog février | Doc 1 page |

Thèmes **alternés** avec SOCIETE / Resurgences-UI dans la journée (voir pages 16–17).

---

## Page 12 — Matériel technique / admin société

**Source** : `~/dev/AchatMaterielRessourceR1D/Liste_Materiel_SOCIETE.html|.pdf`  
**Relevé** : 4 décembre 2026 · **41 lignes** · **Total TTC estimé 8 459,35 €** (cible dossier ~9 k€).

### Objet du dossier
1. Compenser fatigue / charge cognitive et physique (ergonomie, silence, mobilité).  
2. Sécuriser Studio locale (IA, 3D, edge) sans dépendance cloud.  
3. Documenter essais terrain (vidéo / audio).

### Exemples de lignes (extrait)
- Station mobile GIGABYTE Gaming A16 Pro RTX 5080 — IA locale + Three.js (~2 600 €)  
- Kit drone HolyBro X500 V2 — proto edge  
- Raspberry Pi 500 FR — banc IoT  
- Hub USB-C, sacs mobilité, etc.

### Marches Admin associées
Facture codebase / justificatifs · validation admin · suivi livraison · inventaire asset Studio.

---

## Page 13 — Produit TreeYear (vision)

**TreeYear** est le nom officiel du produit. Resurgences = instance TreeYear de Romain.

### Priorité utilisateurs année 1
1. **Romain** (joueur n°1 / instance Resurgences)  
2. Tribu + développeurs → premiers adversaires
3. Clients événementiels cyberpunk/cypherpunk/solarpunk

### Promesse
TreeYear doit rendre chaque joueur plus **opérationnel et traçable** — M4T3R earned = preuve de travail gamifiée. Plafond CA = résultat de blocs done.

### Métaphore spatiale
Journée = **chemin** / **carte** / zones thématiques (îles) : MoonBounce · SOCIETE · PI_HOLDING · Resurgences-UI · Santé · Sport · Acquisition · Admin-Societe.

### TODO atomique + gamification (exigence entreprise v1.2)
- **5 min focus + 1 min pause** = 1 bloc gagnant · **10 blocs / heure**  
- **+1 M4T3R** / bloc `done` via faucet **R4V3chain** (claim idempotent)  
- Année **entière 24 h** prédéfinie : **87 600** blocs · max **87 600 M4T3R**  
- Bandes : `SLEEP` · `SPORT` · `SOCIETE` · `RESURGENCES` · `TRANSITION` · `CULTURE` · `PERSO`  
- Données : `docs/data/slots_2027.jsonl` · `faucet_m4t3r_contract.json` · `EXIGENCES_ENTREPRISE_BLOCS_5MN.md`

### Feedback succès
Check silencieux + preuve attachée (commit, screenshot, message Discord, facture, photo culture). Gamification XP : option secondaire après MVP.

---

## Page 14 — TreeYear : multijoueur & configuration

### Configuration joueur
Chaque joueur paramètre son **TreeYear** : nom, année, bandes, thèmes, objets 3D, reward nuit on/off.  
Romain : reward nuit **ON** (87 600 M4T3R plafond).

### Confrontation
- Classement jour / semaine / an / all-time (métrique : M4T3R, blocs done, streak)  
- Défi direct inter-joueurs (bande + durée + wager M4T3R optionnel)  
- Ligues / guilde HolloR4V3nation / saisons Q1–Q4

### Endpoints futurs CI4
`GET /api/treeyear/leaderboard` · `POST /api/treeyear/challenge` · `GET /api/treeyear/arene/:a/:b`

Spec complète : `docs/SPEC_TREEYEAR_MULTIJOUEUR.md`.

## Page 14b — Spatial browsing Three.js (exigences UX)

| Exigence | Description |
|----------|-------------|
| Objet TODO | Chaque marche 20 min = objet spatial (pierre / marche d’escalier / étoile / porte — choix visuel à figer en design) |
| Zones | Une zone par thème métier |
| Navigation | Marcher + téléporter + zoom calendrier → espace |
| Success | Paysage qui évolue (lumière / hauteur) quand Done = true |
| Échelle temps | Monde **jour** (blocs horaires) + vue **semaine** + vue **année 2027** |
| Accessibilité | Fallback **UI 2D** obligatoire (Bootstrap) ; éviter flashes agressifs |
| Audio | Silence par défaut ; podcasts hors scène 3D (écoute perso 20h–07h) |

Contrainte : scène Three.js **dans** Angular ; layout chrome = Bootstrap.

---

## Page 15 — Journée type & calendrier (5+1 · 10/h · 24 h)

| Créneau | Bande | Blocs gagnants | Contenu |
|---------|-------|----------------|---------|
| 23:00–07:00 | `SLEEP` | 80 | Récup prédéfinie (année remplie) |
| 07:00–08:00 | `SPORT` | 10 | Sport matin |
| 08:00–12:00 | `SOCIETE` | 40 | **Matin société** Studio / Pi / Moon Bounce / Admin |
| 12:00–18:00 | `RESURGENCES` | 60 | **Après-midi** planning / produit |
| 12:42–12:47 | (RESURGENCES #7) | 1 | Discord **bonjour** |
| 18:00–19:00 | `TRANSITION` | 10 | Repas / buffer · Discord **au revoir** 18:00–18:05 |
| 19:00–20:00 | `CULTURE` | 10 | Lion’s mane · cordyceps · reishi · piment |
| 20:00–23:00 | `PERSO` | 30 | Podcasts / vie perso |

**Par heure** : 10 × (5 min + 1 min pause).  
**Par jour** : **240** blocs · max **240 M4T3R**.  
**Par an** : **87 600** blocs · max **87 600 M4T3R** (`slots_2027_summary.json`).

**Job** : pointeuse Discord + faucet claim à chaque `done`.

---

## Page 16 — Catalogue blocs gagnants (1/2)

Modèle obligatoire (v1.2) :

`ID | Bande | 5 min + 1 pause | Objectif prédéfini | Done | +1 M4T3R faucet | Preuve`

### Bandes / thèmes
`SPORT` · `SOCIETE` · `RESURGENCES` · `CULTURE` (+ sous-thèmes MoonBounce, Pi, Acquisition, Admin-Societe…)

### Catalogue seed (à valider) — marches = paquets de 5 slots

| ID | Thème | Fenêtre type | Objectif (4×5 min) | Done | Preuve |
|----|-------|--------------|-------------------|------|--------|
| SP-01 | Sport | 07:00–07:25 | Échauffement + série A | Série A cochée | Note / montre |
| SP-02 | Sport | 07:30–07:55 | Série B + étirements | Fin séance | Idem |
| RD-01 | SOCIETE | 08:15–08:35 | Rédiger objectifs Q1 | Doc Q1 v0 | Fichier daté |
| RD-02 | SOCIETE | 08:40–09:00 | Découper Q2 milestones | Tableau Q2 | Sheet |
| RD-03 | SOCIETE | 09:05–09:25 | Q3 cashflow hypothèses | 5 lignes CA | Sheet |
| RD-04 | SOCIETE | 09:30–09:50 | Q4 risques / mitigations | Liste 5 risques | MD |
| PI-01 | PI_HOLDING | 09:55–10:15 | Lister actifs à détenir (domaines, code) | Inventaire | Sheet |
| PI-02 | PI_HOLDING | 10:20–10:40 | Modéliser facture ×7 INPI | Exemple chiffré | PDF/MD |
| MB-01 | MoonBounce | 10:45–11:05 | Voir page 11 | Selon MB-xx | — |
| AD-01 | Admin-Societe | 11:10–11:30 | Pointer facture matériel technique | Ligne validée | PDF |
| AD-02 | Admin-Societe | 11:35–11:55 | Prep RDV admin 3 questions | Liste | Note |
| UI-01 | Resurgences-UI | 12:30–12:50 | Wireframe jour Bootstrap | Frame mobile+desktop | Image |
| UI-02 | Resurgences-UI | 12:55–13:15 | Spec entité Marche Success | Schéma champs | MD |
| AQ-01 | Acquisition | 13:20–13:40 | Lister 10 prospects event | CRM 10 | Sheet |
| AQ-02 | Acquisition | 13:45–14:05 | Draft offre Chrono Caps 100€ | Texte offre | MD |
| AQ-03 | Acquisition | 14:10–14:30 | Draft Caps 1000€ 2028 | Texte offre | MD |
| UI-03 | Resurgences-UI | 14:35–14:55 | Parcours spatial zones | Plan 8 îles | MD |
| UI-04 | Resurgences-UI | 15:00–15:20 | Critères Done Bootstrap | Checklist viewport | MD |
| MB-xx | MoonBounce | 15:25–15:45 | Suite pipeline | Voir p.11 | — |
| RD-05 | SOCIETE | 15:50–16:10 | Template facture mensuelle | Template | Doc |
| PI-03 | PI_HOLDING | 16:15–16:35 | Règles non-incorporation client | Clause 1/2 page | MD |
| AQ-04 | Acquisition | 16:40–17:00 | Canal LinkedIn / event — 5 messages | 5 drafts | Doc |
| UI-05 | Resurgences-UI | 17:05–17:25 | Spec API CI4 `/marches` | Endpoints | MD |
| UI-06 | Resurgences-UI | 17:30–17:50 | Spec auth session/JWT | Décision écrite | MD |
| AD-03 | Admin-Societe | 17:55–18:15 | Sync Discord émargement check | Procédure | MD |

Pause 5 min entre chaque : eau · respiration · **zéro nicotine / caféine**.

---

## Page 17 — Catalogue Marches Success (2/2) — Santé & règles

| ID | Thème | Objectif 20 min | Done | Preuve |
|----|-------|-----------------|------|--------|
| SA-01 | Santé | Plan repas végétarien J+1 | Menu écrit | Note |
| SA-02 | Santé | RDV psy : recherche 3 praticiens | 3 contacts | Sheet |
| SA-03 | Santé | Médecin holistique : shortlist | 2 options | Sheet |
| SA-04 | Santé | Coach mental : message prise de contact | Message envoyé | Screenshot |
| SA-05 | Santé | Protocol reset nicotine J0 (triggers) | Liste triggers | MD |
| SA-06 | Santé | Protocol reset caféine (remplacements) | Liste remplacements | MD |
| SA-07 | Santé | Pesée / tracking poids vers 80 kg | Valeur notée | Log |
| SA-08 | Santé | Podcast learning 20 min (NetworkChuck / Korben / Waked XY / ekoms) | 1 idée appliquée | Note |
| CU-01 | Culture | Lion’s mane + Cordyceps (slots 19:05–19:25) | Gestes + photo | Log culture |
| CU-02 | Culture | Reishi + Piment (slots 19:30–19:50) | Gestes + mesures T°/RH | Log culture |

### Règles d’orchestration
1. Grain **5+1** obligatoire · **10 blocs/h** · année **24 h** sans trou.  
2. Chaque bloc prédéfini · `done` ⇒ claim **1 M4T3R** (R4V3chain faucet).  
3. Matin = **SOCIETE** · après-midi = **RESURGENCES** · 19h = **CULTURE**.  
4. Si dérive (scroll / nicotine) : SA-05 prioritaire.  
5. Bandes sacrées si journée dégradée : **SPORT** · **Discord** · **SOCIETE**.

### Signal d’alarme (peur principale à tracker)
Dérive productive (0 preuve / jour) et reprise stimulants — Resurgences affiche streak « preuves » pas « heures assises ».

---

## Page 18 — Lifestyle reset (hors confessionnel)

| Domaine | État / cible |
|---------|--------------|
| Nicotine | Usage ancien (~20 ans) ; **0 tentative d’arrêt** jusqu’ici → reset total 2027 |
| Caféine | Considérée malsaine → reset total avec nicotine |
| Alimentation | **Aucun produit animal** ; compléments cités (ex. shilajit) — validation santé avec praticien |
| Sport | Bande `SPORT` 07:00–08:00 (12×5 min) |
| Culture indoor | Bande `CULTURE` 19:00–20:00 — **lion’s mane · cordyceps · reishi · piment** (live) |
| Poids | **80 kg** au 1er janvier 2028 |
| Santé mentale | Mettre en place suivi psy + médecin holistique + coach préparation mentale |
| Vie amoureuse | Non prioritaire ; focus solo ; enfants envisagés vers 40 ans |
| Budget | AAH + APL ~1 300 € + ~1 000 € Resurgences ; loyer charges eau/élec ~700 € ; stress argent actuel faible |
| Médias | Remplacer musique par **podcasts** (ekomsIsmysavior, Waked XY, NetworkChuck, Korben — ideal EN / YouTube) |

---

## Page 19 — Pédagogie & inclusion

### En entreprise / Resurgences
- Rôle : assistant qui **forme en debugant** et documente.  
- Ateliers pratiques événementiel I.T. déjà vécus.  
- Former la tribu aux new techs = ADN produit (mode « parcours formateur »).

### Politique RH future
MASTER ou RQTH — inclusion réelle, pas cosmétique.

### Inclusion produit
Accessibilité UI (fallback 2D, Bootstrap clair, contrastes), pédagogie startup limitless, sécurité humaine (« safe ») comme valeur UI/UX.

---

## Page 20 — Spec fonctionnelle (1/2) — Domaine métier

### Entités minimales (API CI4)

| Entité | Champs clés |
|--------|-------------|
| User | id, display_name, timezone Europe/Paris |
| Theme | code (MoonBounce…) |
| March | id, theme, starts_at, ends_at, objective, done_criteria, proof_url, status |
| DayPlan | date, ordered march_ids |
| Pause | march_id, duration_sec=300 |
| KpiEvent | type (prospect, facture, mint…), amount, channel |
| AssetPi | type (domain, code, brand), linked_client, inpi_flag, bill_factor |
| DiscordPunch | kind (hello/bye), punched_at |

### Écrans Angular (Bootstrap)
1. **Jour** — timeline 20+5  
2. **Espace 3D** — zones + objets marches  
3. **Fallback liste** — même données  
4. **KPI** — progression plafond 1 M€  
5. **Moon Bounce board** — checklist 31 jan  
6. **Admin preuves** — upload / liens

---

## Page 21 — Spec fonctionnelle (2/2) — Non-fonctionnel & stack

| Exigence | Détail |
|----------|--------|
| API | REST JSON CI4 ; CORS pour Angular |
| Auth | À trancher JWT vs session cookie (marche UI-06) — default proposé : JWT court + refresh |
| Responsive | Breakpoints Bootstrap ; test obligatoire 375 / 768 / 1280 avant Done UI |
| Perf 3D | Graceful degrade → 2D |
| i18n | FR d’abord ; EN plus tard (Suisse 2030) |
| Hébergement | Budget machine / domaine à confirmer en Admin |
| Qualité | Pas de magie : Controllers fins, Services métier, Models données (discipline type Spring) |
| Interdit | Autre framework CSS que Bootstrap pour Resurgences UI chrome |

---

## Page 22 — Données, vie privée, sync

- Année 1 : utilisateur principal = Romain.  
- Données santé / budget : **minimisation** ; pas de partage tiers sans consentement.  
- Preuves (screens Discord, factures) : stockage local ou cloud chiffré — décision marche Admin.  
- Pas de tracking religieux.  
- Export : capacité d’exporter marches + KPI en CSV pour comptable.

---

## Page 23 — Roadmap Q1–Q4

### Q1 (déc–mars)
- Création Studio + Pi (janvier)  
- Moon Bounce **31 janvier**  
- Matériel technique réception / inventaire  
- CDC validé + MVP Resurgences (jour + marches + API CRUD)  
- Premiers prospects Chrono Caps

### Q2
- Spatial Three.js MVP  
- Facturation mensuelle Studio rodée · premiers ×7 Pi si INPI  
- Acquisition event (10→50 prospects)  
- École 42 (si juillet → préparer candidature / tests)

### Q3
- Offres tokens utility en démo  
- Association HolloR4V3nation statuts  
- CA trajectoire vers 100 k€

### Q4
- Consolidation merch 2028 Caps  
- Audit KPI honesty  
- Préparation mobilité Suisse 2030 (veille)  
- Bilan 31/12/2027 vs North star

**Matins** = moteur SOCIETE ; **après-midis** = Resurgences produit + formation.

---

## Page 24 — Risques & mitigations

| Risque | Impact | Mitigation |
|--------|--------|------------|
| Responsive raté (déjà vécu) | Produit inutilisable mobile | Bootstrap only + checklist viewport |
| TX RF illégale / dangereux | Légal / matériel | Gate LEGAL_TX ; demo d’abord |
| Legal / accounting manquants | Blocage SOCIETE | Prestataires + marches Admin |
| Reset nicotine/caféine difficile (0 tentative/20 ans) | Santé / focus | Marches SA-05/06 ; remplacements ; coach |
| Trop de projets parallèles | Dispersion | Alternance thématique + 3 marches sacrées |
| Plafond 1 M€ irréaliste court terme | Moral | Jalons 100 k€ + pipeline acquisition visible |
| CI4 niveau 3 | Retard API | Formation express Routes/Filters/Validation |

---

## Page 25 — KPI & reporting

### KPI pro (traçables sans mentir)
- **M4T3R claimed / jour** (plafond 240) et **/ an** (plafond 87 600)  
- Blocs `done` par bande (SPORT, SOCIETE, RESURGENCES, CULTURE…)  
- Preuves attachées / blocs  
- Prospects contactés / semaine · offres Chrono Caps  
- Avancement checklist Moon Bounce %  
- Factures Studio / mois · extractions Pi ×7  
- CA cumulé vs 100 k€ puis 1 M€ · Revolut perso vs 50 k€

### KPI corps / ops
- SPORT : 10/10 blocs matin  
- CULTURE : 10/10 le soir (4 cultures touchées / semaine)  
- Jours sans nicotine / caféine  
- Poids → 80 kg  
- Discord bonjour (12:42) & au revoir (18:00) `done`

Reporting : vue KPI dans Resurgences + export mensuel DOCX one-pager (habitude assistant web).

---

## Page 26 — Annexes

### A. Glossaire
| Terme | Définition |
|-------|------------|
| Marche Success | Bloc 20 min + pause 5 min avec Done observable |
| SAWT | Message / SMS « vers la Lune » + token gouvernance |
| R4V3 | Écosystème chaîne / tokens / identité projet |
| m4T3R | Micro-token service IA |
| Pi | Entité de détention (IP, domaines) — facture ×7 si INPI |
| la-buche | Projet mesh LoRa à greffer |
| HackRF Pro | SDR TX/RX pour Moon Bounce |
| Cardputer | M5Stack ADV — ACK / replay |
| Resurgences | OS TODO spatial + cockpit formation / inclusion |

### B. Inventaire repos
Voir `docs/inventaire_repos.md` (76 entrées générées depuis `/home/rutkarf/dev`).

### C. Sources locales critiques
- `/home/rutkarf/dev/MoonBounce`  
- `/home/rutkarf/dev/O.V.N.I` · `niha0`  
- `/home/rutkarf/dev/AchatMaterielRessourceR1D`  
- `/home/rutkarf/dev/GlobalStructure`  
- `/home/rutkarf/dev/CahierDesCharges`

### D. Livrables de cette vague
1. `CDC_Resurgences_2027.md` (source)  
2. `CDC_Resurgences_2027_Romain.docx`  
3. `Pitch_Resurgences_2027.pptx`  

### E. Prochaine étape après validation
Ajuster le catalogue Marches Success avec Romain, **puis seulement** scaffold Angular + CI4.

---

*Fin du cahier des charges v1.0 — Resurgences 2027.*
