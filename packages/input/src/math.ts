/** 默认手柄死区。 */
export const DEFAULT_DEADZONE = 0.25;

/** 对单轴应用死区：绝对值低于死区归零，否则线性缩放。 */
export function applyDeadzone(value: number, deadzone: number = DEFAULT_DEADZONE): number {
  const threshold = Math.min(Math.max(deadzone, 0), 1);
  if (Math.abs(value) <= threshold) {
    return 0;
  }
  const sign = value < 0 ? -1 : 1;
  const scaled = (Math.abs(value) - threshold) / (1 - threshold);
  return sign * Math.min(scaled, 1);
}

/** 归一化双轴输入，保留方向并限制长度为 1。 */
export function normalizeAxis(x: number, y: number): { x: number; y: number } {
  const length = Math.hypot(x, y);
  if (length <= 1) {
    return { x, y };
  }
  return { x: x / length, y: y / length };
}

/** 触发手柄震动；不支持时静默忽略。intensity 会被限制在 0–1。 */
export function rumble(
  gamepad: Gamepad,
  intensity: number,
  durationMs = 120,
): void {
  const actuator = gamepad.vibrationActuator;
  if (actuator === undefined || typeof actuator.playEffect !== "function") {
    return;
  }

  const strength = Math.min(Math.max(intensity, 0), 1);
  void actuator.playEffect("dual-rumble", {
    duration: durationMs,
    startDelay: 0,
    strongMagnitude: strength,
    weakMagnitude: strength * 0.6,
  });
}
