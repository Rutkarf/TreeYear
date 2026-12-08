<?php

namespace App\Models;

use CodeIgniter\Model;

class UserModel extends Model
{
    protected $table = 'users';
    protected $primaryKey = 'id';
    protected $returnType = 'array';
    protected $useTimestamps = true;
    protected $allowedFields = [
        'pseudo', 'email', 'password_hash', 'auth_provider', 'oauth_sub',
        'avatar_mode', 'avatar_visibility', 'avatar_style', 'role',
        'm4t3r_balance', 'm4t3r_earned_today', 'earned_day', 'wallet',
        'leaderboard_public', 'leaderboard_private_url', 'is_demo', 'is_active',
    ];

    public function publicProfile(array $user): array
    {
        return [
            'id' => (int) $user['id'],
            'pseudo' => $user['pseudo'],
            'email' => $user['email'],
            'role' => $user['role'],
            'm4t3r_balance' => (int) $user['m4t3r_balance'],
            'm4t3r_earned_today' => (int) $user['m4t3r_earned_today'],
            'earned_day' => $user['earned_day'],
            'avatar_mode' => $user['avatar_mode'],
            'avatar_visibility' => $user['avatar_visibility'],
            'avatar_style' => $user['avatar_style'],
            'auth_provider' => $user['auth_provider'],
            'is_demo' => (bool) $user['is_demo'],
            'leaderboard_public' => (bool) $user['leaderboard_public'],
        ];
    }

    public function resetDailyIfNeeded(array $user): array
    {
        $today = date('Y-m-d');
        if (($user['earned_day'] ?? null) !== $today) {
            $this->update($user['id'], [
                'm4t3r_earned_today' => 0,
                'earned_day' => $today,
            ]);
            $user['m4t3r_earned_today'] = 0;
            $user['earned_day'] = $today;
        }
        return $user;
    }
}
