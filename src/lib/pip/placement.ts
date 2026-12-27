// Where the window was last, so it reopens there. Chrome would only remember it
// for this tab, and would bring back the old video's shape with it.
import { browser } from "wxt/browser";
import type { Bounds, MoveMessage } from "./drag";

const KEY = "pipBounds";

function boundsOf(pip: Window): Bounds {
  return { left: pip.screenX, top: pip.screenY, width: pip.outerWidth, height: pip.outerHeight };
}

/** Moves a new window back to where the last one was. */
export async function restorePlacement(pip: Window): Promise<void> {
  try {
    const { [KEY]: saved } = await browser.storage.local.get(KEY);
    if (!saved) return;
    const to = saved as Bounds;
    const message: MoveMessage = { type: "pip-move", drag: Date.now(), from: boundsOf(pip), ...to };
    await browser.runtime.sendMessage(message);
  } catch {
    // The window stays where Chrome put it.
  }
}

/** Returns a function that saves the window's bounds when they have changed. */
export function placementSaver(pip: Window): () => void {
  let last = "";
  return () => {
    const bounds = boundsOf(pip);
    const next = JSON.stringify(bounds);
    // A closing window can report no size at all.
    if (!bounds.width || !bounds.height || next === last) return;
    last = next;
    browser.storage.local.set({ [KEY]: bounds })?.catch(() => {});
  };
}
