import { useEffect } from "react";

import { pickDirectionalIndex, type FocusDirection } from "./focusNavigation";

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusable(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) =>
      element.getClientRects().length > 0 &&
      element.getAttribute("aria-hidden") !== "true",
  );
}

function moveFocus(direction: FocusDirection): void {
  const elements = getFocusable();
  if (elements.length === 0) {
    return;
  }
  const active =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const index = active === null ? -1 : elements.indexOf(active);
  if (active === null || index < 0) {
    elements[0]?.focus();
    return;
  }
  const currentRect = active.getBoundingClientRect();
  const candidates = elements
    .filter((element) => element !== active)
    .map((element) => element.getBoundingClientRect());
  const target = pickDirectionalIndex(currentRect, candidates, direction);
  if (target >= 0) {
    elements[target + (target >= index ? 1 : 0)]?.focus();
  }
}

/** 全站手柄焦点导航：方向键移动，A 确认，B 返回。 */
export function useGamepadNavigation(enabled = true): void {
  useEffect(() => {
    if (!enabled || typeof navigator.getGamepads !== "function") {
      return;
    }

    let frame = 0;
    let last: Gamepad | null = null;
    let lockedAxis = "";

    const poll = (): void => {
      const pads = Array.from(navigator.getGamepads()).filter(
        (pad): pad is Gamepad => pad !== null,
      );
      const pad = pads[0] ?? null;

      if (pad === null) {
        last = null;
        document.body.classList.remove("gamepad-nav");
        frame = window.requestAnimationFrame(poll);
        return;
      }
      document.body.classList.add("gamepad-nav");

      if (document.activeElement?.tagName === "IFRAME") {
        last = pad;
        frame = window.requestAnimationFrame(poll);
        return;
      }

      const button = (index: number): boolean => pad.buttons[index]?.pressed === true;
      const axis = (index: number): number => pad.axes[index] ?? 0;

      const rising = (index: number): boolean =>
        button(index) && !(last?.buttons[index]?.pressed === true);

      if (rising(12)) {
        moveFocus("up");
      } else if (rising(13)) {
        moveFocus("down");
      } else if (rising(14)) {
        moveFocus("left");
      } else if (rising(15)) {
        moveFocus("right");
      }

      if (rising(0)) {
        const active = document.activeElement;
        if (active instanceof HTMLElement) {
          active.click();
        }
      }
      if (rising(1)) {
        window.history.back();
      }

      const horizontal = axis(0);
      const vertical = axis(1);
      let direction: FocusDirection | null = null;
      if (Math.abs(horizontal) > 0.6 || Math.abs(vertical) > 0.6) {
        direction =
          Math.abs(horizontal) >= Math.abs(vertical)
            ? horizontal > 0
              ? "right"
              : "left"
            : vertical > 0
              ? "down"
              : "up";
      }
      if (direction === null) {
        lockedAxis = "";
      } else if (lockedAxis === "") {
        lockedAxis = direction;
        moveFocus(direction);
      }

      last = pad;
      frame = window.requestAnimationFrame(poll);
    };

    frame = window.requestAnimationFrame(poll);
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.classList.remove("gamepad-nav");
    };
  }, [enabled]);
}
