import { useEffect, useState } from "react";

export interface GamepadStatus {
  supported: boolean;
  connected: number;
  ids: string[];
}

function read(): GamepadStatus {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.getGamepads !== "function"
  ) {
    return { supported: false, connected: 0, ids: [] };
  }

  const pads = Array.from(navigator.getGamepads()).filter(
    (pad): pad is Gamepad => pad !== null && pad.connected,
  );

  return { supported: true, connected: pads.length, ids: pads.map((pad) => pad.id) };
}

/** 监听手柄连接/断开；部分浏览器首次按键后才暴露手柄，所以同时轮询。 */
export function useGamepadStatus(): GamepadStatus {
  const [status, setStatus] = useState<GamepadStatus>(read);

  useEffect(() => {
    const update = (): void => setStatus(read());
    window.addEventListener("gamepadconnected", update);
    window.addEventListener("gamepaddisconnected", update);
    const timer = window.setInterval(update, 2000);
    return () => {
      window.removeEventListener("gamepadconnected", update);
      window.removeEventListener("gamepaddisconnected", update);
      window.clearInterval(timer);
    };
  }, []);

  return status;
}
