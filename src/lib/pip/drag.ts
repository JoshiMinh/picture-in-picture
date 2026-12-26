// Drag the window by its picture. Chrome blocks moveTo() in PiP windows, so
// the background script moves it with the windows API.
import { browser } from "wxt/browser";

const THRESHOLD = 4;

export interface Bounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MoveMessage {
  type: "pip-move";
  drag: number;
  /** Where the window was when the drag began, to find it among all windows. */
  from: Bounds;
  left: number;
  top: number;
  /** Set to resize; otherwise the size is left as it is. */
  width?: number;
  height?: number;
}

type Candidate = Partial<Bounds> & { id?: number; alwaysOnTop?: boolean };

/** The always-on-top window closest to where the page says it is. */
export function pickPipWindow<T extends Candidate>(windows: T[], from: Bounds): T | undefined {
  const distance = (w: T) =>
    (["left", "top", "width", "height"] as const).reduce(
      (sum, key) => sum + Math.abs((w[key] ?? Infinity) - from[key]),
      0,
    );
  return windows.filter((w) => w.alwaysOnTop).sort((a, b) => distance(a) - distance(b))[0];
}

export function enableDrag(pip: Window): void {
  const doc = pip.document;
  let start: { x: number; y: number; from: Bounds; id: number; moved: boolean } | undefined;
  let pending: MoveMessage | undefined;
  let sending = false;
  let dragged = false;

  // One message in flight at a time; only the latest position matters.
  async function flush(): Promise<void> {
    if (sending) return;
    sending = true;
    while (pending) {
      const message = pending;
      pending = undefined;
      await browser.runtime.sendMessage(message)?.catch(() => {});
    }
    sending = false;
  }

  doc.addEventListener("pointerdown", (event) => {
    dragged = false;
    const target = event.target as Element;
    if (event.button !== 0 || target.closest("button, input, .panel")) return;
    start = {
      x: event.screenX,
      y: event.screenY,
      from: { left: pip.screenX, top: pip.screenY, width: pip.outerWidth, height: pip.outerHeight },
      id: Date.now(),
      moved: false,
    };
    target.setPointerCapture?.(event.pointerId);
  });

  doc.addEventListener("pointermove", (event) => {
    if (!start || !(event.buttons & 1)) return;
    const dx = event.screenX - start.x;
    const dy = event.screenY - start.y;
    if (!start.moved && Math.hypot(dx, dy) < THRESHOLD) return;
    start.moved = dragged = true;
    pending = {
      type: "pip-move",
      drag: start.id,
      from: start.from,
      left: Math.round(start.from.left + dx),
      top: Math.round(start.from.top + dy),
    };
    flush();
  });

  const end = () => (start = undefined);
  doc.addEventListener("pointerup", end);
  doc.addEventListener("pointercancel", end);
  // A drag must not also count as a click (which would pause the video).
  doc.addEventListener(
    "click",
    (event) => {
      if (!dragged) return;
      dragged = false;
      event.stopPropagation();
    },
    true,
  );
}
