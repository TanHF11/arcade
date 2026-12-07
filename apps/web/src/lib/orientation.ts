export type GameOrientation = "landscape" | "portrait";

interface LockableOrientation {
  lock?: (orientation: GameOrientation) => Promise<void>;
  unlock?: () => void;
}

/** 是否触屏/移动端（用于决定是否自动全屏）。 */
export function prefersCoarsePointer(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(pointer: coarse)").matches
  );
}

/** 进入全屏并尝试锁定方向；浏览器不支持时静默降级。 */
export async function enterFullscreenWithOrientation(
  orientation: GameOrientation,
  element: Element = document.documentElement,
): Promise<void> {
  try {
    if (document.fullscreenElement === null) {
      await element.requestFullscreen();
    }
  } catch {
    // 用户拒绝或浏览器不支持全屏
  }

  try {
    const api = screen.orientation as unknown as LockableOrientation;
    await api.lock?.(orientation);
  } catch {
    // iOS Safari 等不支持方向锁定，保留旋转提示
  }
}

/** 退出全屏并解除方向锁定。 */
export async function exitFullscreenAndUnlock(): Promise<void> {
  try {
    const api = screen.orientation as unknown as LockableOrientation;
    api.unlock?.();
  } catch {
    // ignore
  }

  try {
    if (document.fullscreenElement !== null) {
      await document.exitFullscreen();
    }
  } catch {
    // ignore
  }
}
