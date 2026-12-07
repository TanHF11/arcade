import { describe, expect, it } from "vitest";

import { installErrorTracking } from "./errorTracking";

class FakeTarget {
  private readonly listeners = new Map<string, Set<(event: unknown) => void>>();

  addEventListener(type: string, listener: (event: unknown) => void): void {
    let set = this.listeners.get(type);
    if (set === undefined) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }

  removeEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  dispatch(type: string, event: unknown): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }
}

describe("installErrorTracking", () => {
  it("reports window errors", () => {
    const target = new FakeTarget();
    const events: Array<{ name: string; props?: Record<string, unknown> }> = [];
    installErrorTracking(target, (name, props) => events.push({ name, props }));

    target.dispatch("error", { message: "boom", filename: "app.js" });

    expect(events).toEqual([
      { name: "app_error", props: { message: "boom", source: "app.js" } },
    ]);
  });

  it("reports unhandled rejections", () => {
    const target = new FakeTarget();
    const events: string[] = [];
    installErrorTracking(target, (name) => events.push(name));

    target.dispatch("unhandledrejection", { reason: new Error("nope") });

    expect(events).toEqual(["app_rejection"]);
  });

  it("stops reporting after uninstall", () => {
    const target = new FakeTarget();
    const events: string[] = [];
    const uninstall = installErrorTracking(target, (name) => events.push(name));

    uninstall();
    target.dispatch("error", { message: "boom" });

    expect(events).toEqual([]);
  });
});
