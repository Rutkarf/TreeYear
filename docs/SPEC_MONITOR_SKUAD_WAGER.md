# TreeYear Resurgence — minotOR · Wager · Skuad · Mesh

**Version** : 1.0 — 7 décembre 2026

---

## 1. Clarification blocs / M4T3R

| Métrique | Valeur exacte |
|----------|---------------|
| Blocs / heure | 10 |
| Blocs / jour | **240** |
| Blocs / an 2027 | **87 600** (pas ~90 000 — écart = jours/calendrier) |
| Reward / bloc `done` | **exactement 1 M4T3R** (plafond / bloc / jour) |
| Plafond journalier earn | **240 M4T3R** si 100 % done |
| Plafond annuel earn | **87 600 M4T3R** |

---

## 2. Wager M4T3R

| Règle | Valeur |
|-------|--------|
| Range par défi | **1 – 100** M4T3R |
| Choix | Le joueur choisit dans la limite |
| Solde | Wager ≤ balance disponible |
| Limite journalière wager sortie | ≤ **M4T3R earned aujourd’hui** (et ≤ 240) |
| Obligatoire | Oui sur tout Challenge |
| Collectif Skuad | Somme des mises individuelles ou caisse Skuad |

---

## 3. minotOR — familier 3D / coach IA

**Nom** : **minotOR** (le Minotaure-moniteur — coach IA)  
**Rôle** : personnage 3D familier du USER · coach safe & bienveillant (sportifs + entrepreneurs).

| Trait | Spec |
|-------|------|
| Ton | Hyper **safe**, bienveillant, non punitif |
| Fonction | Préparation mentale (Apply), encouragement claim, debrief skip/OFF, challenger goals |
| Silhouette | **Minotaure soft** · Baltique + accents or (figé) |
| Rendu | Avatar 3D familier (Three.js) lié au joueur |
| Scènes | **Mini-scènes interactives** (PWA widget / Apply / Arène) |
| Weekly | Rétrospective **dimanche 20h** auto |
| Caisse Skuad | **% auto 5 %** de chaque claim + dépôt manuel OK |
| Tor | Après PaaS stable (pas dès MVP) |
| Bruce network | Placeholder protocole doc — canal à brancher plus tard |
| Interdits | Shame, toxic grind, pression agressive |

Phrases types Apply :
- « On respire. Un seul bloc. Cinq minutes. Je suis avec toi. »
- « Goal clair. Preuve simple. Tu gères. »

---

## 4. Skuad

| Règle | Valeur |
|-------|--------|
| Taille | **Libre** (pas de max) |
| Défi | Toute Skuad peut **défier** une autre |
| Union | Toute Skuad peut **s’unir** à une autre |
| Wager | **Collectif** possible |

---

## 5. Pool joueurs

- Seed **26** pseudos R4V3-style : `docs/data/players_seed_pool.json`  
- **Admin Global** : `Rutkarf` (adversaire de base)

---

## 6. Son redeem

- Fichier : `docs/assets/audio/m4t3r_redeem_rawtekno.wav` (+ RAW s16le)  
- Style : RAW TEKNO · cling pièce Mario · pitch grave→aigu cypherpunk  
- Trigger : bloc `done` / claim faucet

---

## 7. Hébergement mesh (décision)

Cible hybride **décentralisée** :

| Couche | Techno |
|--------|--------|
| App / API | **PaaS Docker** + **local** + **ngrok** (dev/callback) |
| Mesh | Réseau décentralisé · **Tor** · routeur · **Raspberry Pi** |
| RF / edge | **HackRF Pro** · **Cardputer** · **Bruce network** |
| Miroir nom | Sans domaine classique — mirroring + tunnels mesh |

Doc liée : `HEBERGEMENT_CI4_TREEYEAR.md` (section mesh à croiser).

---

## 8. PWA widget

Mini-scènes interactives (tap) :
- Apply avec minotOR  
- Claim + son redeem  
- Aperçu vs Rutkarf / Skuad
