import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export type UserType = "guest" | "registered";

export interface PublicUser {
  id: string;
  username: string | null;
  type: UserType;
  createdAt: number;
}

export interface AuthSession {
  token: string;
  user: PublicUser;
}

export type AuthReason =
  | "INVALID_USERNAME"
  | "WEAK_PASSWORD"
  | "USERNAME_TAKEN"
  | "INVALID_CREDENTIALS"
  | "ALREADY_REGISTERED"
  | "UNAUTHENTICATED";

export type AuthResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: AuthReason };

export interface AuthServiceOptions {
  sessionTtlMs?: number;
}

interface UserRow {
  id: string;
  username: string | null;
  password_hash: string | null;
  salt: string | null;
  type: UserType;
  created_at: number;
}

const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const DEFAULT_SESSION_TTL = 30 * 24 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString("hex");
}

function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    username: row.username,
    type: row.type,
    createdAt: row.created_at,
  };
}

/**
 * 账号与会话：游客自动创建，注册可升级游客，登录返回 Bearer 令牌。
 * 密码使用 scrypt + 随机盐；令牌只存 SHA-256 摘要。
 */
export class AuthService {
  private readonly db: DatabaseSync;
  private readonly sessionTtlMs: number;

  constructor(db: DatabaseSync, options: AuthServiceOptions = {}) {
    this.db = db;
    this.sessionTtlMs = options.sessionTtlMs ?? DEFAULT_SESSION_TTL;
  }

  createGuest(now = Date.now()): AuthSession {
    const id = randomUUID();
    this.db
      .prepare(
        "INSERT INTO users (id, username, password_hash, salt, type, created_at) VALUES (?, NULL, NULL, NULL, 'guest', ?)",
      )
      .run(id, now);

    const token = this.createSession(id, now);
    return {
      token,
      user: { id, username: null, type: "guest", createdAt: now },
    };
  }

  register(input: {
    username: string;
    password: string;
    token?: string | null;
    now?: number;
  }): AuthResult<AuthSession> {
    const username = input.username.trim().toLowerCase();
    const invalid = this.validateCredentials(username, input.password);
    if (invalid !== null) {
      return { ok: false, reason: invalid };
    }

    const now = input.now ?? Date.now();
    const existing = this.db
      .prepare("SELECT id FROM users WHERE username = ?")
      .get(username) as unknown as { id: string } | undefined;

    const upgradeToken = input.token ?? null;

    try {
      if (upgradeToken !== null) {
        const current = this.getUserRowByToken(upgradeToken, now);
        if (current === null) {
          return { ok: false, reason: "UNAUTHENTICATED" };
        }
        if (current.type === "registered") {
          return { ok: false, reason: "ALREADY_REGISTERED" };
        }
        if (existing !== undefined && existing.id !== current.id) {
          return { ok: false, reason: "USERNAME_TAKEN" };
        }

        const salt = randomBytes(16).toString("hex");
        const passwordHash = hashPassword(input.password, salt);
        this.db
          .prepare(
            "UPDATE users SET username = ?, password_hash = ?, salt = ?, type = 'registered' WHERE id = ?",
          )
          .run(username, passwordHash, salt, current.id);

        const upgraded: UserRow = {
          ...current,
          username,
          password_hash: passwordHash,
          salt,
          type: "registered",
        };
        return {
          ok: true,
          value: { token: upgradeToken, user: toPublicUser(upgraded) },
        };
      }

      if (existing !== undefined) {
        return { ok: false, reason: "USERNAME_TAKEN" };
      }

      const id = randomUUID();
      const salt = randomBytes(16).toString("hex");
      const passwordHash = hashPassword(input.password, salt);
      this.db
        .prepare(
          "INSERT INTO users (id, username, password_hash, salt, type, created_at) VALUES (?, ?, ?, ?, 'registered', ?)",
        )
        .run(id, username, passwordHash, salt, now);

      const token = this.createSession(id, now);
      return {
        ok: true,
        value: {
          token,
          user: { id, username, type: "registered", createdAt: now },
        },
      };
    } catch {
      return { ok: false, reason: "USERNAME_TAKEN" };
    }
  }

  login(input: {
    username: string;
    password: string;
    now?: number;
  }): AuthResult<AuthSession> {
    const username = input.username.trim().toLowerCase();
    const now = input.now ?? Date.now();

    const row = this.db
      .prepare("SELECT * FROM users WHERE username = ?")
      .get(username) as unknown as UserRow | undefined;

    if (row === undefined || row.password_hash === null || row.salt === null) {
      return { ok: false, reason: "INVALID_CREDENTIALS" };
    }

    const candidate = Buffer.from(hashPassword(input.password, row.salt), "hex");
    const expected = Buffer.from(row.password_hash, "hex");
    if (
      candidate.length !== expected.length ||
      !timingSafeEqual(candidate, expected)
    ) {
      return { ok: false, reason: "INVALID_CREDENTIALS" };
    }

    const token = this.createSession(row.id, now);
    return { ok: true, value: { token, user: toPublicUser(row) } };
  }

  getUserByToken(token: string, now = Date.now()): PublicUser | null {
    const row = this.getUserRowByToken(token, now);
    return row === null ? null : toPublicUser(row);
  }

  logout(token: string): void {
    this.db
      .prepare("DELETE FROM sessions WHERE token_hash = ?")
      .run(hashToken(token));
  }

  private getUserRowByToken(token: string, now: number): UserRow | null {
    const row = this.db
      .prepare(
        "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?",
      )
      .get(hashToken(token), now) as unknown as UserRow | undefined;

    return row ?? null;
  }

  private createSession(userId: string, now: number): string {
    const token = randomBytes(32).toString("base64url");
    this.db
      .prepare(
        "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
      )
      .run(hashToken(token), userId, now, now + this.sessionTtlMs);
    return token;
  }

  private validateCredentials(
    username: string,
    password: string,
  ): AuthReason | null {
    if (!USERNAME_PATTERN.test(username)) {
      return "INVALID_USERNAME";
    }
    if (
      password.length < MIN_PASSWORD_LENGTH ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      return "WEAK_PASSWORD";
    }
    return null;
  }
}
