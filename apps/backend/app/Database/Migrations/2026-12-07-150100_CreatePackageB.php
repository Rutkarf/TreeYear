<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

class CreatePackageB extends Migration
{
    public function up()
    {
        // bands
        $this->forge->addField([
            'code'          => ['type' => 'VARCHAR', 'constraint' => 20],
            'label'         => ['type' => 'VARCHAR', 'constraint' => 60],
            'hours'         => ['type' => 'VARCHAR', 'constraint' => 20, 'null' => true],
            'slots_typical' => ['type' => 'SMALLINT', 'unsigned' => true, 'default' => 0],
            'sort'          => ['type' => 'TINYINT', 'unsigned' => true, 'default' => 0],
        ]);
        $this->forge->addKey('code', true);
        $this->forge->createTable('bands', true);

        // themes
        $this->forge->addField([
            'code'         => ['type' => 'VARCHAR', 'constraint' => 40],
            'label'        => ['type' => 'VARCHAR', 'constraint' => 80],
            'band_default' => ['type' => 'VARCHAR', 'constraint' => 20, 'null' => true],
            'weekday'      => ['type' => 'VARCHAR', 'constraint' => 10, 'null' => true],
            'is_system'    => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
        ]);
        $this->forge->addKey('code', true);
        $this->forge->createTable('themes', true);

        // treeyears
        $this->forge->addField([
            'id'                => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'user_id'           => ['type' => 'INT', 'unsigned' => true],
            'product'           => ['type' => 'VARCHAR', 'constraint' => 64, 'default' => 'TreeYear Resurgence'],
            'year'              => ['type' => 'SMALLINT', 'default' => 2027],
            'tz'                => ['type' => 'VARCHAR', 'constraint' => 64, 'default' => 'Europe/Paris'],
            'slot_total'        => ['type' => 'INT', 'default' => 87600],
            'slots_day'         => ['type' => 'SMALLINT', 'default' => 240],
            'blocks_per_hour'   => ['type' => 'TINYINT', 'default' => 10],
            'work_min'          => ['type' => 'TINYINT', 'default' => 5],
            'pause_min'         => ['type' => 'TINYINT', 'default' => 1],
            'sleep_start'       => ['type' => 'CHAR', 'constraint' => 5, 'default' => '23:00'],
            'sleep_end'         => ['type' => 'CHAR', 'constraint' => 5, 'default' => '07:00'],
            'ping_sleep'        => ['type' => 'TINYINT', 'default' => 1],
            'reward_night'      => ['type' => 'TINYINT', 'default' => 1],
            'all_nighter_ok'    => ['type' => 'TINYINT', 'default' => 1],
            'themes_modifiable' => ['type' => 'TINYINT', 'default' => 1],
            'perso_editable'    => ['type' => 'TINYINT', 'default' => 1],
            'visibility_fields' => ['type' => 'TEXT', 'null' => true],
            'active'            => ['type' => 'TINYINT', 'default' => 1],
            'created_at'        => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('user_id');
        $this->forge->addForeignKey('user_id', 'users', 'id', 'CASCADE', 'CASCADE');
        $this->forge->createTable('treeyears', true);

        // slot_blocks
        $this->forge->addField([
            'id'             => ['type' => 'VARCHAR', 'constraint' => 40],
            'user_id'        => ['type' => 'INT', 'unsigned' => true],
            'treeyear_id'    => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'task_id'        => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'slot_date'      => ['type' => 'DATE'],
            'hour'           => ['type' => 'TINYINT', 'unsigned' => true],
            'block_index'    => ['type' => 'TINYINT', 'unsigned' => true],
            'band'           => ['type' => 'VARCHAR', 'constraint' => 20],
            'theme_code'     => ['type' => 'VARCHAR', 'constraint' => 40, 'null' => true],
            'objective'      => ['type' => 'TEXT', 'null' => true],
            'status'         => ['type' => 'VARCHAR', 'constraint' => 15, 'default' => 'todo'],
            'work_starts_at' => ['type' => 'DATETIME', 'null' => true],
            'work_ends_at'   => ['type' => 'DATETIME', 'null' => true],
            'pause_ends_at'  => ['type' => 'DATETIME', 'null' => true],
            'work_minutes'   => ['type' => 'TINYINT', 'default' => 5],
            'pause_minutes'  => ['type' => 'TINYINT', 'default' => 1],
            'reward_m4t3r'   => ['type' => 'SMALLINT', 'default' => 1],
            'token'          => ['type' => 'VARCHAR', 'constraint' => 10, 'default' => 'M4T3R'],
            'faucet'         => ['type' => 'VARCHAR', 'constraint' => 40, 'default' => 'R4V3chain'],
            'm4t3r_claimed'  => ['type' => 'TINYINT', 'default' => 0],
            'predefined'     => ['type' => 'TINYINT', 'default' => 1],
            'weekend'        => ['type' => 'TINYINT', 'default' => 0],
            'priority'       => ['type' => 'VARCHAR', 'constraint' => 10, 'null' => true],
            'apply_state'    => ['type' => 'VARCHAR', 'constraint' => 20, 'null' => true],
            'updated_at'     => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addKey(['user_id', 'slot_date', 'band']);
        $this->forge->addKey(['user_id', 'status']);
        $this->forge->addForeignKey('user_id', 'users', 'id', 'CASCADE', 'CASCADE');
        $this->forge->createTable('slot_blocks', true);

        // faucet_claims
        $this->forge->addField([
            'id'            => ['type' => 'BIGINT', 'unsigned' => true, 'auto_increment' => true],
            'slot_id'       => ['type' => 'VARCHAR', 'constraint' => 40],
            'user_id'       => ['type' => 'INT', 'unsigned' => true],
            'amount'        => ['type' => 'SMALLINT', 'default' => 1],
            'token'         => ['type' => 'VARCHAR', 'constraint' => 10, 'default' => 'M4T3R'],
            'txid_or_mock'  => ['type' => 'VARCHAR', 'constraint' => 80, 'null' => true],
            'proof_url'     => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'wallet_or_user'=> ['type' => 'VARCHAR', 'constraint' => 128, 'null' => true],
            'skuad_tax_bp'  => ['type' => 'SMALLINT', 'default' => 500],
            'claimed_at'    => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('slot_id');
        $this->forge->addForeignKey('user_id', 'users', 'id', 'CASCADE', 'CASCADE');
        $this->forge->createTable('faucet_claims', true);

        // challenges
        $this->forge->addField([
            'id'            => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'challenger_id' => ['type' => 'INT', 'unsigned' => true],
            'opponent_id'   => ['type' => 'INT', 'unsigned' => true],
            'wager_m4t3r'   => ['type' => 'SMALLINT', 'unsigned' => true],
            'metric'        => ['type' => 'VARCHAR', 'constraint' => 40, 'default' => 'slots_done'],
            'duration_h'    => ['type' => 'SMALLINT', 'default' => 24],
            'status'        => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'OPEN'],
            'winner_id'     => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'skuad_a_id'    => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'skuad_b_id'    => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'created_at'    => ['type' => 'DATETIME', 'null' => true],
            'ends_at'       => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addKey('status');
        $this->forge->createTable('challenges', true);

        // skuads
        $this->forge->addField([
            'id'          => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'name'        => ['type' => 'VARCHAR', 'constraint' => 80],
            'motto'       => ['type' => 'VARCHAR', 'constraint' => 160, 'null' => true],
            'owner_id'    => ['type' => 'INT', 'unsigned' => true],
            'max_members' => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'league_id'   => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'created_at'  => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->createTable('skuads', true);

        $this->forge->addField([
            'id'        => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'skuad_id'  => ['type' => 'INT', 'unsigned' => true],
            'user_id'   => ['type' => 'INT', 'unsigned' => true],
            'role'      => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'MEMBER'],
            'joined_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey(['skuad_id', 'user_id']);
        $this->forge->createTable('skuad_members', true);

        $this->forge->addField([
            'id'           => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'skuad_id'     => ['type' => 'INT', 'unsigned' => true],
            'claim_id'     => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'user_id'      => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'delta_m4t3r'  => ['type' => 'INT', 'default' => 0],
            'reason'       => ['type' => 'VARCHAR', 'constraint' => 40, 'default' => 'TAX_5PCT'],
            'created_at'   => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->createTable('skuad_treasury_ledger', true);

        // leagues
        $this->forge->addField([
            'id'         => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'name'       => ['type' => 'VARCHAR', 'constraint' => 80],
            'created_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->createTable('leagues', true);

        $this->forge->addField([
            'id'        => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'league_id' => ['type' => 'INT', 'unsigned' => true],
            'user_id'   => ['type' => 'INT', 'unsigned' => true],
            'joined_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey(['league_id', 'user_id']);
        $this->forge->createTable('league_members', true);

        // guild
        $this->forge->addField([
            'id'         => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'user_id'    => ['type' => 'INT', 'unsigned' => true],
            'guild_name' => ['type' => 'VARCHAR', 'constraint' => 60, 'default' => 'HolloR4V3nation'],
            'joined_at'  => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('user_id');
        $this->forge->createTable('guild_members', true);

        // leaderboard_cache
        $this->forge->addField([
            'id'         => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'scope'      => ['type' => 'VARCHAR', 'constraint' => 20],
            'user_id'    => ['type' => 'INT', 'unsigned' => true],
            'score'      => ['type' => 'INT', 'default' => 0],
            'updated_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey(['scope', 'user_id']);
        $this->forge->createTable('leaderboard_cache', true);

        // player_seeds
        $this->forge->addField([
            'id'               => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'pseudo'           => ['type' => 'VARCHAR', 'constraint' => 50],
            'is_admin_default' => ['type' => 'TINYINT', 'default' => 0],
            'provisioned'      => ['type' => 'TINYINT', 'default' => 0],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('pseudo');
        $this->forge->createTable('player_seeds', true);

        // minotor_prefs
        $this->forge->addField([
            'id'             => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'user_id'        => ['type' => 'INT', 'unsigned' => true],
            'tone'           => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'safe_kind'],
            'weekly_sun_20h' => ['type' => 'TINYINT', 'default' => 1],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('user_id');
        $this->forge->createTable('minotor_prefs', true);

        // weekly_exports
        $this->forge->addField([
            'id'         => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'user_id'    => ['type' => 'INT', 'unsigned' => true],
            'week_start' => ['type' => 'DATE'],
            'format'     => ['type' => 'VARCHAR', 'constraint' => 10],
            'path'       => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'created_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey(['user_id', 'week_start', 'format']);
        $this->forge->createTable('weekly_exports', true);

        // assets_3d
        $this->forge->addField([
            'code'      => ['type' => 'VARCHAR', 'constraint' => 40],
            'label'     => ['type' => 'VARCHAR', 'constraint' => 80],
            'gltf_path' => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'usable'    => ['type' => 'TINYINT', 'default' => 1],
        ]);
        $this->forge->addKey('code', true);
        $this->forge->createTable('assets_3d', true);

        // discord_punches
        $this->forge->addField([
            'id'         => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'user_id'    => ['type' => 'INT', 'unsigned' => true],
            'kind'       => ['type' => 'VARCHAR', 'constraint' => 20],
            'slot_id'    => ['type' => 'VARCHAR', 'constraint' => 40, 'null' => true],
            'punched_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->createTable('discord_punches', true);

        // name_mirrors
        $this->forge->addField([
            'id'         => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'user_id'    => ['type' => 'INT', 'unsigned' => true, 'null' => true],
            'alias'      => ['type' => 'VARCHAR', 'constraint' => 120],
            'target_url' => ['type' => 'VARCHAR', 'constraint' => 255],
            'kind'       => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'tunnel'],
            'active'     => ['type' => 'TINYINT', 'default' => 1],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->createTable('name_mirrors', true);
    }

    public function down()
    {
        foreach ([
            'name_mirrors', 'discord_punches', 'assets_3d', 'weekly_exports', 'minotor_prefs',
            'player_seeds', 'leaderboard_cache', 'guild_members', 'league_members', 'leagues',
            'skuad_treasury_ledger', 'skuad_members', 'skuads', 'challenges', 'faucet_claims',
            'slot_blocks', 'treeyears', 'themes', 'bands',
        ] as $table) {
            $this->forge->dropTable($table, true);
        }
    }
}
