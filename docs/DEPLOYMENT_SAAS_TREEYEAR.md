# Déploiement SaaS — TreeYear (backend CI4 + frontend Angular)

> Procédure de livraison professionnelle (axe J3/J4/J5 du plan PhD).
> Environnements : `development` (local) → `staging` → `production`.

## 1. Prérequis

- PHP 8.4 (extensions CI4 + `sqlite3`), Composer, Node 20+ pour le build front.
- Un reverse proxy (Nginx/Apache) servant le front statique et
  proxifiant `/api` vers le backend (php-fpm ou `spark serve` en pré-prod).

## 2. Backend (apps/backend)

```bash
cd apps/backend
cp env .env            # une fois : adapter les valeurs, jamais committer .env
php spark migrate      # schéma de base (gitignore les données locales)
php spark serve --host 127.0.0.1 --port 8080   # pré-prod / dev
```

Production (valeurs `.env` à durcir) :

| Clé | Valeur prod | Pourquoi |
|---|---|---|
| `CI_ENVIRONMENT` | `production` | erreurs non verbeuses, caches actifs |
| `app.baseURL` | `https://ton-domaine/` | URLs canoniques |
| `app.forceGlobalSecureRequests` | `true` | cookies de session en `Secure` (HTTPS obligatoire) |
| `app.CSPEnabled` | `true` (après validation CSP front) | en-têtes de sécurité |

Vérification santé : `curl https://ton-domaine/api/health`
→ `{"ok":true,"service":"treeyear",...}`.

## 3. Frontend (apps/frontend)

```bash
cd apps/frontend
npm ci
npx ng build           # build PRODUCTION (budgets en erreurs : doit être vert)
# Servir dist/frontend/browser en statique derrière le reverse proxy,
# /api* proxifié vers le backend (voir proxy.conf.json pour la forme).
```

## 4. Sauvegarde (J4)

```bash
# Quotidien via cron (ex. 03:30) :
30 3 * * * cd /chemin/TreeYear/apps/backend && bash scripts/backup-db.sh >> writable/logs/backup.log 2>&1
```

- Cible par défaut : `writable/backups/treeyear-YYYYMMDD-HHMMSS.db`
- Rétention : 30 jours (script). **Restauration prouvée** (procédure de test) :
  arrêter le backend, restaurer le fichier copié à l'emplacement
  `database.default.database`, relancer, vérifier `/api/health` + login démo local.

## 5. Checklist avant bascule production

- [ ] `npx ng build` vert (budgets CI).
- [ ] `php spark migrate` à jour sur la base cible.
- [ ] `.env` prod : `production`, HTTPS, `forceGlobalSecureRequests=true`.
- [ ] Cron de sauvegarde actif + une restauration testée.
- [ ] Sonde `/api/health` verte depuis l'extérieur.
- [ ] Aucun secret dans le repo (`git status` propre hors `.env` ignoré).
