# Héberger CodeIgniter 4 pour TreeYear Resurgence

**Contexte** : pas de nom de domaine classique pour l’instant · **mirroring de nom web** · API publique Angular ↔ CI4.

---

## 1. Ce dont CI4 a besoin

| Besoin | Détail |
|--------|--------|
| PHP | 8.1+ (8.2/8.3 recommandé) |
| Extensions | intl, mbstring, json, curl, mysqlnd/pgsql |
| Serveur | Apache (`mod_rewrite`) **ou** Nginx + PHP-FPM |
| BDD | MySQL/MariaDB ou PostgreSQL |
| HTTPS | Obligatoire dès multi-joueurs / OAuth2 / Discord |
| Document root | `public/` de CI4 (pas la racine projet) |

---

## 2. Options d’hébergement (sans acheter de domaine)

### A — VPS + IP / tunnel (recommandé apprentissage)
1. VPS (Hetzner, OVH, Oracle free…) avec Ubuntu  
2. Docker Compose : `nginx` + `php-fpm` + `mariadb` + volume CI4  
3. Accès : `https://IP` **ou** tunnel **Cloudflare Tunnel / Tailscale Funnel / ngrok**  
4. **Mirroring de nom** : hostname interne `treeyear-resurgence.local` ou nom tunnel `xxx.trycloudflare.com` mappé vers le service

### B — PaaS PHP
- **Railway / Render / Fly.io** : image Docker CI4  
- URL fournie type `*.up.railway.app` = mirroring de nom web fourni par la plateforme  
- Angular PWA peut pointer `environment.apiUrl` vers cette URL

### C — Local + partage équipe
- `php spark serve` ou Docker local  
- Tunnel pour Discord OAuth callback (`https://xxxx.ngrok-free.app/auth/discord/callback`)

### D — Shared hosting PHP (Hostinger, o2switch…)
- Upload CI4, docroot = `public/`  
- Sous-domaine gratuit ou domaine inclus → utile plus tard ; pour l’instant utiliser l’URL fournie comme **miroir de nom**

---

## 3. Système « mirroring de nom web » (exigence produit)

Sans domaine acheté, TreeYear utilise un **nom logique** résolu vers une URL réelle :

```
Nom logique          →  URL miroir
─────────────────────────────────────────
treeyear-resurgence  →  https://<tunnel-or-paas-host>
api.treeyear         →  https://<same-host>/api
pwa.treeyear         →  https://<static-host or same>/
```

Implémentation possible :
1. Table CI4 `name_mirrors (logical_name, target_url, player_or_skuad, active)`  
2. Angular lit `/api/public/mirrors` au boot  
3. OAuth Discord : callback enregistré sur l’URL miroir active  
4. Widget PWA logo 3D : `start_url` = miroir PWA

---

## 4. Stack Docker minimale (cible)

```text
services:
  web:     nginx → php-fpm (CI4 public/)
  db:      mariadb
  redis:   (sessions / rate-limit faucet) optionnel
```

Angular build → servi en static par nginx **ou** CDN / autre miroir.

---

## 5. Auth callbacks (Discord + OAuth2)

Sans domaine stable :
- Utiliser un **tunnel stable** (Cloudflare named tunnel) comme miroir principal  
- Ou PaaS URL fixe  
- Documenter rotation : si le miroir change → update Discord Developer Portal + table `name_mirrors`

---

## 6. Checklist mise en ligne MVP

1. [ ] CI4 `public/` + `.env` production  
2. [ ] Migrations joueurs / blocs / faucet / challenges  
3. [ ] HTTPS via tunnel ou PaaS  
4. [ ] Entrée `name_mirrors` pour TreeYear Resurgence  
5. [ ] Discord app + redirect URI  
6. [ ] CORS Angular PWA  
7. [ ] API publique `/api/public/*`  
8. [ ] Test claim M4T3R + son redeem côté client  

---

---

## 7. Cible mesh décentralisée (décision Romain)

En plus du PaaS Docker + local + ngrok :

| Nœud | Rôle |
|------|------|
| Raspberry Pi | Edge API / miroir local / Tor hidden service optionnel |
| Routeur mesh | Routage communautaire / survivaliste |
| Tor | Accès miroir anonymisé / resilience |
| HackRF Pro | Lien Moon Bounce / preuves RF (hors HTTP classique) |
| Cardputer | ACK / replay / UI edge |
| Bruce network | Couche mesh RF communautaire |
| ngrok / tunnel | Callbacks Discord OAuth en dev |
| PaaS Docker | API CI4 publique stable quand disponible |

Principe : **plusieurs miroirs** dans `name_mirrors` (PaaS, Pi, Tor, tunnel) — le client PWA choisit le miroir joignable.

*Document pédagogique assistant web — à joindre au CDC / pitch.*
