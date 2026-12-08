# Sync Figma (quota MCP Starter)

Pages déjà créées dans `Q1UwanmjSeiIPRcLknxchE` :
- `02 · Screens Desktop One-Page + Drawer` (`11:2`)
- `03 · UML 50 Use Cases TreeYear M4T3R` (`11:3`)

Contenu livré localement (à réinjecter via MCP dès reset quota) :
- `maquettes/desktop/screens/index.html` — 10 écrans S01–S10, one-page 1440×900, `overflow:hidden`, drawer central
- `maquettes/uml/index.html` + `use_cases_50.json` — 50 diagrammes UML use case

## Écrans ↔ UC

| Écran | Contenu | UC |
|-------|---------|-----|
| S01 | Home drawer fermé | UC12–13,16,20,30,33–37 |
| S02 | Drawer Auth | UC01–08 |
| S03 | Drawer Créer/Éditer | UC09–11,17–19 |
| S04 | Drawer Détail/Suppr | UC10–15 |
| S05 | Drawer Apply/minotOR | UC21–25,43 |
| S06 | Drawer Claim M4T3R | UC26–29,39 |
| S07 | Drawer Challenge | UC34–37,41 |
| S08 | Drawer Skuad/Guild | UC38,40,42,45–47 |
| S09 | Drawer Export/PWA | UC48–50 |
| S10 | Drawer Slot HUD | UC21,28,30–32,44 |

## UX Desktop (demande)

- Pas de scroll page Desktop
- Contenu additionnel = drawer modal central (ouvre / ferme / Esc)
- Gamme TreeYear M4T3R active (solde, claim, wager, faucet)
- Couverture cliente RG01–13 · T01–T12 · Apply/Claim · multi · shell · 3D · PWA

## Mobile (2026-12-07)
- `maquettes/mobile/index.html` — 390×844 no-scroll + drawers 4 côtés (✕ / scrim / swipe / Esc)
- Previews: `preview.png` · `preview_live_home.png` · `preview_live_drawer.png`
- Spec: `MOBILE_UX.md`
