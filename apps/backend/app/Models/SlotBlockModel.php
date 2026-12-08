<?php

namespace App\Models;

use CodeIgniter\Model;

class SlotBlockModel extends Model
{
    protected $table = 'slot_blocks';
    protected $primaryKey = 'id';
    protected $returnType = 'array';
    protected $useAutoIncrement = false;
    protected $allowedFields = [
        'id', 'user_id', 'treeyear_id', 'task_id', 'slot_date', 'hour', 'block_index',
        'band', 'theme_code', 'objective', 'status', 'work_starts_at', 'work_ends_at',
        'pause_ends_at', 'work_minutes', 'pause_minutes', 'reward_m4t3r', 'token',
        'faucet', 'm4t3r_claimed', 'predefined', 'weekend', 'priority', 'apply_state', 'updated_at',
    ];

    public const STATUSES = ['todo', 'doing', 'done', 'skipped', 'OFF'];
}
