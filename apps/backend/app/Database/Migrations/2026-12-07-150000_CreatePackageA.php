<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

class CreatePackageA extends Migration
{
    public function up()
    {
        // users
        $this->forge->addField([
            'id'                     => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'pseudo'                 => ['type' => 'VARCHAR', 'constraint' => 50],
            'email'                  => ['type' => 'VARCHAR', 'constraint' => 180],
            'password_hash'          => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'auth_provider'          => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'PASSWORD'],
            'oauth_sub'              => ['type' => 'VARCHAR', 'constraint' => 128, 'null' => true],
            'avatar_mode'            => ['type' => 'VARCHAR', 'constraint' => 10, 'default' => '2D'],
            'avatar_visibility'      => ['type' => 'VARCHAR', 'constraint' => 10, 'default' => 'public'],
            'avatar_style'           => ['type' => 'VARCHAR', 'constraint' => 40, 'default' => 'pixel_glass_cyberpunk'],
            'role'                   => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'PLAYER'],
            'm4t3r_balance'          => ['type' => 'INT', 'unsigned' => true, 'default' => 0],
            'm4t3r_earned_today'     => ['type' => 'SMALLINT', 'unsigned' => true, 'default' => 0],
            'earned_day'             => ['type' => 'DATE', 'null' => true],
            'wallet'                 => ['type' => 'VARCHAR', 'constraint' => 128, 'null' => true],
            'leaderboard_public'     => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
            'leaderboard_private_url'=> ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'is_demo'                => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 0],
            'is_active'              => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
            'created_at'             => ['type' => 'DATETIME', 'null' => true],
            'updated_at'             => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('email');
        $this->forge->addKey('pseudo');
        $this->forge->createTable('users', true);

        // tasks
        $this->forge->addField([
            'id'          => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'user_id'     => ['type' => 'INT', 'unsigned' => true],
            'title'       => ['type' => 'VARCHAR', 'constraint' => 120],
            'description' => ['type' => 'TEXT', 'null' => true],
            'status'      => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'A_FAIRE'],
            'priority'    => ['type' => 'VARCHAR', 'constraint' => 10, 'default' => 'MOYENNE'],
            'due_date'    => ['type' => 'DATE', 'null' => true],
            'archived'    => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 0],
            'archived_at' => ['type' => 'DATETIME', 'null' => true],
            'created_at'  => ['type' => 'DATETIME', 'null' => true],
            'updated_at'  => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addKey(['user_id', 'status']);
        $this->forge->addKey(['user_id', 'priority']);
        $this->forge->addForeignKey('user_id', 'users', 'id', 'CASCADE', 'CASCADE');
        $this->forge->createTable('tasks', true);

        // tags
        $this->forge->addField([
            'id'         => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'user_id'    => ['type' => 'INT', 'unsigned' => true],
            'name'       => ['type' => 'VARCHAR', 'constraint' => 40],
            'created_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey(['user_id', 'name']);
        $this->forge->addForeignKey('user_id', 'users', 'id', 'CASCADE', 'CASCADE');
        $this->forge->createTable('tags', true);

        // task_tags
        $this->forge->addField([
            'id'      => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'task_id' => ['type' => 'INT', 'unsigned' => true],
            'tag_id'  => ['type' => 'INT', 'unsigned' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey(['task_id', 'tag_id']);
        $this->forge->addForeignKey('task_id', 'tasks', 'id', 'CASCADE', 'CASCADE');
        $this->forge->addForeignKey('tag_id', 'tags', 'id', 'CASCADE', 'CASCADE');
        $this->forge->createTable('task_tags', true);

        // login_attempts
        $this->forge->addField([
            'id'           => ['type' => 'INT', 'unsigned' => true, 'auto_increment' => true],
            'email_tried'  => ['type' => 'VARCHAR', 'constraint' => 180],
            'ip'           => ['type' => 'VARCHAR', 'constraint' => 45, 'null' => true],
            'success'      => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 0],
            'attempted_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addKey(['email_tried', 'attempted_at']);
        $this->forge->addKey(['ip', 'attempted_at']);
        $this->forge->createTable('login_attempts', true);
    }

    public function down()
    {
        $this->forge->dropTable('login_attempts', true);
        $this->forge->dropTable('task_tags', true);
        $this->forge->dropTable('tags', true);
        $this->forge->dropTable('tasks', true);
        $this->forge->dropTable('users', true);
    }
}
