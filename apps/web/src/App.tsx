import { Suspense, lazy } from "react";

import { findGame } from "./games";
import { useRoute } from "./routing";

const Lobby = lazy(() =>
  import("./pages/Lobby").then((module) => ({ default: module.Lobby })),
);
const GameDetail = lazy(() =>
  import("./pages/GameDetail").then((module) => ({ default: module.GameDetail })),
);
const Play = lazy(() =>
  import("./pages/Play").then((module) => ({ default: module.Play })),
);

function Footer() {
  return (
    <footer className="footer">
      <code>npm run dev:game</code> / <code>npm run dev:paddle</code> 启动游戏 ·{" "}
      <code>npm run check</code> 验证全链路
    </footer>
  );
}

function RoutedContent() {
  const [route, navigate] = useRoute();

  if (route.name === "lobby") {
    return <Lobby onOpen={(slug) => navigate({ name: "detail", slug })} />;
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
        onPlay={() => navigate({ name: "play", slug: game.slug })}
        onBack={() => navigate({ name: "lobby" })}
      />
    );
  }

  return (
    <Play game={game} onBack={() => navigate({ name: "detail", slug: game.slug })} />
  );
}

export function App() {
  return (
    <main className="shell">
      <Suspense fallback={<p className="loading">加载中…</p>}>
        <RoutedContent />
      </Suspense>
      <Footer />
    </main>
  );
}
