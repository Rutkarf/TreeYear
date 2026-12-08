<?php

namespace App\Controllers\Api;

use App\Models\UserModel;

class AuthController extends BaseApiController
{
    public function csrf()
    {
        $token = csrf_hash();
        return $this->ok(['csrf_token' => $token, 'csrf_header' => csrf_header()]);
    }

    public function register()
    {
        $body = $this->jsonBody();
        $pseudo = trim((string) ($body['pseudo'] ?? ''));
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if ($pseudo === '' || strlen($pseudo) > 50) {
            return $this->fail('Pseudo invalide.', 422, 'VALIDATION');
        }
        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return $this->fail('E-mail invalide.', 422, 'VALIDATION');
        }
        if (strlen($password) < 8) {
            return $this->fail('Mot de passe ≥ 8 caractères.', 422, 'VALIDATION');
        }

        $users = new UserModel();
        if ($users->where('email', $email)->first()) {
            return $this->fail('Cette adresse e-mail appartient déjà à un compte (RG01).', 409, 'EMAIL_TAKEN');
        }

        $id = $users->insert([
            'pseudo' => $pseudo,
            'email' => $email,
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
            'auth_provider' => 'PASSWORD',
            'role' => 'PLAYER',
            'm4t3r_balance' => 0,
            'm4t3r_earned_today' => 0,
            'earned_day' => date('Y-m-d'),
            'is_demo' => 0,
            'is_active' => 1,
        ]);

        $db = db_connect();
        $db->table('treeyears')->insert([
            'user_id' => $id,
            'year' => 2027,
            'tz' => 'Europe/Paris',
            'active' => 1,
            'created_at' => date('Y-m-d H:i:s'),
        ]);
        $db->table('minotor_prefs')->insert([
            'user_id' => $id,
            'tone' => 'safe_kind',
            'weekly_sun_20h' => 1,
        ]);

        $user = $users->find($id);
        session()->set([
            'user_id' => (int) $id,
            'pseudo' => $user['pseudo'],
            'role' => $user['role'],
        ]);

        return $this->ok(['user' => $users->publicProfile($user)], 201);
    }

    public function login()
    {
        $body = $this->jsonBody();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        $ip = $this->request->getIPAddress();
        $db = db_connect();

        $users = new UserModel();
        $user = $users->where('email', $email)->first();

        $ok = $user
            && (int) $user['is_active'] === 1
            && ! empty($user['password_hash'])
            && password_verify($password, $user['password_hash']);

        $db->table('login_attempts')->insert([
            'email_tried' => $email,
            'ip' => $ip,
            'success' => $ok ? 1 : 0,
            'attempted_at' => date('Y-m-d H:i:s'),
        ]);

        // simple rate-limit: 10 fails / 15 min
        $fails = $db->table('login_attempts')
            ->where('email_tried', $email)
            ->where('success', 0)
            ->where('attempted_at >=', date('Y-m-d H:i:s', time() - 900))
            ->countAllResults();
        if ($fails >= 10 && ! $ok) {
            return $this->fail('Trop de tentatives. Réessayez plus tard.', 429, 'RATE_LIMIT');
        }

        if (! $ok) {
            return $this->fail('Identifiants incorrects.', 401, 'INVALID_CREDENTIALS');
        }

        $user = $users->resetDailyIfNeeded($user);
        session()->set([
            'user_id' => (int) $user['id'],
            'pseudo' => $user['pseudo'],
            'role' => $user['role'],
        ]);

        return $this->ok(['user' => $users->publicProfile($user)]);
    }

    public function logout()
    {
        session()->destroy();
        return $this->ok(['message' => 'Déconnecté']);
    }

    public function me()
    {
        $uid = $this->currentUserId();
        if (! $uid) {
            return $this->fail('Non connecté', 401, 'UNAUTHORIZED');
        }
        $users = new UserModel();
        $user = $users->find($uid);
        if (! $user) {
            return $this->fail('Utilisateur introuvable', 404, 'NOT_FOUND');
        }
        $user = $users->resetDailyIfNeeded($user);
        return $this->ok(['user' => $users->publicProfile($user)]);
    }
}
