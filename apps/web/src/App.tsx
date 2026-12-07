import { findGame } from "./games";
import { GameDetail } from "./pages/GameDetail";
import { Lobby } from "./pages/Lobby";
import { Play } from "./pages/Play";
import { useRoute } from "./routing";

function Footer() {
  return (
    <footer className="footer">
      <code>npm run dev:game</code> 启动样板游戏 · <code>npm run check</code> 验证全链路
    </footer>
  );
}

export function App() {
  const [route, navigate] = useRoute();

  if (route.name === "lobby") {
    return (
      <main className="shell">
        <Lobby onOpen={(slug) => navigate({ name: "detail", slug })} />
        <Footer />
      </main>
    );
  }

  const game = findGame(route.slug);

  if (game === undefined) {
    return (
      <main className="shell">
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
        <Footer />
      </main>
    );
  }

  if (route.name === "detail") {
    return (
      <main className="shell">
        <GameDetail
          game={game}
          onPlay={() => navigate({ name: "play", slug: game.slug })}
          onBack={() => navigate({ name: "lobby" })}
        />
        <Footer />
      </main>
    );
  }

  return (
    <main className="shell">
      <Play
        game={game}
        onBack={() => navigate({ name: "detail", slug: game.slug })}
      />
      <Footer />
    </main>
  );
}
