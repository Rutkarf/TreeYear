<?php

namespace App\Controllers\Api;

class OrgController extends BaseApiController
{
    public function createSkuad()
    {
        $uid = $this->currentUserId();
        $body = $this->jsonBody();
        $name = trim((string) ($body['name'] ?? ''));
        if ($name === '') {
            return $this->fail('Nom Skuad requis', 422, 'VALIDATION');
        }
        $db = db_connect();
        $now = date('Y-m-d H:i:s');
        $db->table('skuads')->insert([
            'name' => mb_substr($name, 0, 80),
            'motto' => $body['motto'] ?? null,
            'owner_id' => $uid,
            'max_members' => $body['max_members'] ?? null,
            'created_at' => $now,
        ]);
        $id = (int) $db->insertID();
        $db->table('skuad_members')->insert([
            'skuad_id' => $id,
            'user_id' => $uid,
            'role' => 'OWNER',
            'joined_at' => $now,
        ]);
        return $this->ok(['skuad' => $db->table('skuads')->where('id', $id)->get()->getRowArray()], 201);
    }

    public function joinSkuad($id = null)
    {
        $uid = $this->currentUserId();
        $db = db_connect();
        $skuad = $db->table('skuads')->where('id', $id)->get()->getRowArray();
        if (! $skuad) {
            return $this->fail('Skuad introuvable', 404, 'NOT_FOUND');
        }
        $exists = $db->table('skuad_members')->where(['skuad_id' => $id, 'user_id' => $uid])->countAllResults();
        if ($exists === 0) {
            $db->table('skuad_members')->insert([
                'skuad_id' => (int) $id,
                'user_id' => $uid,
                'role' => 'MEMBER',
                'joined_at' => date('Y-m-d H:i:s'),
            ]);
        }
        return $this->ok(['joined' => true, 'skuad_id' => (int) $id]);
    }

    public function treasury($id = null)
    {
        $db = db_connect();
        $rows = $db->table('skuad_treasury_ledger')->where('skuad_id', $id)->orderBy('id', 'DESC')->get()->getResultArray();
        $sum = 0;
        foreach ($rows as $r) {
            $sum += (int) $r['delta_m4t3r'];
        }
        return $this->ok(['skuad_id' => (int) $id, 'balance' => $sum, 'ledger' => $rows]);
    }

    public function mySkuads()
    {
        $uid = $this->currentUserId();
        $db = db_connect();
        $rows = $db->table('skuad_members sm')
            ->select('s.*, sm.role as member_role')
            ->join('skuads s', 's.id = sm.skuad_id')
            ->where('sm.user_id', $uid)
            ->get()->getResultArray();
        return $this->ok(['skuads' => $rows]);
    }

    public function joinGuild()
    {
        $uid = $this->currentUserId();
        $db = db_connect();
        $exists = $db->table('guild_members')->where('user_id', $uid)->countAllResults();
        if ($exists === 0) {
            $db->table('guild_members')->insert([
                'user_id' => $uid,
                'guild_name' => 'HolloR4V3nation',
                'joined_at' => date('Y-m-d H:i:s'),
            ]);
        }
        $row = $db->table('guild_members')->where('user_id', $uid)->get()->getRowArray();
        return $this->ok(['guild' => $row]);
    }

    public function leagues()
    {
        $rows = db_connect()->table('leagues')->get()->getResultArray();
        return $this->ok(['leagues' => $rows]);
    }

    public function joinLeague($id = null)
    {
        $uid = $this->currentUserId();
        $db = db_connect();
        $league = $db->table('leagues')->where('id', $id)->get()->getRowArray();
        if (! $league) {
            return $this->fail('Ligue introuvable', 404, 'NOT_FOUND');
        }
        $exists = $db->table('league_members')->where(['league_id' => $id, 'user_id' => $uid])->countAllResults();
        if ($exists === 0) {
            $db->table('league_members')->insert([
                'league_id' => (int) $id,
                'user_id' => $uid,
                'joined_at' => date('Y-m-d H:i:s'),
            ]);
        }
        return $this->ok(['joined' => true, 'league_id' => (int) $id]);
    }

    public function assets()
    {
        $rows = db_connect()->table('assets_3d')->where('usable', 1)->get()->getResultArray();
        return $this->ok(['assets' => $rows]);
    }

    public function exportWeekly($format = 'json')
    {
        $uid = $this->currentUserId();
        $format = strtoupper($format);
        if (! in_array($format, ['CSV', 'JSON', 'DOCX', 'PPTX'], true)) {
            return $this->fail('Format invalide', 422, 'VALIDATION');
        }
        $weekStart = date('Y-m-d', strtotime('monday this week'));
        $db = db_connect();
        $tasks = $db->table('tasks')->where('user_id', $uid)->where('archived', 0)->get()->getResultArray();
        $slotsDone = $db->table('slot_blocks')
            ->where('user_id', $uid)
            ->where('status', 'done')
            ->where('slot_date >=', $weekStart)
            ->countAllResults();

        $payload = [
            'week_start' => $weekStart,
            'format' => $format,
            'tasks' => $tasks,
            'slots_done' => $slotsDone,
            'exported_at' => date('c'),
        ];

        $db->table('weekly_exports')->ignore(true)->insert([
            'user_id' => $uid,
            'week_start' => $weekStart,
            'format' => $format,
            'path' => null,
            'created_at' => date('Y-m-d H:i:s'),
        ]);

        if ($format === 'CSV') {
            $lines = ["id,title,status,priority,due_date"];
            foreach ($tasks as $t) {
                $lines[] = sprintf(
                    '%d,"%s",%s,%s,%s',
                    $t['id'],
                    str_replace('"', '""', $t['title']),
                    $t['status'],
                    $t['priority'],
                    $t['due_date'] ?? ''
                );
            }
            return $this->response
                ->setHeader('Content-Type', 'text/csv')
                ->setHeader('Content-Disposition', 'attachment; filename="weekly.csv"')
                ->setBody(implode("\n", $lines));
        }

        // DOCX/PPTX stub as JSON metadata for MVP — full binary later
        return $this->ok(['export' => $payload]);
    }

    public function minotorPrefs()
    {
        $uid = $this->currentUserId();
        if ($this->request->getMethod() === 'put' || $this->request->getMethod() === 'PATCH') {
            $body = $this->jsonBody();
            $db = db_connect();
            $data = [];
            if (isset($body['tone'])) {
                $data['tone'] = $body['tone'];
            }
            if (isset($body['weekly_sun_20h'])) {
                $data['weekly_sun_20h'] = (int) $body['weekly_sun_20h'];
            }
            if ($data) {
                $db->table('minotor_prefs')->where('user_id', $uid)->update($data);
            }
        }
        $prefs = db_connect()->table('minotor_prefs')->where('user_id', $uid)->get()->getRowArray();
        return $this->ok(['minotor' => $prefs]);
    }

    public function discordPunch()
    {
        $uid = $this->currentUserId();
        $body = $this->jsonBody();
        $kind = (string) ($body['kind'] ?? '');
        if (! in_array($kind, ['IN', 'OUT', 'HELLO_1242', 'BYE_1800'], true)) {
            return $this->fail('kind invalide', 422, 'VALIDATION');
        }
        $db = db_connect();
        $db->table('discord_punches')->insert([
            'user_id' => $uid,
            'kind' => $kind,
            'slot_id' => $body['slot_id'] ?? null,
            'punched_at' => date('Y-m-d H:i:s'),
        ]);
        return $this->ok(['punched' => true, 'kind' => $kind], 201);
    }
}
