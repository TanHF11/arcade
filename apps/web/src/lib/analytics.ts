export type AnalyticsProps = Record<string, string | number | boolean>;

export interface AnalyticsEvent {
  name: string;
  props: AnalyticsProps;
  ts: number;
}

export interface AnalyticsOptions {
  sink?: (event: AnalyticsEvent) => void;
  now?: () => number;
  maxBuffer?: number;
}

export interface Analytics {
  track(name: string, props?: AnalyticsProps): void;
  readonly events: readonly AnalyticsEvent[];
}

const DEFAULT_MAX_BUFFER = 200;

/** 轻量埋点：先落内存缓冲并可选转发到 sink，后续可替换为真实上报。 */
export function createAnalytics(options: AnalyticsOptions = {}): Analytics {
  const events: AnalyticsEvent[] = [];
  const now = options.now ?? (() => Date.now());
  const maxBuffer = options.maxBuffer ?? DEFAULT_MAX_BUFFER;

  return {
    track(name, props = {}) {
      const event: AnalyticsEvent = { name, props, ts: now() };
      events.push(event);
      if (events.length > maxBuffer) {
        events.shift();
      }
      options.sink?.(event);
    },
    get events() {
      return events;
    },
  };
}

/** 应用级单例；开发环境输出到控制台，方便联调。 */
export const analytics = createAnalytics({
  sink: (event) => {
    if (import.meta.env.DEV) {
      console.debug("[analytics]", event.name, event.props);
    }
  },
});
