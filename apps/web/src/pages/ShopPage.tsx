import { useCallback, useEffect, useState } from "react";

import { useAuth } from "../lib/authContext";
import { saveCosmetic } from "../lib/cosmetics";
import {
  buyItem,
  equipItem,
  fetchShop,
  type ShopData,
  type ShopItem,
} from "../lib/shop";

export interface ShopPageProps {
  onBack: () => void;
  onPassport: () => void;
}

type LoadState = "loading" | "ready" | "error";

const TYPE_LABEL: Record<ShopItem["type"], string> = {
  frame: "头像框",
  theme: "主题",
  cabinet: "机台皮肤",
};

function reasonLabel(reason: string | undefined): string {
  switch (reason) {
    case "INSUFFICIENT_FUNDS":
      return "街机币不足";
    case "ALREADY_OWNED":
      return "已经拥有";
    case "NOT_OWNED":
      return "尚未拥有";
    case "SLOT_MISMATCH":
      return "类型不匹配";
    case "NOT_FOUND":
      return "商品不存在";
    default:
      return "操作失败";
  }
}

export function ShopPage({ onBack, onPassport }: ShopPageProps) {
  const { user, loading, enabled } = useAuth();
  const [shop, setShop] = useState<ShopData | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!enabled) {
      setState("error");
      return;
    }
    setState("loading");
    const next = await fetchShop();
    if (next === null) {
      setState("error");
      return;
    }
    setShop(next);
    setState("ready");
  }, [enabled]);

  useEffect(() => {
    void load();
  }, [load, user?.id]);

  const buy = async (item: ShopItem): Promise<void> => {
    setBusy(item.id);
    const result = await buyItem(item.id);
    setBusy(null);
    if (result === null) {
      setMessage("购买失败，请确认 API 已连接");
    } else if (result.ok) {
      setMessage(`已购买「${item.name}」`);
      await load();
    } else {
      setMessage(reasonLabel(result.reason));
    }
  };

  const equip = async (item: ShopItem): Promise<void> => {
    setBusy(item.id);
    const result = await equipItem(item.type, item.id);
    setBusy(null);
    if (result !== null && result.ok) {
      saveCosmetic(item.type, item.id);
      setMessage(`已装备「${item.name}」`);
      await load();
    } else {
      setMessage(reasonLabel(result?.ok === false ? result.reason : undefined));
    }
  };

  const unequip = async (item: ShopItem): Promise<void> => {
    setBusy(item.id);
    const result = await equipItem(item.type, null);
    setBusy(null);
    if (result !== null && result.ok) {
      saveCosmetic(item.type, null);
      setMessage(`已卸下「${item.name}」`);
      await load();
    }
  };

  return (
    <section className="shop">
      <button type="button" className="ghost" onClick={onBack}>
        ← 返回游戏库
      </button>

      <header className="shop__head">
        <div>
          <p className="kicker">Arcade Shop</p>
          <h1>商店</h1>
          <p className="lede">用街机币兑换头像框与主题，只卖外观，不影响成绩。</p>
        </div>
        <div className="shop__side">
          <span className="shop__balance">{shop?.balance ?? 0} 币</span>
          <button type="button" onClick={onPassport}>
            护照
          </button>
        </div>
      </header>

      {!enabled ? (
        <p className="leaderboard__hint">账号未配置（本地模式），商店暂不可用。</p>
      ) : loading || state === "loading" ? (
        <p className="leaderboard__hint">加载中…</p>
      ) : state === "error" || shop === null ? (
        <p className="leaderboard__hint">
          商店暂不可用，请确认 `npm run dev:api` 已启动并已登录。
        </p>
      ) : (
        <>
          {message !== null && <p className="passport__message">{message}</p>}
          <div className="item-grid">
            {shop.items.map((item) => (
              <article
                key={item.id}
                className={`item-card ${item.equipped ? "item-card--equipped" : ""}`}
              >
                <div className="item-card__preview">
                  {item.type === "frame" ? "◯" : item.type === "theme" ? "◆" : "▣"}
                </div>
                <div className="item-card__title">
                  <strong>{item.name}</strong>
                  <span>{TYPE_LABEL[item.type]}</span>
                </div>
                <p>{item.description}</p>
                <div className="item-card__price">
                  {item.owned ? (item.equipped ? "已装备" : "已拥有") : `${item.price} 币`}
                </div>
                <div className="item-card__actions">
                  {!item.owned ? (
                    <button
                      type="button"
                      className="primary"
                      disabled={busy === item.id || shop.balance < item.price}
                      onClick={() => void buy(item)}
                    >
                      {busy === item.id ? "购买中…" : "购买"}
                    </button>
                  ) : item.equipped ? (
                    <button type="button" onClick={() => void unequip(item)}>
                      卸下
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="primary"
                      disabled={busy === item.id}
                      onClick={() => void equip(item)}
                    >
                      装备
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
