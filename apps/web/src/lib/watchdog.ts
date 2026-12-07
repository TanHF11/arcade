export type FrameStatus = "loading" | "ready" | "stalled" | "error";

export interface WatchdogConfig {
  /** 从创建到收到 `game:ready` 的最长时间。 */
  loadTimeoutMs: number;
  /** 两次心跳之间的最大间隔。 */
  heartbeatTimeoutMs: number;
}

export interface WatchdogState {
  status: FrameStatus;
  startedAt: number;
  readyAt: number | null;
  lastHeartbeatAt: number | null;
  /** 面向用户的错误描述。 */
  error: string | null;
}

export function createWatchdog(now: number): WatchdogState {
  return {
    status: "loading",
    startedAt: now,
    readyAt: null,
    lastHeartbeatAt: null,
    error: null,
  };
}

/** 游戏声明就绪。error 是终态，不会被恢复。 */
export function markReady(state: WatchdogState, now: number): WatchdogState {
  if (state.status === "error") {
    return state;
  }
  return {
    ...state,
    status: "ready",
    readyAt: now,
    lastHeartbeatAt: now,
    error: null,
  };
}

/** 收到心跳：恢复为 ready（可从 stalled 中恢复）。 */
export function markHeartbeat(state: WatchdogState, now: number): WatchdogState {
  if (state.status === "error") {
    return state;
  }
  return {
    ...state,
    status: "ready",
    lastHeartbeatAt: now,
    error: null,
  };
}

export function failWatchdog(state: WatchdogState, message: string): WatchdogState {
  return { ...state, status: "error", error: message };
}

/** 按当前时间推进状态；无变化时返回原对象。 */
export function checkWatchdog(
  state: WatchdogState,
  now: number,
  config: WatchdogConfig,
): WatchdogState {
  if (state.status === "loading") {
    if (now - state.startedAt > config.loadTimeoutMs) {
      return { ...state, status: "error", error: "游戏加载超时" };
    }
    return state;
  }

  if (state.status === "ready") {
    const last = state.lastHeartbeatAt ?? state.readyAt ?? state.startedAt;
    if (now - last > config.heartbeatTimeoutMs) {
      return { ...state, status: "stalled", error: "游戏无响应" };
    }
    return state;
  }

  // stalled 只能靠心跳恢复，error 是终态。
  return state;
}
