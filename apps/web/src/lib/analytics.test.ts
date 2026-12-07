import { describe, expect, it } from "vitest";

import { createAnalytics } from "./analytics";

describe("createAnalytics", () => {
  it("records events with a timestamp", () => {
    const analytics = createAnalytics({ now: () => 123 });
    analytics.track("game_open", { gameId: "demo" });

    expect(analytics.events).toEqual([
      { name: "game_open", props: { gameId: "demo" }, ts: 123 },
    ]);
  });

  it("forwards events to a sink", () => {
    const seen: string[] = [];
    const analytics = createAnalytics({ sink: (event) => seen.push(event.name) });

    analytics.track("a");
    analytics.track("b");

    expect(seen).toEqual(["a", "b"]);
  });

  it("caps the buffer", () => {
    const analytics = createAnalytics({ maxBuffer: 2 });
    analytics.track("a");
    analytics.track("b");
    analytics.track("c");

    expect(analytics.events.map((event) => event.name)).toEqual(["b", "c"]);
  });

  it("defaults props to an empty object", () => {
    const analytics = createAnalytics();
    analytics.track("x");

    expect(analytics.events[0]?.props).toEqual({});
  });
});
