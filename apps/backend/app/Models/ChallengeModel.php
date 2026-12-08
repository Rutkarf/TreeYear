<?php

namespace App\Models;

use CodeIgniter\Model;

class ChallengeModel extends Model
{
    protected $table = 'challenges';
    protected $primaryKey = 'id';
    protected $returnType = 'array';
    protected $allowedFields = [
        'challenger_id', 'opponent_id', 'wager_m4t3r', 'metric', 'duration_h',
        'status', 'winner_id', 'skuad_a_id', 'skuad_b_id', 'created_at', 'ends_at',
    ];
}
