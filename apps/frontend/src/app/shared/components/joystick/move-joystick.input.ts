import type { JoystickVector } from './virtual-joystick.component';

/** MOVE intention from left stick (R4V3chain mapMoveJoystickVector). */
export interface MoveInput {
  x: number;
  y: number;
  magnitude: number;
  active: boolean;
}

function clampUnit(value: number): number {
  if (value > 1) return 1;
  if (value < -1) return -1;
  return value;
}

const NEUTRAL_MOVE: MoveInput = {
  x: 0,
  y: 0,
  magnitude: 0,
  active: false,
};

/** Raw stick → MOVE; dead-zone / gait stay in consumer. */
export function mapMoveJoystickVector(raw: JoystickVector): MoveInput {
  const x = clampUnit(raw.x);
  const y = clampUnit(raw.y);
  const magnitude = Math.hypot(x, y);
  if (magnitude === 0) {
    return NEUTRAL_MOVE;
  }
  return {
    x,
    y,
    magnitude,
    active: true,
  };
}
