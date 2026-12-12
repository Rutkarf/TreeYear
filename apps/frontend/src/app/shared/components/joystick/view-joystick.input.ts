import type { JoystickVector } from './virtual-joystick.component';

/** VIEW intention from right stick (R4V3chain mapViewJoystickVector). */
export interface ViewInput {
  yaw: number;
  pitch: number;
  magnitude: number;
  active: boolean;
}

export interface ViewJoystickInputConfig {
  readonly deadZone: number;
  readonly responseCurve: number;
  readonly invertY: boolean;
  readonly yawSensitivity: number;
  readonly pitchSensitivity: number;
  readonly maxMagnitude: number;
  readonly smoothingHz: number;
}

export const VIEW_JOYSTICK_INPUT_CONFIG: ViewJoystickInputConfig = {
  deadZone: 0.08,
  responseCurve: 1.75,
  invertY: false,
  yawSensitivity: 1,
  pitchSensitivity: 0.85,
  maxMagnitude: 1,
  smoothingHz: 18,
};

function clampUnit(value: number): number {
  if (value > 1) return 1;
  if (value < -1) return -1;
  return value;
}

const NEUTRAL_VIEW: ViewInput = {
  yaw: 0,
  pitch: 0,
  magnitude: 0,
  active: false,
};

export function mapViewJoystickVector(
  raw: JoystickVector,
  config: ViewJoystickInputConfig = VIEW_JOYSTICK_INPUT_CONFIG,
): ViewInput {
  const x = clampUnit(raw.x);
  let y = clampUnit(raw.y);
  if (config.invertY) y = -y;

  const magnitude = Math.hypot(x, y);
  if (magnitude < config.deadZone || magnitude === 0) {
    return NEUTRAL_VIEW;
  }

  const range = Math.max(1e-6, 1 - config.deadZone);
  const rescaled = Math.min(1, (magnitude - config.deadZone) / range);
  const curved = Math.pow(rescaled, config.responseCurve);
  const capped = Math.min(curved, Math.max(0, config.maxMagnitude));
  const scale = capped / magnitude;

  return {
    yaw: clampUnit(x * scale * config.yawSensitivity),
    pitch: clampUnit(y * scale * config.pitchSensitivity),
    magnitude: capped,
    active: true,
  };
}

export class ViewJoystickSmoother {
  private yaw = 0;
  private pitch = 0;
  private lastTimeMs = 0;
  private primed = false;

  push(
    next: ViewInput,
    nowMs: number,
    config: ViewJoystickInputConfig = VIEW_JOYSTICK_INPUT_CONFIG,
  ): ViewInput {
    if (!next.active) {
      return this.reset();
    }

    if (config.smoothingHz <= 0 || !this.primed) {
      this.yaw = next.yaw;
      this.pitch = next.pitch;
      this.lastTimeMs = nowMs;
      this.primed = true;
      return { ...next, yaw: this.yaw, pitch: this.pitch };
    }

    const dt = Math.max(0, (nowMs - this.lastTimeMs) / 1000);
    this.lastTimeMs = nowMs;
    const k = 1 - Math.exp(-config.smoothingHz * dt);
    this.yaw += (next.yaw - this.yaw) * k;
    this.pitch += (next.pitch - this.pitch) * k;
    const magnitude = Math.hypot(this.yaw, this.pitch);
    return {
      yaw: clampUnit(this.yaw),
      pitch: clampUnit(this.pitch),
      magnitude,
      active: true,
    };
  }

  reset(): ViewInput {
    this.yaw = 0;
    this.pitch = 0;
    this.lastTimeMs = 0;
    this.primed = false;
    return NEUTRAL_VIEW;
  }
}
