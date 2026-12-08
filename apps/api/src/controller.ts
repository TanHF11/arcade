import { randomInt, randomUUID } from "node:crypto";

const ACTION_NAMES: ReadonlySet<string> = new Set([
  "confirm",
  "cancel",
  "pause",
  "up",
  "down",
  "left",
  "right",
  "jump",
  "attack",
  "special",
  "dash",
  "menu",
  "restart",
]);

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const SESSION_TTL_MS = 15 * 60 * 1000;
const MAX_ACTIONS = 20;
const MAX_QUEUE = 100;

export interface ControllerAction {
  id: number;
  a: string;
  p: "down" | "up";
}

interface ControllerSession {
  code: string;
  hostToken: string;
  controllerToken: string | null;
  actions: ControllerAction[];
  nextId: number;
  expiresAt: number;
}

export type ControllerPushResult =
  | { ok: true }
  | { ok: false; reason: "NOT_FOUND" | "FORBIDDEN" | "INVALID_ACTION" };

/** 手机手柄会话：主站创建，手机扫码加入，HTTP 轮询取输入。 */
export class ControllerService {
  private readonly sessions = new Map<string, ControllerSession>();

  create(now = Date.now()): { code: string; hostToken: string; expiresAt: number } {
    this.cleanup(now);
    let code = "";
    do {
      code = Array.from(
        { length: 6 },
        () => CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)] ?? "A",
      ).join("");
    } while (this.sessions.has(code));

    const session: ControllerSession = {
      code,
      hostToken: randomUUID(),
      controllerToken: null,
      actions: [],
      nextId: 1,
      expiresAt: now + SESSION_TTL_MS,
    };
    this.sessions.set(code, session);
    return { code, hostToken: session.hostToken, expiresAt: session.expiresAt };
  }

  join(code: string, now = Date.now()): { controllerToken: string; expiresAt: number } | null {
    const session = this.get(code, now);
    if (session === null) {
      return null;
    }
    if (session.controllerToken === null) {
      session.controllerToken = randomUUID();
    }
    return { controllerToken: session.controllerToken, expiresAt: session.expiresAt };
  }

  push(
    code: string,
    token: string,
    actions: unknown,
    now = Date.now(),
  ): ControllerPushResult {
    const session = this.get(code, now);
    if (session === null) {
      return { ok: false, reason: "NOT_FOUND" };
    }
    if (session.controllerToken === null || token !== session.controllerToken) {
      return { ok: false, reason: "FORBIDDEN" };
    }
    if (!Array.isArray(actions) || actions.length === 0 || actions.length > MAX_ACTIONS) {
      return { ok: false, reason: "INVALID_ACTION" };
    }

    const normalized: Array<Omit<ControllerAction, "id">> = [];
    for (const action of actions) {
      if (typeof action !== "object" || action === null) {
        return { ok: false, reason: "INVALID_ACTION" };
      }
      const record = action as Record<string, unknown>;
      if (
        typeof record.a !== "string" ||
        !ACTION_NAMES.has(record.a) ||
        (record.p !== "down" && record.p !== "up")
      ) {
        return { ok: false, reason: "INVALID_ACTION" };
      }
      normalized.push({ a: record.a, p: record.p });
    }

    for (const action of normalized) {
      session.actions.push({ id: session.nextId, ...action });
      session.nextId += 1;
    }
    if (session.actions.length > MAX_QUEUE) {
      session.actions.splice(0, session.actions.length - MAX_QUEUE);
    }
    return { ok: true };
  }

  pull(
    code: string,
    hostToken: string,
    after = 0,
    now = Date.now(),
  ): { actions: ControllerAction[]; expiresAt: number } | null {
    const session = this.get(code, now);
    if (session === null || session.hostToken !== hostToken) {
      return null;
    }
    return {
      actions: session.actions.filter((action) => action.id > after),
      expiresAt: session.expiresAt,
    };
  }

  close(code: string, hostToken: string): boolean {
    const session = this.sessions.get(code);
    if (session === undefined || session.hostToken !== hostToken) {
      return false;
    }
    this.sessions.delete(code);
    return true;
  }

  private get(code: string, now: number): ControllerSession | null {
    this.cleanup(now);
    const session = this.sessions.get(code);
    if (session === undefined || session.expiresAt <= now) {
      if (session !== undefined) {
        this.sessions.delete(code);
      }
      return null;
    }
    return session;
  }

  private cleanup(now: number): void {
    for (const [code, session] of this.sessions) {
      if (session.expiresAt <= now) {
        this.sessions.delete(code);
      }
    }
  }
}
