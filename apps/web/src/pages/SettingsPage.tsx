import { useEffect, useState } from "react";

import { ACTIONS, type ActionName } from "@arcade/shared";

import { useGamepadStatus } from "../lib/gamepad";
import { useDisplaySettings } from "../lib/displaySettings";
import {
  DEFAULT_INPUT_SETTINGS,
  PRESET_LABEL,
  fetchInputSettings,
  saveInputSettings,
  type GamepadPreset,
  type InputSettings,
} from "../lib/inputSettings";

export interface SettingsPageProps {
  onBack: () => void;
}

type LoadState = "loading" | "ready";

export function SettingsPage({ onBack }: SettingsPageProps) {
  const gamepad = useGamepadStatus();
  const { settings: display, update: updateDisplay } = useDisplaySettings();
  const [settings, setSettings] = useState<InputSettings>(DEFAULT_INPUT_SETTINGS);
  const [state, setState] = useState<LoadState>("loading");
  const [rebinding, setRebinding] = useState<ActionName | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchInputSettings().then((next) => {
      if (!cancelled) {
        setSettings(next);
        setState("ready");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (rebinding === null) {
      return;
    }

    const onKey = (event: KeyboardEvent): void => {
      event.preventDefault();
      if (event.code !== "Escape") {
        setSettings((prev) => ({
          ...prev,
          keys: { ...prev.keys, [rebinding]: [event.code] },
        }));
      }
      setRebinding(null);
    };

    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [rebinding]);

  const save = async (): Promise<void> => {
    setSaving(true);
    const result = await saveInputSettings(settings);
    setSaving(false);
    setMessage(
      result.synced
        ? "已保存并同步到云端"
        : "已保存到本地（未登录或 API 未连接）",
    );
  };

  return (
    <section className="settings-page">
      <button type="button" className="ghost" onClick={onBack}>
        ← 返回游戏库
      </button>

      <header className="settings-head">
        <p className="kicker">Input Settings</p>
        <h1>输入设置</h1>
        <p className="lede">
          手柄预设、死区、震动与键位自定义；登录后会自动云同步。
        </p>
      </header>

      {state === "loading" ? (
        <p className="leaderboard__hint">加载中…</p>
      ) : (
        <>
          <section className="settings-card">
            <h2>手柄</h2>
            <p className="settings-status">
              {!gamepad.supported
                ? "当前浏览器不支持 Gamepad API"
                : gamepad.connected > 0
                  ? `已连接 ${gamepad.connected} 个手柄`
                  : "未检测到手柄 · 连接后按任意键"}
            </p>
            {gamepad.ids.length > 0 && (
              <ul className="settings-pads">
                {gamepad.ids.map((id) => (
                  <li key={id}>{id}</li>
                ))}
              </ul>
            )}

            <label className="settings-field">
              手柄预设
              <select
                value={settings.preset}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    preset: event.target.value as GamepadPreset,
                  })
                }
              >
                {(["xbox", "playstation", "generic"] as const).map((preset) => (
                  <option key={preset} value={preset}>
                    {PRESET_LABEL[preset]}
                  </option>
                ))}
              </select>
            </label>

            <label className="settings-field">
              摇杆死区 {settings.deadzone.toFixed(2)}
              <input
                type="range"
                min="0.05"
                max="0.6"
                step="0.05"
                value={settings.deadzone}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    deadzone: Number(event.target.value),
                  })
                }
              />
            </label>

            <label className="settings-field">
              震动强度 {Math.round(settings.rumble * 100)}%
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={settings.rumble}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    rumble: Number(event.target.value),
                  })
                }
              />
            </label>
          </section>

          <section className="settings-card">
            <h2>键位</h2>
            <ul className="bindings">
              {ACTIONS.map((action) => (
                <li key={action}>
                  <span className="bindings__action">{action}</span>
                  <code>{settings.keys[action]?.join(" / ") ?? "未绑定"}</code>
                  <button
                    type="button"
                    onClick={() => setRebinding(action)}
                    disabled={rebinding !== null && rebinding !== action}
                  >
                    {rebinding === action ? "按下新键…" : "重绑"}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <div className="settings-actions">
            <button
              type="button"
              className="primary"
              onClick={() => void save()}
              disabled={saving}
            >
              {saving ? "保存中…" : "保存设置"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSettings(DEFAULT_INPUT_SETTINGS);
                setMessage("已恢复默认，点击保存生效");
              }}
            >
              恢复默认
            </button>
            {rebinding !== null && (
              <button type="button" onClick={() => setRebinding(null)}>
                取消重绑
              </button>
            )}
          </div>

          {message !== null && <p className="passport__message">{message}</p>}

          <section className="settings-card">
            <h2>显示与无障碍</h2>
            <div className="settings-toggles">
              <label>
                <input
                  type="checkbox"
                  checked={display.reducedMotion}
                  onChange={(event) =>
                    updateDisplay({ reducedMotion: event.target.checked })
                  }
                />
                减少动态效果
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={display.highContrast}
                  onChange={(event) =>
                    updateDisplay({ highContrast: event.target.checked })
                  }
                />
                高对比度
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={display.largeText}
                  onChange={(event) =>
                    updateDisplay({ largeText: event.target.checked })
                  }
                />
                大字号
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={display.tvMode}
                  onChange={(event) =>
                    updateDisplay({ tvMode: event.target.checked })
                  }
                />
                电视 / 大屏模式
              </label>
            </div>
            <p className="settings-status">
              手柄导航：方向键移动焦点 · A 确认 · B 返回。
            </p>
          </section>

          <section className="settings-card">
            <h2>兼容性提示</h2>
            <ul className="settings-notes">
              <li>推荐 Chrome / Edge；Safari 与 iOS 对手柄支持有限。</li>
              <li>动作游戏建议有线或 2.4G；蓝牙延迟可能影响手感。</li>
              <li>连接后按任意按键，浏览器才会暴露手柄。</li>
              <li>未检测到手柄时自动回退键鼠 / 触屏。</li>
            </ul>
          </section>
        </>
      )}
    </section>
  );
}
