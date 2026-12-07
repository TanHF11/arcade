/** 固定逻辑步长：60Hz。 */
export const FIXED_STEP_MS = 1000 / 60;

export interface AdvanceResult {
  /** 本帧应执行的逻辑步数。 */
  steps: number;
  /** 未消耗的剩余时间，留到下一帧。 */
  remainderMs: number;
}

/**
 * 固定步长累加器。
 * 将真实时间增量切成整数个固定步，避免可变 dt 破坏确定性。
 */
export function advanceClock(
  accumulatorMs: number,
  deltaMs: number,
  stepMs: number = FIXED_STEP_MS,
  maxSteps = 8,
): AdvanceResult {
  const total = accumulatorMs + Math.max(0, deltaMs);
  const capped = Math.max(1, Math.floor(maxSteps));
  const steps = Math.min(Math.floor(total / stepMs), capped);
  return { steps, remainderMs: total - steps * stepMs };
}
