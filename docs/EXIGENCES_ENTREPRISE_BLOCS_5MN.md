# Exigence entreprise — blocs 5+1 · faucet M4T3R · année complète

**Priorité** : règle d’entreprise + gamification R4V3chain 
**Version** : 1.4 — 7 décembre 2026 

---

## 1. Unité de temps (gagnante)

| Paramètre | Valeur |
|-----------|--------|
| Focus | **5 minutes** |
| Pause | **1 minute** (eau / respiration — 0 nicotine, 0 caféine) |
| Cycle | **6 minutes** |
| Blocs gagnants / heure | **10** |
| Récompense | **+1 M4T3R** / bloc `done` |
| Faucet | **R4V3chain** (`R4V3chainzFaucet`) |
| Définition | **Tous les blocs sont prédéfinis à l’avance** (`predefined: true`) |

Preuve mathématique heure : `10 × 5 min + 10 × 1 min = 60 min`.

---

## 2. Année entière utilisée (24 h)

Chaque heure de **2027** porte 10 blocs gagnants.

| Total | Calcul | Valeur |
|-------|--------|--------|
| Blocs gagnants / jour | 24 × 10 | **240** |
| Blocs gagnants / an | 365 × 240 | **87 600** |
| M4T3R max / jour | | **240** |
| M4T3R max / an (100 % done) | | **87 600** |
| Minutes pause / an | 87 600 × 1 | **87 600 min** |

Aucun trou : bandes couvrent **00:00 → 24:00**.

### Bandes horaires

| Bande | Heures | Rôle |
|-------|--------|------|
| `SLEEP` | 23:00–07:00 | Récup prédéfinie (toujours « utilisée ») |
| `SPORT` | 07:00–08:00 | Sport matin |
| `SOCIETE` | 08:00–12:00 | **Matin société** Studio / Pi / Moon Bounce / Admin |
| `RESURGENCES` | 12:00–18:00 | **Après-midi** produit / planning |
| `TRANSITION` | 18:00–19:00 | Repas / Discord 18:05 / buffer |
| `CULTURE` | 19:00–20:00 | Lion’s mane · cordyceps · reishi · piment |
| `PERSO` | 20:00–23:00 | Podcasts / vie perso |

**Pointeuse** 
- Bonjour : bloc `12:42–12:47` (index 7 de 12h) — thème `Discord_bonjour` 
- Au revoir : bloc `18:00–18:05` (index 0 de 18h) — thème `Discord_aurevoir`

> Alignement : `SOCIETE` démarre à **08:00** (heures pleines pour 10 blocs/h). Ancien 08:15 absorbé.

---

## 3. Gamification faucet

```
Bloc status → done
 ⇒ claim idempotent faucet R4V3chain
 ⇒ +1 M4T3R
 ⇒ m4t3r_claimed = true
```

- Pas de double claim sur le même `slot_id`. 
- Pause **ne paye pas** (hors compteur gagnant). 
- Contrat JSON : `docs/data/faucet_m4t3r_contract.json` 
- Repo référence : `/home/rutkarf/dev/R4V3chainzFaucet`

### API future (CI4)

`POST /api/faucet/claim` 
Body : `{ slot_id, proof_url?, wallet_or_user }` 
Response : `{ ok, amount: 1, token: "M4T3R", txid_or_mock }`

---

## 4. Prédéfinition

Chaque enregistrement année contient **avant exécution** :
- `objective` (texte)
- `theme_code`
- `band`
- `reward_m4t3r: 1`
- `predefined: true`

Fichiers :
- `docs/data/slots_2027.jsonl` — **87 600** lignes 
- `docs/data/slots_2027_day_template.json` — 240 blocs d’un jour 
- `docs/data/slots_2027_summary.json`

---

## 5. Conformité jour

Jour **conforme** si :
1. Tous les blocs du jour existent (240) — toujours vrai si on charge l’année 
2. Discord bonjour + au revoir `done` 
3. Objectif M4T3R journalier tracké (cible libre ; plafond 240)

---

## 6. Lien UX spatial / Angular

- Objet Three.js = **1 bloc gagnant 5 min** 
- Glow / hauteur += 1 quand `m4t3r_claimed` 
- Compteur HUD : `M4T3R earned / 87600`

---

*v1.2 remplace le grain « pause 5 min / 138 slots bandes ».*
