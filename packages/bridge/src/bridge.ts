import { createEnvelope, parseEnvelope, type Envelope } from "./envelope";
import { isTrustedMessage, type TrustedMessageOptions } from "./guard";

export interface BridgeOptions {
  /** 发送消息时的 targetOrigin（精确 origin，不支持 `*`）。 */
  targetOrigin: string;
  /** 允许接收的来源 origin 列表（精确匹配）。 */
  allowedOrigins: readonly string[];
  /** 发送目标窗口：主站为 iframe.contentWindow，游戏为 window.parent。 */
  getTarget: () => Window | null;
  /** 本端 window，默认全局 window。 */
  getSelf?: () => Window;
  /** 接收时校验 event.source；不传则不校验。 */
  getExpectedSource?: () => Window | null;
  /** 请求默认超时（毫秒），默认 5000。 */
  timeoutMs?: number;
  /** 消息处理异常回调。 */
  onError?: (error: Error, envelope?: Envelope) => void;
  /** 每收到一条通过校验的消息时触发（用于诊断/埋点）。 */
  onMessage?: (envelope: Envelope) => void;
}

interface PendingRequest {
  resolve: (envelope: Envelope) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
  allowedResponses: ReadonlySet<string> | null;
}

type Handler = (payload: unknown, envelope: Envelope) => void;

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

/**
 * 主站与游戏之间的类型化消息通道。
 * - `Out`：本端可发送的消息类型与负载
 * - `In`：本端可接收的消息类型与负载
 */
export class Bridge<Out, In> {
  private readonly options: BridgeOptions;
  private readonly handlers = new Map<string, Set<Handler>>();
  private readonly pending = new Map<string, PendingRequest>();
  private listener: ((event: MessageEvent) => void) | null = null;

  constructor(options: BridgeOptions) {
    this.options = options;
  }

  /** 开始监听消息。重复调用无副作用。 */
  start(): void {
    if (this.listener !== null) {
      return;
    }

    this.listener = (event) => this.handle(event);
    this.getSelf().addEventListener("message", this.listener);
  }

  /** 停止监听并拒绝所有未完成的请求。 */
  stop(): void {
    if (this.listener !== null) {
      this.getSelf().removeEventListener("message", this.listener);
      this.listener = null;
    }

    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(new Error("bridge stopped"));
    }
    this.pending.clear();
  }

  /** 注册消息处理函数，返回取消注册的函数。 */
  on<T extends keyof In & string>(
    type: T,
    handler: (payload: In[T], envelope: Envelope) => void,
  ): () => void {
    const wrapped: Handler = (payload, envelope) => {
      handler(payload as In[T], envelope);
    };

    let set = this.handlers.get(type);
    if (set === undefined) {
      set = new Set<Handler>();
      this.handlers.set(type, set);
    }
    set.add(wrapped);

    return () => {
      set.delete(wrapped);
    };
  }

  /** 发送一条消息（不等响应）。 */
  send<T extends keyof Out & string>(type: T, payload: Out[T]): Envelope {
    const envelope = createEnvelope(type, payload);
    this.post(envelope);
    return envelope;
  }

  /**
   * 发送请求并等待响应。
   * `responseTypes` 用于限定可接受的响应类型，其余消息会被忽略。
   */
  request<T extends keyof Out & string>(
    type: T,
    payload: Out[T],
    options: {
      responseTypes?: readonly (keyof In & string)[];
      timeoutMs?: number;
    } = {},
  ): Promise<Envelope> {
    const envelope = createEnvelope(type, payload);
    const timeoutMs = options.timeoutMs ?? this.options.timeoutMs ?? 5000;

    return new Promise<Envelope>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(envelope.id);
        reject(new Error(`bridge request timed out: ${type}`));
      }, timeoutMs);

      this.pending.set(envelope.id, {
        resolve,
        reject,
        timer,
        allowedResponses: options.responseTypes
          ? new Set<string>(options.responseTypes)
          : null,
      });

      try {
        this.post(envelope);
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(envelope.id);
        reject(toError(error));
      }
    });
  }

  /** 响应一个请求（自动带上 replyTo）。 */
  respond(request: Envelope, type: string, payload: unknown): Envelope {
    const envelope = createEnvelope(type, payload, { replyTo: request.id });
    this.post(envelope);
    return envelope;
  }

  private getSelf(): Window {
    return this.options.getSelf?.() ?? window;
  }

  private post(envelope: Envelope): void {
    const target = this.options.getTarget();
    if (target === null) {
      throw new Error("bridge target is not available");
    }
    target.postMessage(envelope, this.options.targetOrigin);
  }

  private handle(event: MessageEvent): void {
    const trustOptions: TrustedMessageOptions = {
      allowedOrigins: this.options.allowedOrigins,
    };
    if (this.options.getExpectedSource !== undefined) {
      trustOptions.expectedSource = this.options.getExpectedSource();
    }

    if (!isTrustedMessage(event, trustOptions)) {
      return;
    }

    const result = parseEnvelope(event.data);
    if (!result.ok) {
      this.options.onError?.(new Error(result.error));
      return;
    }

    const envelope = result.envelope;
    this.options.onMessage?.(envelope);

    if (envelope.replyTo !== undefined) {
      const pending = this.pending.get(envelope.replyTo);
      if (pending !== undefined) {
        if (
          pending.allowedResponses !== null &&
          !pending.allowedResponses.has(envelope.type)
        ) {
          return;
        }
        clearTimeout(pending.timer);
        this.pending.delete(envelope.replyTo);
        pending.resolve(envelope);
        return;
      }
    }

    const handlers = this.handlers.get(envelope.type);
    if (handlers === undefined) {
      return;
    }

    for (const handler of handlers) {
      try {
        handler(envelope.payload, envelope);
      } catch (error) {
        this.options.onError?.(toError(error), envelope);
      }
    }
  }
}

export function createBridge<Out, In>(options: BridgeOptions): Bridge<Out, In> {
  return new Bridge<Out, In>(options);
}
