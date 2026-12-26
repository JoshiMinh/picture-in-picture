import type { PlayerControls, SiteAction } from "./types";

/** Controls that work on a plain HTML5 video element. */
export const html5Controls: PlayerControls = {
  canSeek: () => true,
  seek(video, seconds) {
    const max = Number.isFinite(video.duration) ? video.duration : seconds;
    video.currentTime = Math.min(Math.max(seconds, 0), max);
  },
  play(video) {
    video.play().catch(() => {});
  },
  pause(video) {
    video.pause();
  },
};

export function isVisible(element: Element): boolean {
  return (
    element.getClientRects().length > 0 &&
    (element.checkVisibility?.({ visibilityProperty: true }) ?? true)
  );
}

/** A button on the page that can be mirrored into the PiP window. */
export function pageButton(
  doc: Document,
  selector: string,
  id: SiteAction["id"],
  label: string,
): SiteAction | undefined {
  const button = Array.from(doc.querySelectorAll<HTMLElement>(selector)).find(isVisible);
  return button && { id, label, run: () => button.click() };
}
