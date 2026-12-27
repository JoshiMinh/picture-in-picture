// Runs in the page's world. YouTube's up and down arrows only animate a scroll,
// which does nothing in a background tab, so ask the Shorts controller to load
// the neighbour itself.

/** Moves one Short forward or back; restarts this one when there is none before. */
export function stepShort(doc: Document, step: 1 | -1): void {
  const host = doc.querySelector("ytd-shorts") as any;
  const shorts = host?.polymerController ?? host;
  const index: number = shorts?.index + step;
  const before: number = shorts?.shortsProcessedPrevSequence?.length ?? 0;
  const end: number = shorts?.shortsProcessedSequence?.length ?? 0;

  if (typeof shorts?.loadVideo === "function" && index >= -before && index < end) {
    shorts.loadVideo(index);
    // Or the next scroll event would load the old Short again.
    const list = doc.querySelector("#shorts-container");
    if (list && shorts.itemHeight) list.scrollTop = (index + before) * shorts.itemHeight + 16;
    return;
  }
  // Past what is loaded: the arrow still fetches more while the tab is visible.
  const arrow = doc.querySelector<HTMLElement>(
    `#navigation-button-${step > 0 ? "down" : "up"} button`,
  );
  // Through the player: the video element may be out in the PiP window.
  const player = doc.getElementById("shorts-player") as any;
  if (step < 0 && index < -before) player?.seekTo?.(0);
  else arrow?.click();
}
