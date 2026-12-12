# Méthodes d'interaction — inventaire, comptage et application TreeYear

> Réponse à la question « combien de méthodes d'action existent en
> informatique ? ». Il n'existe **aucun nombre canonique unique** : les
> taxonomies HCI (Foley & van Dam, Nielsen Norman Group, WCAG 2.2
> « modalités d'entrée ») décrivent des **familles** et des méthodes
> atomiques. Pour le webfixe/mobile pertinent, on compte **7 familles,
> 28 méthodes atomiques** ci-dessous — chacune classée : appliquée,
> déjà présente, ou exclue avec raison (résilience = ne jamais ajouter
> une méthode confuse ou concurrente d'une autre).

## Les 7 familles (28 méthodes)

### 1. Pointeur souris/trackpad (5)
| Méthode | État TreeYear |
|---|---|
| Survol (hover) | ✅ boutons thème + task-item existants ; ajoutés : cartes plans/tuiles, barre d'accueil |
| Clic (press/release) | ✅ partout (boutons natifs) |
| Double-clic | ✅ canvas carrousel + reset poignées ; **ajouté** : double-clic tâche liste = ouvrir |
| Clic droit (menu contextuel) | ✅ **ajouté** : clic droit tâche = ouvrir (les boutons restent l'alternative visible) |
| Molette / scroll | ✅ corps scrollables ; molette sur canvas = rotation carrousel existante |

### 2. Tactile (7)
| Méthode | État |
|---|---|
| Tap | ✅ boutons 44px |
| Double-tap | ✅ via double-clic synthétisé (même handler `dblclick`) |
| Appui long (long-press) | ✅ **ajouté** : tâche liste → éditer (600 ms + vibration) |
| Swipe horizontal | ✅ **ajouté** : glisser une tâche → terminer/rouvrir (>80px, retour élastique sinon) |
| Drag & drop | ✅ panneaux (borné), cartes kanban entre colonnes (existant) |
| Pinch-to-zoom | 🔸 caméras WebGL existantes (zoom scène) ; pas de pinch DOM (anti-pattern sur du texte : le zoom navigateur 200% est le chemin testé) |
| Swipe retour système | ✅ **ajouté** : bouton retour navigateur = popstate qui referme le labo (le geste OS précède l'app) |

### 3. Clavier (6)
| Méthode | État |
|---|---|
| Tab / Shift-Tab | ✅ natif (ordre DOM = visuel après F4) |
| Entrée/Espace = activer | ✅ natif restauré (hijack supprimé boucle 2) |
| Flèches | ✅ poignées drag/tilt + cartes kanban (`onCardKey`) |
| Raccourcis caractères | ✅ **ajouté** : `N` nouvelle tâche, `Échap` vider sélection (hors champs) |
| Échap = fermer/annuler | ✅ dialogues/drawers natifs |
| Recherche prédictive clavier | ✅ suggestions O.V.N.I. navigables (existant) |

### 4. Voix (2)
| Méthode | État |
|---|---|
| Commande vocale / wake-word | ✅ service Jarvis du projet (`star-conquest-jarvis`, Alt+J conversationnel) — non modifié (travail concurrent) |
| Dictée vocale | ⏸ OS/clavier système (aucune API web fiable uniforme) — exclusion motivée |

### 5. Stylet (2)
| Méthode | État |
|---|---|
| Pointeur fin + hover pression | ✅ hérité des événements Pointer Events unifiés (même code souris/tactile) |
| Bouton barillet / pression | ⏸ `button==2` non exposé partout — exclusion : aucun geste critique n'en dépend |

### 6. Mouvement appareil / caméra (3)
| Méthode | État |
|---|---|
| Secouer | ❌ **exclu** : anti-pattern (déclenchements accidentels, accessibilité) |
| Inclinaison appareil | ❌ **exclu** : permissions capteurs, batterie, imprécis |
| Geste main / regard | ❌ hors périmètre web SaaS actuel (future piste accessibilité switch-control via clavier seul, déjà couverte) |

### 7. Système & plateforme (3)
| Méthode | État |
|---|---|
| Retour navigateur / geste préc. | ✅ popstate labo + drawer shell (existant) |
| Glisser-déposer vers l'OS | 🔸 drag HTML5 non utilisé (Pointer Events maison, plus fiable) — exclusion motivée |
| Presse-papiers / coller | ✅ natif (champs), sélection texte restaurée hors poignées |

**Total décompté : 28 méthodes** — 21 appliquées/intégrées dans TreeYear,
4 couvertes par la plateforme (zoom navigateur, dictée OS, stylet unifié,
retour système), 3 exclues motivées (shake, inclinaison, geste main/caméra).

## Règles d'intégration résiliente appliquées partout

1. **Une méthode = un chemin visible** : chaque geste ajouté (long-press,
   swipe, clic droit, `N`) double un bouton visible existant — jamais la
   seule façon de faire.
2. **Pas de conflit de geste** : swipe réservé à la vue liste (le kanban
   garde son drag entre colonnes), drag des panneaux borné, scroll vertical
   jamais capturé (`touch-action: pan-y`).
3. **Annulation** : tout geste destructif (swipe-complete) est réversible
   par le même geste ; les cibles restent ≥44px en tactile.
4. **Retour tactile** : vibration courte optionnelle (`navigator.vibrate`,
   gardée), jamais bloquante.
5. **Clavier d'abord** : chaque geste a un équivalent clavier
   (`N`, flèches, Entrée) — le tactile n'est jamais le seul chemin.
