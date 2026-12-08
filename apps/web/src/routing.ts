import { useCallback, useEffect, useState } from "react";

export type Route =
  | { name: "lobby" }
  | { name: "detail"; slug: string }
  | { name: "play"; slug: string; daily: boolean; customSeed?: number }
  | { name: "replay"; slug: string }
  | { name: "auth"; mode: "login" | "register" }
  | { name: "passport" }
  | { name: "shop" }
  | { name: "settings" }
  | { name: "friends" }
  | { name: "guild" }
  | { name: "party" }
  | { name: "controller"; code: string }
  | { name: "challenges" }
  | { name: "developers" };

/** 解析 `#/games/:slug`、`#/play/:slug[/daily]`、`#/auth[/register]`、`#/passport`、`#/shop`、`#/settings`、`#/friends`。 */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, "").replace(/^\/+/, "");
  const parts = path.split("/").filter((part) => part.length > 0);

  if (parts[0] === "games" && parts[1] !== undefined) {
    return { name: "detail", slug: parts[1] };
  }
  if (parts[0] === "play" && parts[1] !== undefined) {
    const customSeed =
      parts[2] === "seed" && parts[3] !== undefined ? Number(parts[3]) : undefined;
    return {
      name: "play",
      slug: parts[1],
      daily: parts[2] === "daily",
      customSeed:
        customSeed !== undefined && Number.isInteger(customSeed) && customSeed >= 0
          ? customSeed
          : undefined,
    };
  }
  if (parts[0] === "replay" && parts[1] !== undefined) {
    return { name: "replay", slug: parts[1] };
  }
  if (parts[0] === "auth") {
    return { name: "auth", mode: parts[1] === "register" ? "register" : "login" };
  }
  if (parts[0] === "passport") {
    return { name: "passport" };
  }
  if (parts[0] === "shop") {
    return { name: "shop" };
  }
  if (parts[0] === "settings") {
    return { name: "settings" };
  }
  if (parts[0] === "friends") {
    return { name: "friends" };
  }
  if (parts[0] === "guild") {
    return { name: "guild" };
  }
  if (parts[0] === "party") {
    return { name: "party" };
  }
  if (parts[0] === "controller" && parts[1] !== undefined) {
    return { name: "controller", code: parts[1].toUpperCase() };
  }
  if (parts[0] === "challenges") {
    return { name: "challenges" };
  }
  if (parts[0] === "developers") {
    return { name: "developers" };
  }
  return { name: "lobby" };
}

export function routeToHash(route: Route): string {
  switch (route.name) {
    case "detail":
      return `#/games/${route.slug}`;
    case "play":
      return `#/play/${route.slug}${
        route.customSeed !== undefined
          ? `/seed/${route.customSeed}`
          : route.daily
            ? "/daily"
            : ""
      }`;
    case "replay":
      return `#/replay/${route.slug}`;
    case "auth":
      return route.mode === "register" ? "#/auth/register" : "#/auth";
    case "passport":
      return "#/passport";
    case "shop":
      return "#/shop";
    case "settings":
      return "#/settings";
    case "friends":
      return "#/friends";
    case "guild":
      return "#/guild";
    case "party":
      return "#/party";
    case "controller":
      return `#/controller/${route.code}`;
    case "challenges":
      return "#/challenges";
    case "developers":
      return "#/developers";
    case "lobby":
      return "#/";
  }
}

export function useRoute(): [Route, (route: Route) => void] {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));

  useEffect(() => {
    const onChange = (): void => setRoute(parseRoute(window.location.hash));
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  const navigate = useCallback((next: Route) => {
    window.location.hash = routeToHash(next);
  }, []);

  return [route, navigate];
}
