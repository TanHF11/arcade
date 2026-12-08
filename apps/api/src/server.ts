import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { Server } from "node:http";

import {
  arcadeCalendarDay,
  dailyCoinsForDate,
  nextDoubleCoinDay,
} from "./calendar.js";

import type { AuthReason, AuthService } from "./auth.js";
import type { ActivitiesService, ActivityRule } from "./activities.js";
import type { ChallengeService } from "./challenges.js";
import type { CloudSaveService } from "./cloudSave.js";
import type { ControllerService } from "./controller.js";
import type { DanmakuService } from "./danmaku.js";
import type { FriendsService } from "./friends.js";
import type { GuildService } from "./guild.js";
import type { ProgressService } from "./progress.js";
import type { RateLimiter } from "./rateLimit.js";
import type { RelayService } from "./relay.js";
import { isInputMode, type LeaderboardService, utcDateString } from "./service.js";
import type { ReplayService } from "./replay.js";
import type { SettingsService } from "./settings.js";
import type { SeasonService } from "./season.js";
import type { ShopService } from "./shop.js";

export interface ApiServerOptions {
  service: LeaderboardService;
  auth: AuthService;
  saves: CloudSaveService;
  progress: ProgressService;
  shop: ShopService;
  activities: ActivitiesService;
  settings: SettingsService;
  season: SeasonService;
  replays: ReplayService;
  friends: FriendsService;
  guilds: GuildService;
  danmaku: DanmakuService;
  relayChallenges: RelayService;
  controllers: ControllerService;
  challenges: ChallengeService;
  adminToken?: string;
  allowedOrigins: readonly string[];
  rateLimiter?: RateLimiter;
}

const MAX_BODY_BYTES = 640 * 1024;
const GAME_ID_PATTERN = /^[a-z0-9-]{1,64}$/;

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(text),
  });
  response.end(text);
}

