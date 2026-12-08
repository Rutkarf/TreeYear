<?php

namespace App\Controllers\Api;

use App\Models\UserModel;

class PublicController extends BaseApiController
{
    public function leaderboard()
    {
        $scope = $this->request->getGet('scope') ?: 'all_time';
        $aliases = [
            'day' => 'day_24h',
            'week' => 'day_24h',
            'year' => 'all_time',
        ];
        if (isset($aliases[$scope])) {
            $scope = $aliases[$scope];
        }
        if (! in_array($scope, ['all_time', 'day_24h', 'streak'], true)) {
            return $this->fail('scope invalide', 422, 'VALIDATION');
        }

        $db = db_connect();
        $rows = $db->table('leaderboard_cache lc')
            ->select('lc.scope, lc.score, lc.updated_at, u.pseudo, u.role, u.avatar_style')
            ->join('users u', 'u.id = lc.user_id')
            ->where('lc.scope', $scope)
            ->where('u.leaderboard_public', 1)
            ->orderBy('lc.score', 'DESC')
            ->limit(50)
            ->get()->getResultArray();

        return $this->ok(['scope' => $scope, 'leaderboard' => $rows]);
    }

    public function player($pseudo = null)
    {
        $users = new UserModel();
        $user = $users->where('pseudo', $pseudo)->first();
        if (! $user || ! (int) $user['leaderboard_public']) {
            return $this->fail('Joueur introuvable', 404, 'NOT_FOUND');
        }
        $db = db_connect();
        $stats = [];
        foreach (['all_time', 'day_24h', 'streak'] as $scope) {
            $row = $db->table('leaderboard_cache')->where(['scope' => $scope, 'user_id' => $user['id']])->get()->getRowArray();
            $stats[$scope] = (int) ($row['score'] ?? 0);
        }
        return $this->ok([
            'player' => [
                'pseudo' => $user['pseudo'],
                'role' => $user['role'],
                'avatar_style' => $user['avatar_style'],
                'avatar_mode' => $user['avatar_mode'],
                'stats' => $stats,
            ],
        ]);
    }

    public function mirrors()
    {
        $rows = db_connect()->table('name_mirrors')->where('active', 1)->get()->getResultArray();
        return $this->ok(['mirrors' => $rows]);
    }

    public function seeds()
    {
        $rows = db_connect()->table('player_seeds')->orderBy('id', 'ASC')->get()->getResultArray();
        return $this->ok(['seeds' => $rows]);
    }
}
