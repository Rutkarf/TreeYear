<?php

namespace App\Controllers\Api;

/**
 * Accès âge — principe de confiance (aucune sanction).
 *
 * GET  /api/access/status       -> { banned: false } (compat descendante)
 * POST /api/access/age-decline  -> { banned: false } (no-op : plus aucun
 *                                  bannissement d'IP ; le refus est un
 *                                  panneau poli côté client, jamais une
 *                                  sanction serveur)
 *
 * Les anciens endpoints de bannissement sont neutralisés plutôt que
 * supprimés pour ne pas casser les clients en cache ; ils ne lisent ni
 * n'écrivent plus aucune liste d'IP.
 */
class AccessController extends BaseApiController
{
    public function status()
    {
        return $this->ok(['banned' => false]);
    }

    public function ageDecline()
    {
        return $this->ok(['banned' => false]);
    }
}
