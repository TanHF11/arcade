import { Suspense, lazy, useEffect } from "react";

import { AccountBar } from "./components/AccountBar";
import { findGame } from "./games";
import { useAuth } from "./lib/authContext";
import { applyEquippedCosmetics, useCosmetics } from "./lib/cosmetics";
import {
  applyDisplaySettings,
  useDisplaySettings,
} from "./lib/displaySettings";
import { useGamepadNavigation } from "./lib/gamepadNavigation";
import { fetchProfile } from "./lib/progress";
import { AuthPage } from "./pages/AuthPage";
import { FriendsPage } from "./pages/FriendsPage";
import { GuildPage } from "./pages/GuildPage";
import { PartyPage } from "./pages/PartyPage";
import { ControllerPage } from "./pages/ControllerPage";
import { ChallengesPage } from "./pages/ChallengesPage";
import { DeveloperPage } from "./pages/DeveloperPage";
import { Lobby } from "./pages/Lobby";
import { PassportPage } from "./pages/PassportPage";
import { Play } from "./pages/Play";
import { ReplayPage } from "./pages/ReplayPage";
import { SettingsPage } from "./pages/SettingsPage";
import { ShopPage } from "./pages/ShopPage";
import { useRoute } from "./routing";

const GameDetail = lazy(() =>
  import("./pages/GameDetail").then((module) => ({ default: module.GameDetail })),
);

function Footer() {
  return (
    <footer className="footer">
      <code>npm run dev:game</code> / <code>npm run dev:paddle</code> 启动游戏 ·{" "}
      <code>npm run check</code> 验证全链路 ·{" "}
      <a href="#/developers">开发者接入</a>
    </footer>
  );
}

function RoutedContent() {
  const [route, navigate] = useRoute();
  useGamepadNavigation(
    route.name !== "play" &&
      route.name !== "replay" &&
      route.name !== "party",
  );

  if (route.name === "lobby") {
    return (
      <Lobby
        onOpen={(slug) => navigate({ name: "detail", slug })}
        onPlayDaily={(slug) => navigate({ name: "play", slug, daily: true })}
      />
    );
  }

  if (route.name === "auth") {
    return <AuthPage mode={route.mode} onBack={() => navigate({ name: "lobby" })} />;
  }

  if (route.name === "passport") {
    return (
      <PassportPage
        onBack={() => navigate({ name: "lobby" })}
        onShop={() => navigate({ name: "shop" })}
      />
    );
  }

  if (route.name === "shop") {
    return (
      <ShopPage
        onBack={() => navigate({ name: "lobby" })}
        onPassport={() => navigate({ name: "passport" })}
      />
    );
  }

  if (route.name === "settings") {
    return <SettingsPage onBack={() => navigate({ name: "lobby" })} />;
  }

  if (route.name === "friends") {
    return <FriendsPage onBack={() => navigate({ name: "lobby" })} />;
  }

  if (route.name === "guild") {
    return <GuildPage onBack={() => navigate({ name: "lobby" })} />;
  }

  if (route.name === "party") {
    return <PartyPage onBack={() => navigate({ name: "lobby" })} />;
  }

  if (route.name === "controller") {
    return (
      <ControllerPage
        code={route.code}
        onExit={() => navigate({ name: "lobby" })}
      />
    );
  }

  if (route.name === "challenges") {
    return (
      <ChallengesPage
        onBack={() => navigate({ name: "lobby" })}
        onPlay={(gameId, seed) =>
          navigate({ name: "play", slug: gameId, daily: false, customSeed: seed })
        }
      />
    );
  }

  if (route.name === "developers") {
    return <DeveloperPage onBack={() => navigate({ name: "lobby" })} />;
  }

  const game = findGame(route.slug);

  if (game === undefined) {
    return (
      <section className="detail">
        <h1>没有找到这款游戏</h1>
        <p className="lede">链接可能已失效，回到游戏库看看其他机台。</p>
        <button
          type="button"
          className="primary"
          onClick={() => navigate({ name: "lobby" })}
        >
          返回游戏库
        </button>
      </section>
    );
  }

  if (route.name === "detail") {
    return (
      <GameDetail
        game={game}
        onPlay={() => navigate({ name: "play", slug: game.slug, daily: false })}
        onDaily={() => navigate({ name: "play", slug: game.slug, daily: true })}
        onReplay={() => navigate({ name: "replay", slug: game.slug })}
        onBack={() => navigate({ name: "lobby" })}
      />
    );
  }

  if (route.name === "replay") {
    return (
      <ReplayPage
        game={game}
        onBack={() => navigate({ name: "detail", slug: game.slug })}
      />
    );
  }

  return (
    <Play
      game={game}
      mode={
        route.daily ? "daily" : route.customSeed !== undefined ? "custom" : "normal"
      }
      customSeed={route.customSeed}
      onBack={() => navigate({ name: "detail", slug: game.slug })}
    />
  );
}

export function App() {
  const [, navigate] = useRoute();
  const cosmetics = useCosmetics();
  const { user, enabled } = useAuth();
  const { settings: display } = useDisplaySettings();

  useEffect(() => {
    document.documentElement.dataset.theme = cosmetics.theme ?? "";
    document.documentElement.dataset.cabinet = cosmetics.cabinet ?? "";
  }, [cosmetics.theme, cosmetics.cabinet]);

  useEffect(() => {
    applyDisplaySettings(display);
  }, [display]);

  useEffect(() => {
    if (!enabled || user === null) {
      return;
    }
    let cancelled = false;
    void fetchProfile().then((profile) => {
      if (!cancelled && profile !== null) {
        applyEquippedCosmetics(profile.equipped);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, user?.id]);

  return (
    <main className="shell">
      <div className="topbar">
        <span className="brand">ARCADE</span>
        <AccountBar
          onAuth={(mode) => {
            try {
              sessionStorage.setItem("arcade.auth.return", window.location.hash || "#/");
            } catch {
              // ignore storage failures
            }
            navigate({ name: "auth", mode });
          }}
          onPassport={() => navigate({ name: "passport" })}
          onShop={() => navigate({ name: "shop" })}
          onSettings={() => navigate({ name: "settings" })}
          onFriends={() => navigate({ name: "friends" })}
          onGuild={() => navigate({ name: "guild" })}
          onParty={() => navigate({ name: "party" })}
          onChallenges={() => navigate({ name: "challenges" })}
        />
      </div>
      <Suspense fallback={<p className="loading">加载中…</p>}>
        <RoutedContent />
      </Suspense>
      <Footer />
    </main>
  );
}
