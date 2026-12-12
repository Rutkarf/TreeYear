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

export function blockHistory(offset: number, step: number, now = new Date()): BlockHistory {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const hourNow = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  const minuteNow = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
  const absolute = hourNow * 10 + Math.floor(minuteNow / 6) + offset;
  const wrapped = ((absolute % 240) + 240) % 240;
  const hour = Math.floor(wrapped / 10);
  const block = wrapped % 10;
  const start = block * 6;
  const cursor = minuteNow % 6;
  const tone: BlockTone = offset < 0 ? 'past' : offset > 0 ? 'next' : 'now';
  const minutes: BlockMinute[] = [];
  for (let i = 0; i < 6; i++) {
    const role: BlockMinute['role'] = i < 5 ? 'focus' : 'pause';
    let state: BlockMinute['state'];
    if (tone === 'next') state = 'upcoming';
    else if (tone === 'past') state = role === 'pause' ? 'pause' : 'held';
    else if (i < cursor) state = role === 'pause' ? 'pause' : 'held';
    else if (i === cursor) state = 'in progress';
    else state = 'upcoming';
    minutes.push({
      n: i + 1,
      role,
      from: clock(hour, start + i),
      to: clock(hour, start + i + 1),
      state,
    });
  }
  return { step, offset, hour, block, tone, minutes };
}

function clock(hour: number, minute: number): string {
  const extra = Math.floor(minute / 60);
  const m = ((minute % 60) + 60) % 60;
  const h = (((hour + extra) % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
