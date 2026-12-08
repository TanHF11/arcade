import { describe, expect, it } from "vitest";

import { AuthService } from "./auth.ts";
import { openDatabase } from "./db.ts";

function createService(ttl?: number): AuthService {
  return new AuthService(openDatabase(":memory:"), { sessionTtlMs: ttl });
}

describe("AuthService", () => {
  it("creates a guest session", () => {
    const auth = createService();
    const session = auth.createGuest(1000);

    expect(session.user.type).toBe("guest");
    expect(session.user.username).toBeNull();
    expect(auth.getUserByToken(session.token, 2000)?.id).toBe(session.user.id);
  });

  it("upgrades a guest on register", () => {
    const auth = createService();
    const guest = auth.createGuest(1000);

    const result = auth.register({
      username: "Player_1",
      password: "password123",
      token: guest.token,
      now: 2000,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.user.type).toBe("registered");
    expect(result.value.user.username).toBe("player_1");
    expect(auth.getUserByToken(guest.token, 3000)?.username).toBe("player_1");
  });

  it("registers without a guest token", () => {
    const auth = createService();
    const result = auth.register({
      username: "new_user",
      password: "password123",
      now: 1000,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(auth.getUserByToken(result.value.token, 2000)?.type).toBe(
        "registered",
      );
    }
  });

  it("rejects duplicate usernames", () => {
    const auth = createService();
    expect(
      auth.register({ username: "same", password: "password123", now: 1 }).ok,
    ).toBe(true);

    expect(
      auth.register({ username: "SAME", password: "password123", now: 2 }),
    ).toEqual({ ok: false, reason: "USERNAME_TAKEN" });
  });

  it("logs in with the right password", () => {
    const auth = createService();
    auth.register({ username: "login_user", password: "password123", now: 1 });

    const login = auth.login({
      username: "LOGIN_USER",
      password: "password123",
      now: 2,
    });

    expect(login.ok).toBe(true);
    if (login.ok) {
      expect(auth.getUserByToken(login.value.token, 3)?.username).toBe(
        "login_user",
      );
    }
  });

  it("rejects a wrong password", () => {
    const auth = createService();
    auth.register({ username: "login_user", password: "password123", now: 1 });

    expect(
      auth.login({ username: "login_user", password: "wrongpassword", now: 2 }),
    ).toEqual({ ok: false, reason: "INVALID_CREDENTIALS" });
  });

  it("validates username and password", () => {
    const auth = createService();

    expect(
      auth.register({ username: "ab", password: "password123", now: 1 }),
    ).toEqual({ ok: false, reason: "INVALID_USERNAME" });
    expect(
      auth.register({ username: "valid_name", password: "short", now: 1 }),
    ).toEqual({ ok: false, reason: "WEAK_PASSWORD" });
  });

  it("expires sessions", () => {
    const auth = createService(1000);
    const session = auth.createGuest(0);

    expect(auth.getUserByToken(session.token, 500)?.id).toBe(session.user.id);
    expect(auth.getUserByToken(session.token, 2000)).toBeNull();
  });

  it("logs out", () => {
    const auth = createService();
    const session = auth.createGuest(0);

    auth.logout(session.token);

    expect(auth.getUserByToken(session.token, 1)).toBeNull();
  });

  it("rejects registering an already registered user", () => {
    const auth = createService();
    const result = auth.register({
      username: "reg_user",
      password: "password123",
      now: 1,
    });
    if (!result.ok) {
      throw new Error("setup failed");
    }

    const again = auth.register({
      username: "other_user",
      password: "password123",
      token: result.value.token,
      now: 2,
    });

    expect(again).toEqual({ ok: false, reason: "ALREADY_REGISTERED" });
  });
});
