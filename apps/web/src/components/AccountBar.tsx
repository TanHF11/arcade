import { useState, type FormEvent } from "react";

import { useAuth } from "../lib/authContext";

const REASON_LABEL: Record<string, string> = {
  USERNAME_TAKEN: "用户名已被占用",
  INVALID_CREDENTIALS: "用户名或密码错误",
  WEAK_PASSWORD: "密码至少 8 位",
  INVALID_USERNAME: "用户名需 3–24 位字母/数字/下划线",
  ALREADY_REGISTERED: "当前账号已注册",
  UNAUTHENTICATED: "请先登录",
  NETWORK: "网络不可用",
};

type Mode = "idle" | "login" | "register";

export function AccountBar() {
  const { user, loading, enabled, register, login, logout } = useAuth();
  const [mode, setMode] = useState<Mode>("idle");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!enabled) {
    return <span className="account__hint">账号未配置（本地模式）</span>;
  }

  if (loading) {
    return <span className="account__hint">账号加载中…</span>;
  }

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setBusy(true);
    const result =
      mode === "login"
        ? await login(username, password)
        : await register(username, password);
    setBusy(false);

    if (result.ok) {
      setMode("idle");
      setUsername("");
      setPassword("");
      setMessage(null);
    } else {
      setMessage(REASON_LABEL[result.reason ?? ""] ?? "操作失败");
    }
  };

  if (mode !== "idle") {
    return (
      <form className="account__form" onSubmit={(event) => void submit(event)}>
        <input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder="用户名"
          autoComplete="username"
          aria-label="用户名"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="密码（至少 8 位）"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          aria-label="密码"
          required
        />
        <button type="submit" className="primary" disabled={busy}>
          {mode === "login" ? "登录" : "注册"}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("idle");
            setMessage(null);
          }}
        >
          取消
        </button>
        {message !== null && <span className="account__error">{message}</span>}
      </form>
    );
  }

  if (user === null) {
    return (
      <div className="account">
        <span className="account__hint">未登录</span>
        <button type="button" onClick={() => setMode("login")}>
          登录
        </button>
        <button type="button" onClick={() => setMode("register")}>
          注册
        </button>
      </div>
    );
  }

  if (user.type === "guest") {
    return (
      <div className="account">
        <span className="account__name">游客</span>
        <button type="button" onClick={() => setMode("register")}>
          注册
        </button>
        <button type="button" onClick={() => setMode("login")}>
          登录
        </button>
      </div>
    );
  }

  return (
    <div className="account">
      <span className="account__name">{user.username}</span>
      <button type="button" onClick={() => void logout()}>
        退出
      </button>
    </div>
  );
}
