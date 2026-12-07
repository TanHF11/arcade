import { PROTOCOL_VERSION } from "@arcade/shared";

/** 主站与游戏之间所有消息的统一信封。 */
export interface Envelope<T = unknown> {
  /** 协议版本。 */
  v: typeof PROTOCOL_VERSION;
  /** 消息 id，用于请求/响应配对。 */
  id: string;
  /** 消息类型，如 `game:ready` / `host:init`。 */
  type: string;
  /** 发送时间戳（毫秒）。 */
  ts: number;
  /** 响应消息指向的请求 id。 */
  replyTo?: string;
  /** 消息负载。 */
  payload: T;
}

export interface CreateEnvelopeOptions {
  id?: string;
  ts?: number;
  replyTo?: string;
}

export type EnvelopeParseResult =
  | { ok: true; envelope: Envelope }
  | { ok: false; error: string };

function newId(): string {
  return globalThis.crypto.randomUUID();
}

/** 构造一个符合协议的信封。 */
export function createEnvelope<T>(
  type: string,
  payload: T,
  options: CreateEnvelopeOptions = {},
): Envelope<T> {
  if (type.length === 0) {
    throw new Error("envelope type is required");
  }

  const envelope: Envelope<T> = {
    v: PROTOCOL_VERSION,
    id: options.id ?? newId(),
    type,
    ts: options.ts ?? Date.now(),
    payload,
  };

  if (options.replyTo !== undefined) {
    envelope.replyTo = options.replyTo;
  }

  return envelope;
}

/**
 * 校验任意输入是否为合法信封。
 * 外部输入一律视为不可信，校验失败时返回错误原因而不是抛异常。
 */
export function parseEnvelope(
  raw: unknown,
  allowedTypes?: readonly string[],
): EnvelopeParseResult {
  if (typeof raw !== "object" || raw === null) {
    return { ok: false, error: "not an object" };
  }

  const value = raw as Record<string, unknown>;

  if (value.v !== PROTOCOL_VERSION) {
    return { ok: false, error: "unsupported protocol version" };
  }
  if (typeof value.id !== "string" || value.id.length === 0) {
    return { ok: false, error: "missing id" };
  }
  if (typeof value.type !== "string" || value.type.length === 0) {
    return { ok: false, error: "missing type" };
  }
  if (typeof value.ts !== "number" || !Number.isFinite(value.ts)) {
    return { ok: false, error: "invalid ts" };
  }
  if (!("payload" in value)) {
    return { ok: false, error: "missing payload" };
  }
  if (value.replyTo !== undefined && typeof value.replyTo !== "string") {
    return { ok: false, error: "invalid replyTo" };
  }
  if (allowedTypes !== undefined && !allowedTypes.includes(value.type)) {
    return { ok: false, error: `unexpected type: ${value.type}` };
  }

  const envelope: Envelope = {
    v: PROTOCOL_VERSION,
    id: value.id,
    type: value.type,
    ts: value.ts,
    payload: value.payload,
  };

  if (typeof value.replyTo === "string") {
    envelope.replyTo = value.replyTo;
  }

  return { ok: true, envelope };
}
