import { describe, expect, it } from "vitest";

import { openDatabase } from "./db.ts";
import { DanmakuService } from "./danmaku.ts";

describe("DanmakuService", () => {
  it("posts and lists messages for a game", () => {
    const db = openDatabase(":memory:");
    const danmaku = new DanmakuService(db);

    expect(danmaku.post("u1", "snake", "好耶", 1000).ok).toBe(true);
    expect(danmaku.post("u2", "snake", "再来一局", 2000).ok).toBe(true);
    danmaku.post("u1", "tetris", "别处", 3000);

    const list = danmaku.list("snake");
    expect(list.map((message) => message.text)).toEqual(["好耶", "再来一局"]);
  });

  it("rejects empty, too long and control-only text", () => {
    const db = openDatabase(":memory:");
    const danmaku = new DanmakuService(db);
    expect(danmaku.post("u1", "snake", "   ", 1000)).toEqual({
      ok: false,
      reason: "INVALID_TEXT",
    });
    expect(danmaku.post("u1", "snake", "x".repeat(41), 1000)).toEqual({
      ok: false,
      reason: "INVALID_TEXT",
    });
    expect(danmaku.post("u1", "snake", "\u0001\u0002", 1000)).toEqual({
      ok: false,
      reason: "INVALID_TEXT",
    });
  });

  it("caps the list length", () => {
    const db = openDatabase(":memory:");
    const danmaku = new DanmakuService(db);
    for (let index = 0; index < 5; index += 1) {
      danmaku.post("u1", "snake", `msg-${index}`, 1000 + index);
    }
    expect(danmaku.list("snake", 3).map((message) => message.text)).toEqual([
      "msg-2",
      "msg-3",
      "msg-4",
    ]);
  });
});
