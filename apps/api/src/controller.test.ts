import { describe, expect, it } from "vitest";

import { ControllerService } from "./controller.ts";

describe("ControllerService", () => {
  it("creates, joins and passes actions", () => {
    const controllers = new ControllerService();
    const session = controllers.create(1000);
    const join = controllers.join(session.code, 1100);
    expect(join).not.toBeNull();
    if (join === null) {
      return;
    }

    expect(
      controllers.push(
        session.code,
        join.controllerToken,
        [
          { a: "left", p: "down" },
          { a: "jump", p: "down" },
        ],
        1200,
      ),
    ).toEqual({ ok: true });

    const pull = controllers.pull(session.code, session.hostToken, 0, 1300);
    expect(pull?.actions).toEqual([
      { id: 1, a: "left", p: "down" },
      { id: 2, a: "jump", p: "down" },
    ]);
    expect(
      controllers.pull(session.code, session.hostToken, 1, 1300)?.actions,
    ).toHaveLength(1);
  });

  it("rejects wrong tokens and invalid actions", () => {
    const controllers = new ControllerService();
    const session = controllers.create(1000);
    const join = controllers.join(session.code, 1100);
    if (join === null) {
      throw new Error("join failed");
    }

    expect(
      controllers.push(session.code, "wrong", [{ a: "left", p: "down" }], 1200),
    ).toEqual({ ok: false, reason: "FORBIDDEN" });
    expect(
      controllers.push(session.code, join.controllerToken, [{ a: "hack", p: "down" }], 1200),
    ).toEqual({ ok: false, reason: "INVALID_ACTION" });
    expect(controllers.pull(session.code, "wrong", 0, 1200)).toBeNull();
  });

  it("expires and closes sessions", () => {
    const controllers = new ControllerService();
    const session = controllers.create(1000);
    expect(controllers.join(session.code, 1000 + 15 * 60 * 1000 + 1)).toBeNull();

    const fresh = controllers.create(2000);
    expect(controllers.close(fresh.code, fresh.hostToken)).toBe(true);
    expect(controllers.join(fresh.code, 2001)).toBeNull();
  });
});
