# Revue — blocs 5+1 · faucet M4T3R · année complète

**Atome** : 5 min focus + **1 min** pause 
**Densité** : **10 blocs gagnants / heure** 
**Reward** : **+1 M4T3R** via faucet **R4V3chain** si `done` 
**Année** : **87 600** blocs prédéfinis (`docs/data/slots_2027.jsonl`) 
**Interdit** : nicotine, caféine (y compris pendant la pause 1 min)

## Validation règles

| Règle | OK/MODIF/DROP | Note |
|-------|---------------|------|
| 5+1 min = cycle | | |
| 10 blocs / heure | | |
| 1 bloc done = 1 M4T3R | | |
| Tous les blocs année prédéfinis (24 h) | | |
| SOCIETE 08:00–12:00 (heures pleines) | | |
| RESURGENCES 12:00–18:00 | | |
| CULTURE 19:00–20:00 (4 cultures) | | |
| SLEEP aussi gamifié (+1 M4T3R / bloc) | | |
| Claim faucet idempotent / slot_id | | |

## Bandes (comptage annuel)

| Bande | Blocs / an | OK/MODIF/DROP |
|-------|------------|---------------|
| SLEEP | 29 200 | |
| SPORT | 3 650 | |
| SOCIETE | 14 600 | |
| RESURGENCES | 21 900 | |
| TRANSITION | 3 650 | |
| CULTURE | 3 650 | |
| PERSO | 10 950 | |
| **TOTAL** | **87 600** | |

## Décisions restantes

1. Les blocs `SLEEP` gagnent-ils vraiment 1 M4T3R (oui = plafond 87 600) ou reward 0 la nuit ? 
2. Wallet / compte faucet : adresse ou user local mock ? 
3. Affichage HUD spatial : compteur `earned / 87600` OK ?

**Validation** : [ ] Règles 5+1 + faucet + année complète approuvées
