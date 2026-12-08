export type TaskStatus = 'A_FAIRE' | 'EN_COURS' | 'TERMINE';
export type TaskPriority = 'BASSE' | 'MOYENNE' | 'HAUTE';
export type SlotStatus = 'todo' | 'doing' | 'done' | 'skipped' | 'OFF';
export type DrawerId =
  | 'auth'
  | 'task-list'
  | 'task-form'
  | 'task-detail'
  | 'apply'
  | 'claim'
  | 'challenge'
  | 'skuad'
  | 'export'
  | 'settings'
  | 'shell'
  | 'slot'
  | null;

export interface User {
  id: number;
  pseudo: string;
  email: string;
  role: string;
  m4t3r_balance: number;
  m4t3r_earned_today: number;
  earned_day?: string;
  avatar_mode?: string;
  avatar_visibility?: string;
  avatar_style?: string;
  auth_provider?: string;
  is_demo?: boolean;
}

export interface Task {
  id: number;
  user_id: number;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface SlotBlock {
  id: string;
  user_id: number;
  slot_date: string;
  hour: number;
  block_index: number;
  band: string;
  theme_code?: string | null;
  status: SlotStatus;
  apply_state?: string | null;
  reward_m4t3r: number;
  m4t3r_claimed: number;
  faucet?: string;
  token?: string;
}

export type ApiOk<T extends object = object> = { ok: true } & T;

export interface ApiFail {
  ok: false;
  error: string;
  message: string;
}
