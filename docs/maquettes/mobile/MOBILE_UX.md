# TreeYear Mobile — UX (no-scroll + drawers)

**Frame** : 390×844 (small phone) · `overflow:hidden` sur le stage  
**Stack UI** : **Bootstrap 5.3** (`row`/`col-*`, `form-*`, `btn`, **Offcanvas** 4 côtés) + tokens TreeYear  
**Qualité** : markup HTML5 / W3C — landmarks, `label for`, `aria-*`, skip link, pas de `user-scalable=no`

## Principes

1. **No page scroll** — tout le socle visible dans un viewport (header · grille Bootstrap · dock).
2. **Peek + CTA** — chaque zone montre un extrait ; bouton Bootstrap ouvre le détail.
3. **Drawer = Offcanvas Bootstrap** — contenu long / formulaires / listes :
   - **Haut** `offcanvas-top` ↑ Auth, Export, Shell log
   - **Bas** `offcanvas-bottom` ↓ Apply, Claim, Détail tâche, Slot HUD
   - **Gauche** `offcanvas-start` ← Tasks CRUD, Skuad/Guild
   - **Droite** `offcanvas-end` → Challenge / Arène, Settings
4. **Fermeture W3C** — `btn-close` (✕) · backdrop · Esc · switch d’edge (`data-move`) dans le footer offcanvas.

## Mapping écrans

| Zone home | Drawer | Side défaut | S0x |
|-----------|--------|-------------|-----|
| Auth peek | Session / login | top | S02 |
| Tasks peek (3) | Liste / détail / create | left / bottom | S03–S04 |
| 5+1 3D | Slot HUD | bottom | S10 |
| Shell | Log minotOR | top | S05 |
| Versus | Challenge | right | S07 |
| Dock Apply/Claim | Rituel / faucet | bottom | S05–S06 |
| Dock Skuad | Orgs | left | S08 |
| Dock Export | Weekly / PWA | top | S09 |
| Dock More | Settings | right | S09 |

## Fichiers

- `maquettes/mobile/index.html` — prototype live
- `maquettes/mobile/preview.png` — rendu visuel
- Miroir : `TreeYear/docs/maquettes/mobile/`
