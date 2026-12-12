<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

class CreatePackageC extends Migration
{
    public function up()
    {
        $this->forge->addField([
            'id' => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'left_skuad_id' => ['type' => 'INT', 'unsigned' => true],
            'right_skuad_id' => ['type' => 'INT', 'unsigned' => true],
            'kind' => ['type' => 'VARCHAR', 'constraint' => 16], // UNION | RIVAL
            'created_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey(['left_skuad_id', 'right_skuad_id']);
        $this->forge->createTable('skuad_unions', true);

        $this->forge->addField([
            'id' => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'code' => ['type' => 'VARCHAR', 'constraint' => 64],
            'label' => ['type' => 'VARCHAR', 'constraint' => 120],
            'path_wav' => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'path_raw' => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'trigger_event' => ['type' => 'VARCHAR', 'constraint' => 32, 'default' => 'done_claim'],
            'active' => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
            'created_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('code');
        $this->forge->createTable('audio_redeems', true);

        $db = db_connect();
        $now = date('Y-m-d H:i:s');
        $exists = $db->table('audio_redeems')->where('code', 'm4t3r_redeem_rawtekno')->countAllResults();
        if ($exists === 0) {
            $db->table('audio_redeems')->insert([
                'code' => 'm4t3r_redeem_rawtekno',
                'label' => 'M4T3R redeem rawtekno',
                'path_wav' => 'assets/audio/m4t3r_redeem_rawtekno.wav',
                'path_raw' => 'assets/audio/m4t3r_redeem_rawtekno.s16le.raw',
                'trigger_event' => 'done_claim',
                'active' => 1,
                'created_at' => $now,
            ]);
        }

        // Soft uniqueness / indexes where SQLite allows
        try {
            $db->query('CREATE UNIQUE INDEX IF NOT EXISTS users_pseudo_unique ON users(pseudo)');
        } catch (\Throwable $e) {
            // ignore if duplicates already exist in seed
        }
        try {
            $db->query('CREATE INDEX IF NOT EXISTS tasks_user_due ON tasks(user_id, due_date)');
        } catch (\Throwable $e) {
        }
        try {
            $db->query('CREATE INDEX IF NOT EXISTS slots_task ON slot_blocks(task_id)');
        } catch (\Throwable $e) {
        }
        try {
            $db->query('CREATE INDEX IF NOT EXISTS challenges_pair ON challenges(challenger_id, opponent_id)');
        } catch (\Throwable $e) {
        }
    }

    public function down()
    {
        $this->forge->dropTable('skuad_unions', true);
        $this->forge->dropTable('audio_redeems', true);
    }
}
