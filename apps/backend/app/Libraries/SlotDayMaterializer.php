<?php

namespace App\Libraries;

/**
 * Materialize 240 predefined 5+1 blocks for a user/day on demand.
 * Avoids inserting 87 600 rows at registration; year fills as days are opened.
 */
class SlotDayMaterializer
{
    /**
     * @return list<array<string, mixed>>
     */
    public function ensureDay(int $userId, string $date): array
    {
        $db = db_connect();
        $existing = $db->table('slot_blocks')
            ->where('user_id', $userId)
            ->where('slot_date', $date)
            ->countAllResults();

        if ($existing >= 240) {
            return $db->table('slot_blocks')
                ->where('user_id', $userId)
                ->where('slot_date', $date)
                ->orderBy('hour', 'ASC')
                ->orderBy('block_index', 'ASC')
                ->get()
                ->getResultArray();
        }

        if ($existing > 0) {
            // Partial day — leave as-is to avoid id collisions; caller can repair later.
            return $db->table('slot_blocks')
                ->where('user_id', $userId)
                ->where('slot_date', $date)
                ->orderBy('hour', 'ASC')
                ->orderBy('block_index', 'ASC')
                ->get()
                ->getResultArray();
        }

        $ty = $db->table('treeyears')
            ->where('user_id', $userId)
            ->where('active', 1)
            ->get()
            ->getRowArray();
        $treeyearId = $ty['id'] ?? null;

        $weekend = in_array((int) date('N', strtotime($date)), [6, 7], true) ? 1 : 0;
        $now = date('Y-m-d H:i:s');
        $schedule = $this->daySchedule();
        $batch = [];

        foreach ($schedule as $hour => $band) {
            for ($b = 0; $b < 10; $b++) {
                $id = sprintf('%s_h%02d_b%d', $date, $hour, $b);
                $theme = null;
                $objective = sprintf('%s · h%02d · bloc %d', $band, $hour, $b);

                if ($hour === 12 && $b === 7) {
                    $theme = 'Discord_bonjour';
                    $objective = 'Pointeuse Discord bonjour 12:42';
                } elseif ($hour === 18 && $b === 0) {
                    $theme = 'Discord_aurevoir';
                    $objective = 'Pointeuse Discord aurevoir 18:00';
                } elseif ($band === 'SLEEP') {
                    $theme = 'Sleep';
                }

                $batch[] = [
                    'id' => $id,
                    'user_id' => $userId,
                    'treeyear_id' => $treeyearId,
                    'task_id' => null,
                    'slot_date' => $date,
                    'hour' => $hour,
                    'block_index' => $b,
                    'band' => $band,
                    'theme_code' => $theme,
                    'objective' => $objective,
                    'status' => 'todo',
                    'work_minutes' => 5,
                    'pause_minutes' => 1,
                    'reward_m4t3r' => 1,
                    'token' => 'M4T3R',
                    'faucet' => 'R4V3chainzFaucet',
                    'm4t3r_claimed' => 0,
                    'predefined' => 1,
                    'weekend' => $weekend,
                    'priority' => 'MOYENNE',
                    'apply_state' => 'idle',
                    'updated_at' => $now,
                ];
            }
        }

        foreach (array_chunk($batch, 80) as $chunk) {
            $db->table('slot_blocks')->insertBatch($chunk);
        }

        return $db->table('slot_blocks')
            ->where('user_id', $userId)
            ->where('slot_date', $date)
            ->orderBy('hour', 'ASC')
            ->orderBy('block_index', 'ASC')
            ->get()
            ->getResultArray();
    }

    /** @return array<int, string> hour => band */
    private function daySchedule(): array
    {
        $map = [];
        for ($h = 0; $h < 24; $h++) {
            if ($h >= 23 || $h < 7) {
                $map[$h] = 'SLEEP';
            } elseif ($h === 7) {
                $map[$h] = 'SPORT';
            } elseif ($h >= 8 && $h < 12) {
                $map[$h] = 'SOCIETE';
            } elseif ($h >= 12 && $h < 18) {
                $map[$h] = 'RESURGENCES';
            } elseif ($h === 18) {
                $map[$h] = 'TRANSITION';
            } elseif ($h === 19) {
                $map[$h] = 'CULTURE';
            } else {
                $map[$h] = 'PERSO';
            }
        }

        return $map;
    }
}
