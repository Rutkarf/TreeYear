<?php

namespace App\Libraries;

/**
 * Materialize 288 predefined 5mn blocks for a user/day on demand.
 * Avoids inserting 105 120 rows at registration; year fills as days are opened.
 * Days materialized under the previous 5+1 model (240 rows) are repaired
 * by inserting only the missing slots (ids are stable: b0..b9 unchanged).
 */
class SlotDayMaterializer
{
    public const SLOTS_PER_DAY = 288;
    /**
     * @return list<array<string, mixed>>
     */
    public function ensureDay(int $userId, string $date): array
    {
        $db = db_connect();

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
            for ($b = 0; $b < 12; $b++) {
                $id = sprintf('%s_h%02d_b%d', $date, $hour, $b);
                $theme = null;
                $objective = sprintf('%s · h%02d · bloc %d', $band, $hour, $b);

                // Pur 5mn : 12:42 falls in block 8 (12:40–12:45).
                if ($hour === 12 && $b === 8) {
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
                    'pause_minutes' => 0,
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

        // Insert only missing ids — repairs legacy 240-row days and
        // partial days without id collisions.
        $existingIds = array_column(
            $db->table('slot_blocks')
                ->select('id')
                ->where('user_id', $userId)
                ->where('slot_date', $date)
                ->get()
                ->getResultArray(),
            'id',
        );
        $missing = array_values(array_filter(
            $batch,
            static fn ($row) => ! in_array($row['id'], $existingIds, true),
        ));

        foreach (array_chunk($missing, 80) as $chunk) {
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
