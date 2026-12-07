export interface ErrorEventLike {
  message?: string;
  filename?: string;
}

export interface RejectionEventLike {
  reason?: unknown;
}

export interface ErrorTarget {
  addEventListener(type: string, listener: (event: unknown) => void): void;
  removeEventListener(type: string, listener: (event: unknown) => void): void;
}

export type ErrorTracker = (
  name: string,
  props?: Record<string, string | number | boolean>,
) => void;

/** 监听全局错误与未处理的 Promise 拒绝，转发到埋点。返回卸载函数。 */
export function installErrorTracking(
  target: ErrorTarget,
  track: ErrorTracker,
): () => void {
  const onError = (event: unknown): void => {
    const error = event as ErrorEventLike;
    track("app_error", {
      message: error.message ?? "unknown",
      source: error.filename ?? "unknown",
    });
  };

  const onRejection = (event: unknown): void => {
    const rejection = event as RejectionEventLike;
    track("app_rejection", {
      message: String(rejection.reason ?? "unknown"),
    });
  };

  target.addEventListener("error", onError);
  target.addEventListener("unhandledrejection", onRejection);

  return () => {
    target.removeEventListener("error", onError);
    target.removeEventListener("unhandledrejection", onRejection);
  };
}
