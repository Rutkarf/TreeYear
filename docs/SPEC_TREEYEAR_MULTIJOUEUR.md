# TreeYear Resurgence — Spec Multijoueur & Configuration

**Version** : 2.0 — 7 décembre 2026  
**Produit** : **TreeYear Resurgence**  
**Product Owner final** : Romain / admin **Rutkarf**  
**Statut** : décisions figées (hors scaffold app)

---

## 1. Identité produit

| Champ | Valeur |
|-------|--------|
| Nom produit | **TreeYear Resurgence** |
| Sous-titre | *Your year. Your blocks. Your M4T3R.* |
| PO final | Romain — admin adversaire de base : **Rutkarf** |
| Affichage joueurs | **Pseudos uniquement** (pas de nom civil) |
| Capacité seed | **26 joueurs** (pseudos) |
| Adversaire défaut | Admin **Rutkarf** (seul adversaire de base) |

### Identité visuelle

| Élément | Spec |
|---------|------|
| Avatar | Public **ou** privé · **pixel art** · **glassmorphisme cyberpunk** |
| Palette | **Bleu Baltique** + **gris R4V3chain** + **10 % or fracturé** |
| Apply | Cadre gamifié de **préparation mentale** (avant démarrage bloc) |

### Sons & états bloc

| État | Rendu |
|------|-------|
| `todo` | Objet 3D neutre |
| `doing` + Apply | Cadre préparation mentale |
| `done` | Glow + son **redeem R4V3 / M4T3R** + claim faucet +1 |
| `skipped` | Reste **grisé** |
| `/OFF` (temps écoulé) | Devient **cendre** |

---

## 2. Assets 3D — 10 GLTF / STL

Objets **utilisables en structure et texture**. Inclure obligatoirement une **marche d’escalier**.

| # | ID asset | Usage |
|---|----------|-------|
| 01 | `marche_escalier` | Structure progression / Marche Success |
| 02 | `pierre_bloc` | Bloc générique |
| 03 | `etoile_claim` | Claim M4T3R |
| 04 | `porte_bande` | Entrée de bande |
| 05 | `capsule_chrono` | Chrono Caps / merch |
| 06 | `colonne_leaderboard` | Classement 3D |
| 07 | `arbre_year` | Tronc TreeYear |
| 08 | `nid_culture` | Zone CULTURE (myco/piment) |
| 09 | `bouclier_skuad` | Skuad / guilde |
| 10 | `cendre_off` | État /OFF |

Dossier : `docs/assets/gltf/` (+ `.stl` miroir pour impression / tooling).  
Manifeste : `docs/assets/ASSETS_3D_MANIFEST.json`.

---

## 3. Joueur & TreeYear configurable

```
Player {
  id, pseudo, avatar_mode: public|private,
  avatar_style: pixel_glass_cyberpunk,
  auth: pseudo_mdp | oauth2 | discord,
  treeyear: {
    product: "TreeYear Resurgence",
    year, bands[], themes[], visibility_fields[],
    sleep: { start: "23:00", end: "07:00", ping_activates: true },
    perso_blocks: user_editable,
    themes_modifiable: true,
    all_nighter_ok: true  // tout modifiable
  },
  m4t3r_balance, wallet
}
```

- Blocs **PERSO** : libres utilisateur.  
- Thèmes : modifiables.  
- Nuit blanche créative : possible (tout modifiable).  
- **SLEEP** préconfiguré 23h–07h ; un **ping ~23h** active le mode Sleep.  
- Reward nuit : **ON**.  
- Le joueur choisit **quoi afficher** aux autres.

---

## 4. Confrontation

### Classements (les 3, simultanés)
1. M4T3R cumulé **all-time**  
2. Blocs done **24 h**  
3. **Streak** jours consécutifs  

### Défis
- **Wager M4T3R obligatoire**  
- Adversaire seed : **Rutkarf**

### Organisations
| Entité | Règle |
|--------|-------|
| League | **Taille infinie** · multi-appartenance OK |
| **Skuad** | Sous-groupe / squad créable dans ou hors ligue |
| Guilde HolloR4V3nation | **Ouverte à tous** |

### Visibilité classement
- **Public** si option sélectionnée  
- **Sinon** URL privée partageable

---

## 5. Client & exports

| Élément | Décision |
|---------|----------|
| Client | **PWA** Angular + Bootstrap |
| Widget | **Logo 3D** sur téléphone utilisateur |
| Imports/exports | **CSV · JSON · DOCX · PowerPoint** |
| Rituel | **Rétrospective weekly** (PPTX/DOCX) |

---

## 6. Auth

| Méthode | Statut |
|---------|--------|
| Pseudo + mot de passe | Autorisé |
| **OAuth2** | Exclusif hors duo pseudo/mdp |
| **Discord** | Exclusif hors duo pseudo/mdp |

Pas d’autres providers (Google/GitHub/etc.) hors OAuth2 générique + Discord.

---

## 7. Hébergement & nommage (sans domaine classique)

- Hébergement CI4 : voir `docs/HEBERGEMENT_CI4_TREEYEAR.md` (options VPS / PaaS / Docker).  
- **Pas de nom de domaine** dédié pour l’instant.  
- **Système de mirroring de nom web** (alias / reverse-proxy / tunnel / path-based) — détail dans la doc hébergement.  
- **API publique** TreeYear obligatoire.

---

## 8. API publique (esquisse)

```
GET  /api/public/leaderboard?scope=day|week|year|all_time|streak
GET  /api/public/players/:pseudo
POST /api/treeyear/challenge   (wager_m4t3r required)
POST /api/treeyear/skuad
POST /api/treeyear/guild/join  (HolloR4V3nation open)
GET  /api/treeyear/arene/:pseudo_a/:pseudo_b
POST /api/faucet/claim
GET  /api/export/weekly.(csv|json|docx|pptx)
```

---

*Décisions utilisateur 07/12/2026 intégrées. Questions ouvertes → vague suivante dans le chat.*
