import { useAuth } from "../lib/authContext";

export interface AccountBarProps {
  onAuth: (mode: "login" | "register") => void;
  onPassport: () => void;
}

export function AccountBar({ onAuth, onPassport }: AccountBarProps) {
  const { user, loading, enabled, logout } = useAuth();

  if (!enabled) {
    return <span className="account__hint">账号未配置（本地模式）</span>;
  }

  if (loading) {
    return <span className="account__hint">账号加载中…</span>;
  }

  if (user === null) {
    return (
      <div className="account">
        <button type="button" onClick={() => onAuth("login")}>
          登录
        </button>
      </div>
    );
  }

  if (user.type === "guest") {
    return (
      <div className="account">
        <span className="account__name">游客</span>
        <button type="button" onClick={onPassport}>
          护照
        </button>
        <button type="button" onClick={() => onAuth("register")}>
          登录 / 注册
        </button>
      </div>
    );
  }

  return (
    <div className="account">
      <span className="account__name">{user.username}</span>
      <button type="button" onClick={onPassport}>
        护照
      </button>
      <button type="button" onClick={() => void logout()}>
        退出
      </button>
    </div>
  );
}