function applyCors(
  request: IncomingMessage,
  response: ServerResponse,
  allowedOrigins: readonly string[],
): void {
  const origin = request.headers.origin;
  if (typeof origin === "string" && allowedOrigins.includes(origin)) {
    response.setHeader("access-control-allow-origin", origin);
    response.setHeader("vary", "origin");
  }
  response.setHeader("access-control-allow-methods", "GET,POST,PUT,DELETE,OPTIONS");
  response.setHeader("access-control-allow-headers", "content-type, authorization");
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.byteLength;
    if (size > MAX_BODY_BYTES) {
      throw new Error("body too large");
    }
    chunks.push(buffer);
  }

  if (size === 0) {
    return null;
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new Error("invalid JSON");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getBearer(request: IncomingMessage): string | null {
  const header = request.headers.authorization;
  if (typeof header !== "string") {
    return null;
  }
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim();
  return token !== undefined && token.length > 0 ? token : null;
}

function authStatus(reason: AuthReason): number {
  switch (reason) {
    case "USERNAME_TAKEN":
    case "ALREADY_REGISTERED":
      return 409;
    case "UNAUTHENTICATED":
    case "INVALID_CREDENTIALS":
      return 401;
    default:
      return 400;
  }
}

export function createApiServer(options: ApiServerOptions): Server {
  return createServer((request, response) => {
    void handle(request, response, options);
  });
}

async function handle(
  request: IncomingMessage,
  response: ServerResponse,
  options: ApiServerOptions,
): Promise<void> {
  applyCors(request, response, options.allowedOrigins);

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  const url = new URL(request.url ?? "/", "http://localhost");

  try {
    if (request.method === "GET" && url.pathname === "/health") {
      sendJson(response, 200, { ok: true });
      return;
    }

    if (request.method === "GET" && url.pathname === "/calendar") {
      const dateParam = url.searchParams.get("date");
      if (dateParam !== null && !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
        sendJson(response, 400, { ok: false, error: "invalid date" });
        return;
      }

      const date = dateParam ?? utcDateString(Date.now());
      const day = arcadeCalendarDay(date);
      const nextDoubleDate = nextDoubleCoinDay(date);
      sendJson(response, 200, {
        ok: true,
        ...day,
        nextDoubleDate,
        nextDoubleCoins: dailyCoinsForDate(nextDoubleDate),
      });
      return;
    }

    if (request.method === "POST" && url.pathname === "/auth/guest") {
      if (isRateLimited(request, response, options)) {
        return;
      }
      const session = options.auth.createGuest();
      sendJson(response, 201, { ok: true, ...session });
      return;
    }

    if (request.method === "POST" && url.pathname === "/auth/register") {
      if (isRateLimited(request, response, options)) {
        return;
      }
      const body = await readJson(request);
      if (
        !isRecord(body) ||
        typeof body.username !== "string" ||
        typeof body.password !== "string"
      ) {
        sendJson(response, 400, { ok: false, error: "invalid registration" });
        return;
      }

      const result = options.auth.register({
        username: body.username,
        password: body.password,
        token: getBearer(request),
      });

      if (result.ok) {
        sendJson(response, 201, { ok: true, ...result.value });
      } else {
        sendJson(response, authStatus(result.reason), {
          ok: false,
          reason: result.reason,
        });
      }
      return;
    }

    if (request.method === "POST" && url.pathname === "/auth/login") {
      if (isRateLimited(request, response, options)) {
        return;
      }
      const body = await readJson(request);
      if (
        !isRecord(body) ||
        typeof body.username !== "string" ||
        typeof body.password !== "string"
      ) {
        sendJson(response, 400, { ok: false, error: "invalid login" });
        return;
      }

      const result = options.auth.login({
        username: body.username,
        password: body.password,
      });

      if (result.ok) {
        sendJson(response, 200, { ok: true, ...result.value });
      } else {
        sendJson(response, authStatus(result.reason), {
          ok: false,
          reason: result.reason,
        });
      }
      return;
    }

    if (request.method === "POST" && url.pathname === "/auth/logout") {
      const token = getBearer(request);
      if (token === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      options.auth.logout(token);
      sendJson(response, 200, { ok: true });
      return;
    }

    if (request.method === "GET" && url.pathname === "/auth/me") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      sendJson(response, 200, { ok: true, user });
      return;
    }

    if (request.method === "GET" && url.pathname === "/profile") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      sendJson(response, 200, {
        ok: true,
        user,
        ...options.progress.getProfile(user.id),
        ...options.shop.getState(user.id),
        activities: options.activities.listForUser(user.id),
      });
      return;
    }

    if (request.method === "POST" && url.pathname === "/wallet/daily") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      const result = options.progress.claimDaily(user.id);
      sendJson(response, result.ok ? 200 : 409, result);
      return;
    }

    if (request.method === "GET" && url.pathname === "/wallet/transactions") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      const limitParam = url.searchParams.get("limit");
      const limit = limitParam === null ? 20 : Number(limitParam);
      if (!Number.isFinite(limit)) {
        sendJson(response, 400, { ok: false, error: "invalid limit" });
        return;
      }
      sendJson(response, 200, {
        ok: true,
        transactions: options.progress.listTransactions(user.id, limit),
      });
      return;
    }

    if (request.method === "GET" && url.pathname === "/shop") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      sendJson(response, 200, {
        ok: true,
        balance: options.progress.getBalance(user.id),
        items: options.shop.list(user.id),
      });
      return;
    }

    if (url.pathname === "/settings/input") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }

      if (request.method === "GET") {
        sendJson(response, 200, {
          ok: true,
          settings: options.settings.getInput(user.id),
        });
        return;
      }

      if (request.method === "PUT") {
        const body = await readJson(request);
        const saved = options.settings.saveInput(user.id, body);
        if (saved === null) {
          sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
        } else {
          sendJson(response, 200, { ok: true, settings: saved });
        }
        return;
      }

      sendJson(response, 405, { ok: false, error: "method not allowed" });
      return;
    }

    if (request.method === "GET" && url.pathname === "/season") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      sendJson(response, 200, { ok: true, season: options.season.get(user.id) });
      return;
    }

    const seasonClaimMatch = /^\/season\/claim\/([^/]+)$/.exec(url.pathname);
    if (request.method === "POST" && seasonClaimMatch !== null) {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      if (isRateLimited(request, response, options)) {
        return;
      }

      const result = options.season.claim(
        user.id,
        decodeURIComponent(seasonClaimMatch[1] ?? ""),
      );
      if (result.ok) {
        sendJson(response, 200, result);
      } else {
        const status =
          result.reason === "NOT_FOUND"
            ? 404
            : result.reason === "ALREADY_CLAIMED"
              ? 409
              : result.reason === "LOCKED"
                ? 409
                : 400;
        sendJson(response, status, result);
      }
      return;
    }

    if (request.method === "POST" && url.pathname === "/replays") {
      if (isRateLimited(request, response, options)) {
        return;
      }
      const body = await readJson(request);
      if (
        !isRecord(body) ||
        typeof body.runId !== "string" ||
        typeof body.runToken !== "string"
      ) {
        sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
        return;
      }

      const result = options.replays.save(
        body.runId,
        body.runToken,
        body.replay,
      );
      if (result.ok) {
        sendJson(response, 200, result);
        return;
      }
      const status =
        result.reason === "RUN_NOT_FOUND"
          ? 404
          : result.reason === "TOKEN_MISMATCH"
            ? 403
            : 400;
      sendJson(response, status, result);
      return;
    }

    const replayTopMatch = /^\/replays\/([^/]+)\/top$/.exec(url.pathname);
    if (request.method === "GET" && replayTopMatch !== null) {
      const gameId = decodeURIComponent(replayTopMatch[1] ?? "");
      if (!GAME_ID_PATTERN.test(gameId)) {
        sendJson(response, 400, { ok: false, error: "invalid gameId" });
        return;
      }
      const mode = url.searchParams.get("mode") === "daily" ? "daily" : "normal";
      const dateParam = url.searchParams.get("date");
      if (dateParam !== null && !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
        sendJson(response, 400, { ok: false, error: "invalid date" });
        return;
      }

      const replay = options.replays.top(
        gameId,
        mode,
        dateParam ?? utcDateString(Date.now()),
      );
      if (replay === null) {
        sendJson(response, 404, { ok: false, reason: "NOT_FOUND" });
      } else {
        sendJson(response, 200, { ok: true, ...replay });
      }
      return;
    }

    if (request.method === "GET" && url.pathname === "/guild") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      sendJson(response, 200, { ok: true, guild: options.guilds.getForUser(user.id) });
      return;
    }

    if (request.method === "GET" && url.pathname === "/guilds/leaderboard") {
      sendJson(response, 200, {
        ok: true,
        entries: options.guilds.leaderboard(),
      });
      return;
    }

    if (request.method === "POST" && url.pathname === "/guild") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      if (isRateLimited(request, response, options)) {
        return;
      }
      const body = await readJson(request);
      if (!isRecord(body) || typeof body.name !== "string") {
        sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
        return;
      }
      const result = options.guilds.create(user.id, body.name);
      sendJson(
        response,
        result.ok ? 200 : result.reason === "NAME_TAKEN" ? 409 : 400,
        result,
      );
      return;
    }

    if (request.method === "POST" && url.pathname === "/guild/join") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      if (isRateLimited(request, response, options)) {
        return;
      }
      const body = await readJson(request);
      if (!isRecord(body) || typeof body.name !== "string") {
        sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
        return;
      }
      const result = options.guilds.join(user.id, body.name);
      sendJson(
        response,
        result.ok ? 200 : result.reason === "NOT_FOUND" ? 404 : 400,
        result,
      );
      return;
    }

    if (request.method === "POST" && url.pathname === "/guild/leave") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      const removed = options.guilds.leave(user.id);
      sendJson(response, removed ? 200 : 404, { ok: removed });
      return;
    }

    const danmakuMatch = /^\/danmaku\/([^/]+)$/.exec(url.pathname);
    if (request.method === "GET" && danmakuMatch !== null) {
      const gameId = decodeURIComponent(danmakuMatch[1] ?? "");
      if (!GAME_ID_PATTERN.test(gameId)) {
        sendJson(response, 400, { ok: false, error: "invalid gameId" });
        return;
      }
      sendJson(response, 200, {
        ok: true,
        messages: options.danmaku.list(gameId),
      });
      return;
    }

    if (request.method === "POST" && url.pathname === "/danmaku") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      if (isRateLimited(request, response, options)) {
        return;
      }
      const body = await readJson(request);
      if (
        !isRecord(body) ||
        typeof body.gameId !== "string" ||
        !GAME_ID_PATTERN.test(body.gameId) ||
        typeof body.text !== "string"
      ) {
        sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
        return;
      }
      const result = options.danmaku.post(user.id, body.gameId, body.text);
      sendJson(response, result.ok ? 200 : 400, result);
      return;
    }

    if (request.method === "GET" && url.pathname === "/relays") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      sendJson(response, 200, {
        ok: true,
        ...options.relayChallenges.list(user.id),
      });
      return;
    }

    if (request.method === "POST" && url.pathname === "/relays") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      if (isRateLimited(request, response, options)) {
        return;
      }
      const body = await readJson(request);
      if (
        !isRecord(body) ||
        typeof body.opponentId !== "string" ||
        typeof body.gameId !== "string" ||
        !GAME_ID_PATTERN.test(body.gameId)
      ) {
        sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
        return;
      }
      const result = options.relayChallenges.create(
        user.id,
        body.opponentId,
        body.gameId,
      );
      if (result.ok) {
        sendJson(response, 200, result);
      } else {
        const status =
          result.reason === "NOT_FOUND"
            ? 404
            : result.reason === "NO_SCORE"
              ? 409
              : 400;
        sendJson(response, status, result);
      }
      return;
    }

    if (request.method === "POST" && url.pathname === "/controller/sessions") {
      if (isRateLimited(request, response, options)) {
        return;
      }
      sendJson(response, 201, { ok: true, ...options.controllers.create() });
      return;
    }

    const controllerJoin = /^\/controller\/sessions\/([A-Z0-9]{4,10})\/join$/.exec(
      url.pathname,
    );
    if (request.method === "POST" && controllerJoin !== null) {
      if (isRateLimited(request, response, options)) {
        return;
      }
      const result = options.controllers.join(controllerJoin[1] ?? "");
      if (result === null) {
        sendJson(response, 404, { ok: false, reason: "NOT_FOUND" });
      } else {
        sendJson(response, 200, { ok: true, ...result });
      }
      return;
    }

    const controllerActions = /^\/controller\/sessions\/([A-Z0-9]{4,10})\/actions$/.exec(
      url.pathname,
    );
    if (controllerActions !== null) {
      const code = controllerActions[1] ?? "";
      if (request.method === "POST") {
        if (isRateLimited(request, response, options)) {
          return;
        }
        const body = await readJson(request);
        if (!isRecord(body) || typeof body.token !== "string") {
          sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
          return;
        }
        const result = options.controllers.push(code, body.token, body.actions);
        sendJson(response, result.ok ? 200 : result.reason === "NOT_FOUND" ? 404 : 403, result);
        return;
      }
      if (request.method === "GET") {
        const token = url.searchParams.get("token") ?? "";
        const after = Number.parseInt(url.searchParams.get("after") ?? "0", 10);
        const result = options.controllers.pull(
          code,
          token,
          Number.isFinite(after) ? after : 0,
        );
        if (result === null) {
          sendJson(response, 403, { ok: false, reason: "FORBIDDEN" });
        } else {
          sendJson(response, 200, { ok: true, ...result });
        }
        return;
      }
    }

    const controllerClose = /^\/controller\/sessions\/([A-Z0-9]{4,10})\/close$/.exec(
      url.pathname,
    );
    if (request.method === "POST" && controllerClose !== null) {
      const body = await readJson(request);
      const token = isRecord(body) && typeof body.token === "string" ? body.token : "";
      const closed = options.controllers.close(
        controllerClose[1] ?? "",
        token,
      );
      sendJson(response, closed ? 200 : 403, { ok: closed });
      return;
    }

    if (request.method === "GET" && url.pathname === "/challenges") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      sendJson(response, 200, {
        ok: true,
        challenges: options.challenges.list(user?.id ?? null),
      });
      return;
    }

    if (request.method === "POST" && url.pathname === "/challenges") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      if (isRateLimited(request, response, options)) {
        return;
      }
      const body = await readJson(request);
      if (
        !isRecord(body) ||
        typeof body.gameId !== "string" ||
        !GAME_ID_PATTERN.test(body.gameId) ||
        typeof body.title !== "string" ||
        typeof body.description !== "string" ||
        (body.seed !== undefined && typeof body.seed !== "number") ||
        (body.targetScore !== undefined && typeof body.targetScore !== "number")
      ) {
        sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
        return;
      }
      const result = options.challenges.create(user.id, {
        gameId: body.gameId,
        title: body.title,
        description: body.description,
        seed: body.seed as number | undefined,
        targetScore: body.targetScore as number | undefined,
      });
      sendJson(response, result.ok ? 201 : 400, result);
      return;
    }

    const challengeMatch = /^\/challenges\/([^/]+)$/.exec(url.pathname);
    if (request.method === "GET" && challengeMatch !== null) {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      const challenge = options.challenges.get(
        decodeURIComponent(challengeMatch[1] ?? ""),
        user?.id ?? null,
      );
      sendJson(
        response,
        challenge === null ? 404 : 200,
        challenge === null
          ? { ok: false, reason: "NOT_FOUND" }
          : { ok: true, challenge },
      );
      return;
    }

    const challengePlay = /^\/challenges\/([^/]+)\/play$/.exec(url.pathname);
    if (request.method === "POST" && challengePlay !== null) {
      const challenge = options.challenges.play(
        decodeURIComponent(challengePlay[1] ?? ""),
      );
      sendJson(
        response,
        challenge === null ? 404 : 200,
        challenge === null
          ? { ok: false, reason: "NOT_FOUND" }
          : { ok: true, challenge },
      );
      return;
    }

    const challengeLike = /^\/challenges\/([^/]+)\/like$/.exec(url.pathname);
    if (request.method === "POST" && challengeLike !== null) {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      if (isRateLimited(request, response, options)) {
        return;
      }
      const result = options.challenges.like(
        user.id,
        decodeURIComponent(challengeLike[1] ?? ""),
      );
      sendJson(response, result.ok ? 200 : 404, result);
      return;
    }

    if (request.method === "GET" && url.pathname === "/friends") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      sendJson(response, 200, { ok: true, friends: options.friends.list(user.id) });
      return;
    }

    if (request.method === "POST" && url.pathname === "/friends") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      if (isRateLimited(request, response, options)) {
        return;
      }

      const body = await readJson(request);
      if (!isRecord(body) || typeof body.username !== "string") {
        sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
        return;
      }

      const result = options.friends.add(user.id, body.username);
      if (result.ok) {
        sendJson(response, 200, result);
      } else {
        const status =
          result.reason === "NOT_FOUND"
            ? 404
            : result.reason === "ALREADY_FRIENDS"
              ? 409
              : 400;
        sendJson(response, status, result);
      }
      return;
    }

    if (request.method === "GET" && url.pathname === "/friends/leaderboard") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }

      const gameId = url.searchParams.get("gameId");
      if (gameId === null || !GAME_ID_PATTERN.test(gameId)) {
        sendJson(response, 400, { ok: false, error: "invalid gameId" });
        return;
      }

      const modeParam = url.searchParams.get("inputMode");
      if (modeParam !== null && !isInputMode(modeParam)) {
        sendJson(response, 400, { ok: false, error: "invalid inputMode" });
        return;
      }

      sendJson(response, 200, {
        ok: true,
        gameId,
        inputMode: modeParam,
        entries: options.friends.leaderboard(
          user.id,
          gameId,
          modeParam ?? undefined,
        ),
      });
      return;
    }

    const friendDeleteMatch = /^\/friends\/([^/]+)$/.exec(url.pathname);
    if (request.method === "DELETE" && friendDeleteMatch !== null) {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }

      const removed = options.friends.remove(
        user.id,
        decodeURIComponent(friendDeleteMatch[1] ?? ""),
      );
      sendJson(response, removed ? 200 : 404, { ok: removed });
      return;
    }

    const buyMatch = /^\/shop\/([^/]+)\/buy$/.exec(url.pathname);
    if (request.method === "POST" && buyMatch !== null) {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      if (isRateLimited(request, response, options)) {
        return;
      }

      const result = options.shop.buy(
        user.id,
        decodeURIComponent(buyMatch[1] ?? ""),
      );

      if (result.ok) {
        sendJson(response, 200, result);
      } else {
        const status =
          result.reason === "NOT_FOUND"
            ? 404
            : result.reason === "INSUFFICIENT_FUNDS"
              ? 409
              : 409;
        sendJson(response, status, result);
      }
      return;
    }

    if (request.method === "POST" && url.pathname === "/profile/equip") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }

      const body = await readJson(request);
      if (
        !isRecord(body) ||
        typeof body.slot !== "string" ||
        (body.itemId !== null && typeof body.itemId !== "string")
      ) {
        sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
        return;
      }

      const result = options.shop.equip(
        user.id,
        body.slot,
        body.itemId as string | null,
      );
      if (result.ok) {
        sendJson(response, 200, result);
      } else {
        sendJson(response, result.reason === "NOT_FOUND" ? 404 : 400, result);
      }
      return;
    }

    if (request.method === "GET" && url.pathname === "/activities") {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      const activities =
        user === null
          ? options.activities.listPublic()
          : options.activities.listForUser(user.id);
      sendJson(response, 200, { ok: true, activities });
      return;
    }

    const claimMatch = /^\/activities\/([^/]+)\/claim$/.exec(url.pathname);
    if (request.method === "POST" && claimMatch !== null) {
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }
      if (isRateLimited(request, response, options)) {
        return;
      }

      const result = options.activities.claim(
        user.id,
        decodeURIComponent(claimMatch[1] ?? ""),
      );

      if (result.ok) {
        sendJson(response, 200, result);
      } else {
        sendJson(response, result.reason === "NOT_FOUND" ? 404 : 409, result);
      }
      return;
    }

    if (url.pathname === "/admin/activities") {
      if (options.adminToken === undefined) {
        sendJson(response, 404, { ok: false, error: "not found" });
        return;
      }
      if (request.headers["x-admin-token"] !== options.adminToken) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHORIZED" });
        return;
      }

      if (request.method === "GET") {
        sendJson(response, 200, {
          ok: true,
          activities: options.activities.listAll(),
        });
        return;
      }

      if (request.method === "POST") {
        const body = await readJson(request);
        if (
          !isRecord(body) ||
          typeof body.name !== "string" ||
          typeof body.description !== "string" ||
          typeof body.startsAt !== "number" ||
          typeof body.endsAt !== "number" ||
          typeof body.rewardCoins !== "number" ||
          body.endsAt <= body.startsAt ||
          body.rewardCoins < 0
        ) {
          sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
          return;
        }

        const activity = options.activities.create({
          name: body.name,
          description: body.description,
          startsAt: body.startsAt,
          endsAt: body.endsAt,
          rewardCoins: body.rewardCoins,
          rule: body.rule as ActivityRule | undefined,
          id: typeof body.id === "string" ? body.id : undefined,
        });
        sendJson(response, 201, { ok: true, activity });
        return;
      }

      sendJson(response, 405, { ok: false, error: "method not allowed" });
      return;
    }

    if (url.pathname.startsWith("/saves/")) {
      const gameId = decodeURIComponent(url.pathname.slice("/saves/".length));
      if (!GAME_ID_PATTERN.test(gameId)) {
        sendJson(response, 400, { ok: false, error: "invalid gameId" });
        return;
      }

      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      if (user === null) {
        sendJson(response, 401, { ok: false, reason: "UNAUTHENTICATED" });
        return;
      }

      const slot = url.searchParams.get("slot") ?? "default";

      if (request.method === "GET") {
        sendJson(response, 200, {
          ok: true,
          save: options.saves.get(user.id, gameId, slot),
        });
        return;
      }

      if (request.method === "PUT") {
        if (isRateLimited(request, response, options)) {
          return;
        }

        const body = await readJson(request);
        if (
          !isRecord(body) ||
          typeof body.slot !== "string" ||
          typeof body.schemaVersion !== "number" ||
          !("data" in body)
        ) {
          sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
          return;
        }

        const rawExpected = body.expectedUpdatedAt;
        if (
          rawExpected !== undefined &&
          rawExpected !== null &&
          typeof rawExpected !== "number"
        ) {
          sendJson(response, 400, { ok: false, reason: "INVALID_DATA" });
          return;
        }

        const result = options.saves.put(user.id, gameId, {
          slot: body.slot,
          schemaVersion: body.schemaVersion,
          data: body.data,
          expectedUpdatedAt: rawExpected as number | null | undefined,
          deviceId: typeof body.deviceId === "string" ? body.deviceId : null,
        });

        if (result.ok) {
          sendJson(response, 200, { ok: true, save: result.save });
        } else if (result.reason === "CONFLICT") {
          sendJson(response, 409, {
            ok: false,
            reason: result.reason,
            current: result.current ?? null,
          });
        } else {
          sendJson(response, 400, { ok: false, reason: result.reason });
        }
        return;
      }

      if (request.method === "DELETE") {
        options.saves.delete(user.id, gameId, slot);
        sendJson(response, 200, { ok: true });
        return;
      }

      sendJson(response, 405, { ok: false, error: "method not allowed" });
      return;
    }

    if (request.method === "POST" && url.pathname === "/runs") {
      if (isRateLimited(request, response, options)) {
        return;
      }

      const body = await readJson(request);
      if (!isRecord(body) || typeof body.gameId !== "string") {
        sendJson(response, 400, { ok: false, error: "gameId required" });
        return;
      }

      const requestedMode = body.mode;
      const mode =
        requestedMode === "daily"
          ? "daily"
          : requestedMode === "custom"
            ? "custom"
            : "normal";
      const customSeed = body.seed;
      if (
        mode === "custom" &&
        (typeof customSeed !== "number" ||
          !Number.isInteger(customSeed) ||
          customSeed < 0 ||
          customSeed > 0xffff_ffff)
      ) {
        sendJson(response, 400, { ok: false, error: "invalid seed" });
        return;
      }
      const token = getBearer(request);
      const user = token === null ? null : options.auth.getUserByToken(token);
      const ticket = options.service.createRun({
        gameId: body.gameId,
        mode,
        seed: mode === "custom" ? (customSeed as number) : undefined,
        userId: user?.id ?? null,
      });
      sendJson(response, 201, { ok: true, ...ticket });
      return;
    }

    if (request.method === "POST" && url.pathname === "/scores") {
      if (isRateLimited(request, response, options)) {
        return;
      }

      const body = await readJson(request);
      if (!isRecord(body)) {
        sendJson(response, 400, { ok: false, error: "invalid body" });
        return;
      }

      const { runId, runToken, score, durationMs, inputMode } = body;
      if (
        typeof runId !== "string" ||
        typeof runToken !== "string" ||
        typeof score !== "number" ||
        typeof durationMs !== "number" ||
        !isInputMode(inputMode)
      ) {
        sendJson(response, 400, { ok: false, error: "invalid submission" });
        return;
      }

      const result = options.service.submitScore({
        runId,
        runToken,
        score,
        durationMs,
        inputMode,
      });

      if (result.ok && result.userId !== undefined) {
        const progress = options.progress.recordResult({ userId: result.userId });
        options.relayChallenges.recordScore(result.userId, runId, score);
        sendJson(response, 200, {
          ...result,
          rewards: progress.unlocked.map((achievement) => achievement.code),
        });
      } else {
        sendJson(response, result.ok ? 200 : 409, result);
      }
      return;
    }

    if (request.method === "GET" && url.pathname.startsWith("/leaderboards/")) {
      const gameId = decodeURIComponent(url.pathname.slice("/leaderboards/".length));
      if (!GAME_ID_PATTERN.test(gameId)) {
        sendJson(response, 400, { ok: false, error: "invalid gameId" });
        return;
      }

      const inputModeParam = url.searchParams.get("inputMode");
      if (inputModeParam !== null && !isInputMode(inputModeParam)) {
        sendJson(response, 400, { ok: false, error: "invalid inputMode" });
        return;
      }

      const modeParam = url.searchParams.get("mode");
      const boardMode =
        modeParam === "daily"
          ? "daily"
          : modeParam === "custom"
            ? "custom"
            : "normal";
      const seedParam = url.searchParams.get("seed");
      let seed: number | undefined;
      if (boardMode === "custom") {
        seed = seedParam === null ? Number.NaN : Number(seedParam);
        if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff_ffff) {
          sendJson(response, 400, { ok: false, error: "invalid seed" });
          return;
        }
      }
      const dateParam = url.searchParams.get("date");
      if (dateParam !== null && !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
        sendJson(response, 400, { ok: false, error: "invalid date" });
        return;
      }

      const limitParam = url.searchParams.get("limit");
      const limit = limitParam === null ? 10 : Number(limitParam);
      if (!Number.isFinite(limit)) {
        sendJson(response, 400, { ok: false, error: "invalid limit" });
        return;
      }

      const entries = options.service.leaderboard({
        gameId,
        inputMode: inputModeParam ?? undefined,
        mode: boardMode,
        seed,
        date: dateParam ?? undefined,
        limit,
      });
      sendJson(response, 200, {
        ok: true,
        gameId,
        inputMode: inputModeParam,
        mode: boardMode,
        date: dateParam,
        entries,
      });
      return;
    }

    sendJson(response, 404, { ok: false, error: "not found" });
  } catch (error) {
    sendJson(response, 400, {
      ok: false,
      error: error instanceof Error ? error.message : "bad request",
    });
  }
}

function isRateLimited(
  request: IncomingMessage,
  response: ServerResponse,
  options: ApiServerOptions,
): boolean {
  if (options.rateLimiter === undefined) {
    return false;
  }

  const key = request.socket.remoteAddress ?? "unknown";
  if (!options.rateLimiter.allow(key)) {
    sendJson(response, 429, { ok: false, error: "rate limited" });
    return true;
  }

  return false;
}
