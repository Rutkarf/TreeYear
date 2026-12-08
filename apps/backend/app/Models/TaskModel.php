<?php

namespace App\Models;

use CodeIgniter\Model;

class TaskModel extends Model
{
    protected $table = 'tasks';
    protected $primaryKey = 'id';
    protected $returnType = 'array';
    protected $useTimestamps = true;
    protected $allowedFields = [
        'user_id', 'title', 'description', 'status', 'priority', 'due_date', 'archived', 'archived_at',
    ];

    public const STATUSES = ['A_FAIRE', 'EN_COURS', 'TERMINE'];
    public const PRIORITIES = ['BASSE', 'MOYENNE', 'HAUTE'];

    public function forUser(int $userId, ?string $status = null, ?string $priority = null): array
    {
        $b = $this->where('user_id', $userId)->where('archived', 0);
        if ($status && in_array($status, self::STATUSES, true)) {
            $b->where('status', $status);
        }
        if ($priority && in_array($priority, self::PRIORITIES, true)) {
            $b->where('priority', $priority);
        }
        return $b->orderBy('due_date', 'ASC')->orderBy('id', 'DESC')->findAll();
    }
}
