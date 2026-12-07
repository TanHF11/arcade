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
