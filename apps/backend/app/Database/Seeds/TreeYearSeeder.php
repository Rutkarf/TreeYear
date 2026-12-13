<?php

namespace App\Database\Seeds;

use CodeIgniter\Database\Seeder;

class TreeYearSeeder extends Seeder
{
    public function run()
    {
        $now = date('Y-m-d H:i:s');
        $today = date('Y-m-d');

        $demoHash = password_hash('DemoResurgences2027!', PASSWORD_DEFAULT);
        $adminHash = password_hash('AdminRutkarf2027!', PASSWORD_DEFAULT);

        $this->db->table('users')->ignore(true)->insertBatch([
            [
                'pseudo' => 'demo_player',
                'email' => 'demo@resurgences.local',
                'password_hash' => $demoHash,
                'auth_provider' => 'PASSWORD',
                'role' => 'PLAYER',
                'm4t3r_balance' => 1284,
                'm4t3r_earned_today' => 86,
                'earned_day' => $today,
                'is_demo' => 1,
                'is_active' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'pseudo' => 'Rutkarf',
                'email' => 'rutkarf@resurgences.local',
                'password_hash' => $adminHash,
                'auth_provider' => 'PASSWORD',
                'role' => 'ADMIN_GLOBAL',
                'm4t3r_balance' => 105120,
                'm4t3r_earned_today' => 288,
                'earned_day' => $today,
                'is_demo' => 0,
                'is_active' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ],
        ]);

        $demo = $this->db->table('users')->where('email', 'demo@resurgences.local')->get()->getRowArray();
        $admin = $this->db->table('users')->where('email', 'rutkarf@resurgences.local')->get()->getRowArray();
        $demoId = (int) $demo['id'];
        $adminId = (int) $admin['id'];

        $bands = [
            ['code' => 'SLEEP', 'label' => 'Sommeil', 'hours' => '23–07', 'slots_typical' => 80, 'sort' => 0],
            ['code' => 'SPORT', 'label' => 'Sport', 'hours' => '07–08', 'slots_typical' => 10, 'sort' => 1],
            ['code' => 'SOCIETE', 'label' => 'Studio', 'hours' => '08–12', 'slots_typical' => 40, 'sort' => 2],
            ['code' => 'RESURGENCES', 'label' => 'Resurgences', 'hours' => '12–18', 'slots_typical' => 60, 'sort' => 3],
            ['code' => 'TRANSITION', 'label' => 'Transition', 'hours' => '18–19', 'slots_typical' => 10, 'sort' => 4],
            ['code' => 'CULTURE', 'label' => 'Culture', 'hours' => '19–20', 'slots_typical' => 10, 'sort' => 5],
            ['code' => 'PERSO', 'label' => 'Perso', 'hours' => '20–23', 'slots_typical' => 30, 'sort' => 6],
        ];
        $this->db->table('bands')->ignore(true)->insertBatch($bands);

        $themes = [
            ['code' => 'Discord_bonjour', 'label' => 'Discord hello 12:42', 'band_default' => 'RESURGENCES', 'weekday' => null, 'is_system' => 1],
            ['code' => 'Discord_aurevoir', 'label' => 'Discord bye 18:00', 'band_default' => 'TRANSITION', 'weekday' => null, 'is_system' => 1],
            ['code' => 'Plan', 'label' => 'Plan', 'band_default' => 'SOCIETE', 'weekday' => null, 'is_system' => 1],
            ['code' => 'Factu', 'label' => 'Facturation', 'band_default' => 'SOCIETE', 'weekday' => null, 'is_system' => 1],
            ['code' => 'Pi', 'label' => 'Pi edge', 'band_default' => 'RESURGENCES', 'weekday' => null, 'is_system' => 1],
            ['code' => 'Moon', 'label' => 'Moon', 'band_default' => 'PERSO', 'weekday' => null, 'is_system' => 1],
            ['code' => 'Admin_Societe', 'label' => 'Admin Société', 'band_default' => 'SOCIETE', 'weekday' => null, 'is_system' => 1],
            ['code' => 'Sleep', 'label' => 'Sleep', 'band_default' => 'SLEEP', 'weekday' => null, 'is_system' => 1],
            ['code' => 'Culture', 'label' => 'Culture', 'band_default' => 'CULTURE', 'weekday' => null, 'is_system' => 1],
        ];
        $this->db->table('themes')->ignore(true)->insertBatch($themes);

        foreach ([$demoId, $adminId] as $uid) {
            $exists = $this->db->table('treeyears')->where('user_id', $uid)->countAllResults();
            if ($exists === 0) {
                $this->db->table('treeyears')->insert([
                    'user_id' => $uid,
                    'year' => 2027,
                    'tz' => 'Europe/Paris',
                    'active' => 1,
                    'created_at' => $now,
                ]);
            }
            $pref = $this->db->table('minotor_prefs')->where('user_id', $uid)->countAllResults();
            if ($pref === 0) {
                $this->db->table('minotor_prefs')->insert([
                    'user_id' => $uid,
                    'tone' => 'safe_kind',
                    'weekly_sun_20h' => 1,
                ]);
            }
        }

        $ty = $this->db->table('treeyears')->where('user_id', $demoId)->get()->getRowArray();
        $tyId = (int) $ty['id'];

        // Seed one day of slots for demo (288) — template by band hours
        $slotCount = $this->db->table('slot_blocks')->where('user_id', $demoId)->where('slot_date', $today)->countAllResults();
        if ($slotCount === 0) {
            $schedule = $this->daySchedule();
            $rows = [];
            foreach ($schedule as $hour => $band) {
                for ($b = 0; $b < 12; $b++) {
                    // URL-safe id (avoid '+' timezone in path segments)
                    $id = sprintf('%s_h%02d_b%d', $today, $hour, $b);
                    $status = 'todo';
                    $apply = null;
                    $claimed = 0;
                    // mark some progress for UI realism
                    if ($hour < 12) {
                        $status = 'done';
                        $claimed = 1;
                    } elseif ($hour === 14 && $b === 7) {
                        $status = 'doing';
                        $apply = 'armed';
                    }
                    $rows[] = [
                        'id' => $id,
                        'user_id' => $demoId,
                        'treeyear_id' => $tyId,
                        'task_id' => null,
                        'slot_date' => $today,
                        'hour' => $hour,
                        'block_index' => $b,
                        'band' => $band,
                        'theme_code' => null,
                        'status' => $status,
                        'reward_m4t3r' => 1,
                        'token' => 'M4T3R',
                        'faucet' => 'R4V3chain',
                        'm4t3r_claimed' => $claimed,
                        'apply_state' => $apply,
                        'updated_at' => $now,
                    ];
                }
            }
            // insert in chunks
            foreach (array_chunk($rows, 50) as $chunk) {
                $this->db->table('slot_blocks')->insertBatch($chunk);
            }
        }

        // demo tasks
        if ($this->db->table('tasks')->where('user_id', $demoId)->countAllResults() === 0) {
            $this->db->table('tasks')->insertBatch([
                [
                    'user_id' => $demoId,
                    'title' => 'Spec Bootstrap Desktop',
                    'description' => 'TXT_DESCRIPTION · FK_USER · tags: #ui #merise',
                    'status' => 'A_FAIRE',
                    'priority' => 'HAUTE',
                    'due_date' => date('Y-m-d', strtotime('-1 day')),
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'user_id' => $demoId,
                    'title' => 'Claim faucet mock',
                    'description' => 'SLOT_BLOCK.FK_TASK · FAUCET_CLAIM ready',
                    'status' => 'EN_COURS',
                    'priority' => 'MOYENNE',
                    'due_date' => $today,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'user_id' => $demoId,
                    'title' => 'CDC 18 sections',
                    'description' => 'DAT_UPDATED · reste listée',
                    'status' => 'TERMINE',
                    'priority' => 'MOYENNE',
                    'due_date' => null,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
            ]);
        }

        // leaderboard cache
        $this->db->table('leaderboard_cache')->ignore(true)->insertBatch([
            ['scope' => 'all_time', 'user_id' => $demoId, 'score' => 1284, 'updated_at' => $now],
            ['scope' => 'day_24h', 'user_id' => $demoId, 'score' => 86, 'updated_at' => $now],
            ['scope' => 'streak', 'user_id' => $demoId, 'score' => 7, 'updated_at' => $now],
            ['scope' => 'all_time', 'user_id' => $adminId, 'score' => 105120, 'updated_at' => $now],
            ['scope' => 'day_24h', 'user_id' => $adminId, 'score' => 288, 'updated_at' => $now],
            ['scope' => 'streak', 'user_id' => $adminId, 'score' => 30, 'updated_at' => $now],
        ]);

        $seeds = [
            'Rutkarf', 'demo_player', 'Nova', 'Kairo', 'Lumen', 'Vesper', 'Orion', 'Sable',
            'Pixel', 'Glyph', 'Echo', 'Drift', 'Haze', 'Pulse', 'Quill', 'Raven',
            'Solace', 'Tide', 'Umbra', 'Volt', 'Wisp', 'Xenon', 'Yarn', 'Zephyr', 'Ash', 'Bloom',
        ];
        $seedRows = [];
        foreach ($seeds as $i => $p) {
            $seedRows[] = [
                'pseudo' => $p,
                'is_admin_default' => $p === 'Rutkarf' ? 1 : 0,
                'provisioned' => in_array($p, ['Rutkarf', 'demo_player'], true) ? 1 : 0,
            ];
        }
        $this->db->table('player_seeds')->ignore(true)->insertBatch($seedRows);

        $assets = [
            ['code' => '01_marche_escalier', 'label' => 'Marche escalier', 'gltf_path' => 'assets/gltf/01_marche_escalier.gltf', 'usable' => 1],
            ['code' => '02_pierre', 'label' => 'Pierre', 'gltf_path' => 'assets/gltf/02_pierre.gltf', 'usable' => 1],
            ['code' => '03_etoile', 'label' => 'Étoile', 'gltf_path' => 'assets/gltf/03_etoile.gltf', 'usable' => 1],
            ['code' => '04_porte', 'label' => 'Porte', 'gltf_path' => 'assets/gltf/04_porte.gltf', 'usable' => 1],
            ['code' => '05_capsule', 'label' => 'Capsule', 'gltf_path' => 'assets/gltf/05_capsule.gltf', 'usable' => 1],
            ['code' => '06_colonne', 'label' => 'Colonne', 'gltf_path' => 'assets/gltf/06_colonne.gltf', 'usable' => 1],
            ['code' => '07_arbre', 'label' => 'Arbre', 'gltf_path' => 'assets/gltf/07_arbre.gltf', 'usable' => 1],
            ['code' => '08_nid', 'label' => 'Nid', 'gltf_path' => 'assets/gltf/08_nid.gltf', 'usable' => 1],
            ['code' => '09_bouclier', 'label' => 'Bouclier', 'gltf_path' => 'assets/gltf/09_bouclier.gltf', 'usable' => 1],
            ['code' => '10_cendre', 'label' => 'Cendre', 'gltf_path' => 'assets/gltf/10_cendre.gltf', 'usable' => 1],
        ];
        $this->db->table('assets_3d')->ignore(true)->insertBatch($assets);

        if ($this->db->table('guild_members')->where('user_id', $demoId)->countAllResults() === 0) {
            $this->db->table('guild_members')->insert([
                'user_id' => $demoId,
                'guild_name' => 'HolloR4V3nation',
                'joined_at' => $now,
            ]);
        }

        if ($this->db->table('skuads')->countAllResults() === 0) {
            $this->db->table('skuads')->insert([
                'name' => 'R4V3 Core',
                'motto' => '5mn forever',
                'owner_id' => $demoId,
                'max_members' => null,
                'created_at' => $now,
            ]);
            $skuadId = (int) $this->db->insertID();
            $this->db->table('skuad_members')->insert([
                'skuad_id' => $skuadId,
                'user_id' => $demoId,
                'role' => 'OWNER',
                'joined_at' => $now,
            ]);
        }

        if ($this->db->table('leagues')->countAllResults() === 0) {
            $this->db->table('leagues')->insert(['name' => 'Resurgence Open', 'created_at' => $now]);
            $leagueId = (int) $this->db->insertID();
            $this->db->table('league_members')->insert([
                'league_id' => $leagueId,
                'user_id' => $demoId,
                'joined_at' => $now,
            ]);
        }
    }

    /** @return array<int,string> hour => band */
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
