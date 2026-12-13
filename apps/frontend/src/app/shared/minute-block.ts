import { SLOTS_PER_DAY, currentSlotIndex } from './day-map-layout';

export type BlockTone = 'past' | 'now' | 'next';

export interface BlockMinute {
  n: number;
  role: 'focus' | 'pause';
  from: string;
  to: string;
  state: 'held' | 'in progress' | 'upcoming' | 'pause';
}

export interface BlockHistory {
  step: number;
  offset: number;
  hour: number;
  block: number;
  tone: BlockTone;
  minutes: BlockMinute[];
}

/**
 * One block = one 5-minute slot (12/hour, 288/day — see day-map-layout).
 * `minutes` exposes the 5 one-minute slices inside the slot for the
 * task-board rail; every slice is focus (the 5+1 pause is retired).
 */
export function blockHistory(offset: number, step: number, now = new Date()): BlockHistory {
  const absolute = currentSlotIndex(now) + offset;
  const wrapped = ((absolute % SLOTS_PER_DAY) + SLOTS_PER_DAY) % SLOTS_PER_DAY;
  const hour = Math.floor(wrapped / 12);
  const block = wrapped % 12;
  const start = block * 5;
  const cursor = minuteOfHour(now) % 5;
  const tone: BlockTone = offset < 0 ? 'past' : offset > 0 ? 'next' : 'now';
  const minutes: BlockMinute[] = [];
  for (let i = 0; i < 5; i++) {
    let state: BlockMinute['state'];
    if (tone === 'next') state = 'upcoming';
    else if (tone === 'past') state = 'held';
    else if (i < cursor) state = 'held';
    else if (i === cursor) state = 'in progress';
    else state = 'upcoming';
    minutes.push({
      n: i + 1,
      role: 'focus',
      from: clock(hour, start + i),
      to: clock(hour, start + i + 1),
      state,
    });
  }
  return { step, offset, hour, block, tone, minutes };
}

function minuteOfHour(now: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris',
    minute: '2-digit',
  }).formatToParts(now);
  return Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
}

function clock(hour: number, minute: number): string {
  const extra = Math.floor(minute / 60);
  const m = ((minute % 60) + 60) % 60;
  const h = (((hour + extra) % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
