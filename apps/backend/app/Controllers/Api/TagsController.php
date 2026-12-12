<?php

namespace App\Controllers\Api;

class TagsController extends BaseApiController
{
    public function index()
    {
        $uid = $this->currentUserId();
        $tags = db_connect()->table('tags')->where('user_id', $uid)->orderBy('name', 'ASC')->get()->getResultArray();

        return $this->ok(['tags' => $tags]);
    }

    public function create()
    {
        $uid = $this->currentUserId();
        $name = trim((string) ($this->jsonBody()['name'] ?? ''));
        if ($name === '' || mb_strlen($name) > 40) {
            return $this->fail('Nom de tag invalide', 422, 'VALIDATION');
        }
        $db = db_connect();
        $db->table('tags')->insert([
            'user_id' => $uid,
            'name' => $name,
            'created_at' => date('Y-m-d H:i:s'),
        ]);
        $id = (int) $db->insertID();

        return $this->ok(['tag' => $db->table('tags')->where('id', $id)->get()->getRowArray()], 201);
    }

    public function attach($taskId = null)
    {
        $uid = $this->currentUserId();
        $tagId = (int) ($this->jsonBody()['tag_id'] ?? 0);
        $db = db_connect();
        $task = $db->table('tasks')->where(['id' => $taskId, 'user_id' => $uid])->get()->getRowArray();
        $tag = $db->table('tags')->where(['id' => $tagId, 'user_id' => $uid])->get()->getRowArray();
        if (! $task || ! $tag) {
            return $this->fail('Tâche ou tag introuvable', 404, 'NOT_FOUND');
        }
        $exists = $db->table('task_tags')->where(['task_id' => $taskId, 'tag_id' => $tagId])->countAllResults();
        if ($exists === 0) {
            $db->table('task_tags')->insert(['task_id' => (int) $taskId, 'tag_id' => $tagId]);
        }

        return $this->ok(['attached' => true]);
    }

    public function detach($taskId = null, $tagId = null)
    {
        $uid = $this->currentUserId();
        $db = db_connect();
        $task = $db->table('tasks')->where(['id' => $taskId, 'user_id' => $uid])->get()->getRowArray();
        if (! $task) {
            return $this->fail('Tâche introuvable', 404, 'NOT_FOUND');
        }
        $db->table('task_tags')->where(['task_id' => $taskId, 'tag_id' => $tagId])->delete();

        return $this->ok(['detached' => true]);
    }
}
