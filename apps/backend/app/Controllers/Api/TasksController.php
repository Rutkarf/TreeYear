<?php

namespace App\Controllers\Api;

use App\Models\TaskModel;

class TasksController extends BaseApiController
{
    public function index()
    {
        $uid = $this->currentUserId();
        $model = new TaskModel();
        $status = $this->request->getGet('status');
        $priority = $this->request->getGet('priority');
        $tasks = $model->forUser($uid, $status ?: null, $priority ?: null);
        return $this->ok(['tasks' => $tasks]);
    }

    public function show($id = null)
    {
        $uid = $this->currentUserId();
        $model = new TaskModel();
        $task = $model->find($id);
        if (! $task || (int) $task['user_id'] !== $uid) {
            return $this->fail('Tâche introuvable ou non autorisée (RG05).', 404, 'NOT_FOUND');
        }
        return $this->ok(['task' => $task]);
    }

    public function create()
    {
        $uid = $this->currentUserId();
        $body = $this->jsonBody();
        $title = trim((string) ($body['title'] ?? ''));
        $status = (string) ($body['status'] ?? 'A_FAIRE');
        $priority = (string) ($body['priority'] ?? 'MOYENNE');
        $description = $body['description'] ?? null;
        $due = $body['due_date'] ?? null;

        if ($title === '') {
            return $this->fail('Titre obligatoire (RG07).', 422, 'VALIDATION');
        }
        if (! in_array($status, TaskModel::STATUSES, true)) {
            return $this->fail('Statut invalide (RG10).', 422, 'VALIDATION');
        }
        if (! in_array($priority, TaskModel::PRIORITIES, true)) {
            return $this->fail('Priorité invalide (RG11).', 422, 'VALIDATION');
        }
        if ($due === '') {
            $due = null;
        }

        $model = new TaskModel();
        $id = $model->insert([
            'user_id' => $uid,
            'title' => mb_substr($title, 0, 120),
            'description' => $description,
            'status' => $status,
            'priority' => $priority,
            'due_date' => $due,
            'archived' => 0,
        ]);

        return $this->ok(['task' => $model->find($id)], 201);
    }

    public function update($id = null)
    {
        $uid = $this->currentUserId();
        $model = new TaskModel();
        $task = $model->find($id);
        if (! $task || (int) $task['user_id'] !== $uid) {
            return $this->fail('Modification refusée (RG05).', 403, 'FORBIDDEN');
        }

        $body = $this->jsonBody();
        $data = [];
        if (array_key_exists('title', $body)) {
            $title = trim((string) $body['title']);
            if ($title === '') {
                return $this->fail('Titre obligatoire (RG07).', 422, 'VALIDATION');
            }
            $data['title'] = mb_substr($title, 0, 120);
        }
        if (array_key_exists('description', $body)) {
            $data['description'] = $body['description'];
        }
        if (array_key_exists('status', $body)) {
            if (! in_array($body['status'], TaskModel::STATUSES, true)) {
                return $this->fail('Statut invalide (RG10).', 422, 'VALIDATION');
            }
            $data['status'] = $body['status'];
        }
        if (array_key_exists('priority', $body)) {
            if (! in_array($body['priority'], TaskModel::PRIORITIES, true)) {
                return $this->fail('Priorité invalide (RG11).', 422, 'VALIDATION');
            }
            $data['priority'] = $body['priority'];
        }
        if (array_key_exists('due_date', $body)) {
            $data['due_date'] = $body['due_date'] === '' ? null : $body['due_date'];
        }

        if ($data) {
            $model->update($id, $data);
        }
        return $this->ok(['task' => $model->find($id)]);
    }

    public function delete($id = null)
    {
        $uid = $this->currentUserId();
        $model = new TaskModel();
        $task = $model->find($id);
        if (! $task || (int) $task['user_id'] !== $uid) {
            return $this->fail('Suppression refusée (RG06).', 403, 'FORBIDDEN');
        }
        $model->delete($id);
        return $this->ok(['deleted' => (int) $id]);
    }

    public function archive($id = null)
    {
        $uid = $this->currentUserId();
        $model = new TaskModel();
        $task = $model->find($id);
        if (! $task || (int) $task['user_id'] !== $uid) {
            return $this->fail('Archivage refusé (RG05).', 403, 'FORBIDDEN');
        }
        $model->update($id, [
            'archived' => 1,
            'archived_at' => date('Y-m-d H:i:s'),
        ]);

        return $this->ok(['task' => $model->find($id)]);
    }
}
