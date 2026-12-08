import { useEffect, useState, type FormEvent } from "react";

import { useAuth } from "../lib/authContext";
import { authReasonLabel } from "../lib/authMessages";

export interface AuthPageProps {
  mode: "login" | "register";
  onBack: () => void;
}

const RETURN_KEY = "arcade.auth.return";

function finishAuth(): void {
  let target = "#/";
  try {
    target = sessionStorage.getItem(RETURN_KEY) ?? "#/";
    sessionStorage.removeItem(RETURN_KEY);
  } catch {
    // ignore storage failures
  }
  window.location.hash = target;
}

export function AuthPage({ mode, onBack }: AuthPageProps) {
  const { user, loading, enabled, register, login, logout } = useAuth();
  const [tab, setTab] = useState<"login" | "register">(mode);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTab(mode);
  }, [mode]);

  if (!enabled) {
    return (
      <section className="auth-page">
        <button type="button" className="ghost" onClick={onBack}>
          ← 返回游戏库
        </button>
        <div className="auth-card">
          <h1>账号未配置</h1>
          <p className="lede">
            当前没有配置 API 地址，账号、云存档与排行榜将保持本地模式。
          </p>
        </div>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="auth-page">
        <button type="button" className="ghost" onClick={onBack}>
          ← 返回游戏库
        </button>
        <div className="auth-card">
          <h1>账号加载中…</h1>
        </div>
      </section>
    );
  }

  if (user !== null && user.type === "registered") {
    return (
      <section className="auth-page">
        <button type="button" className="ghost" onClick={onBack}>
          ← 返回游戏库
        </button>
        <div className="auth-card">
          <h1>已登录</h1>
          <p className="lede">
            当前账号：<strong>{user.username}</strong>。云存档与排行榜会随账号同步。
          </p>
          <div className="auth-actions">
            <button type="button" className="primary" onClick={onBack}>
              继续游戏
            </button>
            <button type="button" onClick={() => void logout()}>
              退出登录
            </button>
          </div>
        </div>
      </section>
    );
  }

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setBusy(true);
    const result =
      tab === "login"
        ? await login(username, password)
        : await register(username, password);
    setBusy(false);

    if (result.ok) {
      setMessage(null);
      finishAuth();
    } else {
      setMessage(authReasonLabel(result.reason));
    }
  };

  const switchTab = (next: "login" | "register"): void => {
    setTab(next);
    setMessage(null);
    window.location.hash = next === "login" ? "#/auth" : "#/auth/register";
  };

  return (
    <section className="auth-page">
      <button type="button" className="ghost" onClick={onBack}>
        ← 返回游戏库
      </button>

      <div className="auth-card">
        <h1>{tab === "login" ? "登录账号" : "注册 / 升级游客"}</h1>
        <p className="lede">
          {tab === "login"
            ? "在任意设备登录，读取云存档、排行榜与挑战成绩。"
            : "把当前游客升级为正式账号；之后换设备登录即可同步存档。"}
        </p>

        <div className="auth-tabs" role="tablist" aria-label="登录或注册">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "login"}
            className={tab === "login" ? "auth-tab auth-tab--active" : "auth-tab"}
            onClick={() => switchTab("login")}
          >
            登录
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "register"}
            className={tab === "register" ? "auth-tab auth-tab--active" : "auth-tab"}
            onClick={() => switchTab("register")}
          >
            注册
          </button>
        </div>

        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          <label>
            用户名
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              placeholder="3–24 位字母、数字或下划线"
              required
            />
          </label>
          <label>
            密码
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={tab === "login" ? "current-password" : "new-password"}
              placeholder="至少 8 位"
              required
            />
          </label>

          <button type="submit" className="primary primary--lg" disabled={busy}>
            {busy ? "处理中…" : tab === "login" ? "登录" : "注册并升级"}
          </button>

          {message !== null && <p className="account__error">{message}</p>}
        </form>

        <p className="auth-hint">
          {tab === "login" ? "还没有账号？" : "已有账号？"}
          <button
            type="button"
            className="link-button"
            onClick={() => switchTab(tab === "login" ? "register" : "login")}
          >
            {tab === "login" ? "注册" : "登录"}
          </button>
        </p>
      </div>
    </section>
  );
}
