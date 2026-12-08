import { useAuth } from "../lib/authContext";
import { useCosmetics } from "../lib/cosmetics";

export interface AccountBarProps {
  onAuth: (mode: "login" | "register") => void;
  onPassport: () => void;
  onShop: () => void;
  onSettings: () => void;
  onFriends: () => void;
  onGuild: () => void;
  onParty: () => void;
  onChallenges: () => void;
}

export function AccountBar({
  onAuth,
  onPassport,
  onShop,
  onSettings,
  onFriends,
  onGuild,
  onParty,
  onChallenges,
}: AccountBarProps) {
  const { user, loading, enabled, logout } = useAuth();
  const cosmetics = useCosmetics();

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

  const nameClass = `account__name ${
    cosmetics.frame !== null ? `account__name--${cosmetics.frame}` : ""
  }`;

  if (user.type === "guest") {
    return (
      <div className="account">
        <span className={nameClass}>游客</span>
        <button type="button" onClick={onPassport}>
          护照
        </button>
        <button type="button" onClick={onShop}>
          商店
        </button>
        <button type="button" onClick={onFriends}>
          好友
        </button>
        <button type="button" onClick={onGuild}>
          公会
        </button>
        <button type="button" onClick={onParty}>
          派对
        </button>
        <button type="button" onClick={onChallenges}>
          关卡
        </button>
        <button type="button" onClick={onSettings}>
          设置
        </button>
        <button type="button" onClick={() => onAuth("register")}>
          登录 / 注册
        </button>
      </div>
    );
  }

  return (
    <div className="account">
      <span className={nameClass}>{user.username}</span>
      <button type="button" onClick={onPassport}>
        护照
      </button>
      <button type="button" onClick={onShop}>
        商店
      </button>
      <button type="button" onClick={onFriends}>
        好友
      </button>
      <button type="button" onClick={onGuild}>
        公会
      </button>
      <button type="button" onClick={onParty}>
        派对
      </button>
      <button type="button" onClick={onChallenges}>
        关卡
      </button>
      <button type="button" onClick={onSettings}>
        设置
      </button>
      <button type="button" onClick={() => void logout()}>
        退出
      </button>
    </div>
  );
}
