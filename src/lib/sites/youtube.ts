import { findVisibleVideo } from "../video";
import { readTracks, sendBridge } from "./bridge";
import { html5Controls, isVisible, pageButton } from "./generic";
import type { SiteAction, SiteAdapter } from "./types";

function captionButton(doc: Document): HTMLElement | null {
  return doc.querySelector<HTMLElement>(".ytp-subtitles-button");
}

/** Shorts have no next or previous button in the player; the bridge moves them. */
function onShorts(doc: Document): boolean {
  return !!doc.location?.pathname.startsWith("/shorts/");
}

/** The video page before this one in this tab's history, if there is one. */
function previousWatchEntry(): boolean {
  const navigation = (window as any).navigation;
  const index: number | undefined = navigation?.currentEntry?.index;
  if (!index) return false;
  const url = navigation.entries()[index - 1]?.url;
  return !!url && new URL(url).pathname === "/watch";
}

export const youtube: SiteAdapter = {
  ...html5Controls,
  id: "youtube",
  findVideo: findVisibleVideo,
  captionLayer: ".ytp-caption-window-container",

  readCaption(doc) {
    const lines = new Map<Element, string[]>();
    for (const segment of doc.querySelectorAll(".ytp-caption-segment")) {
      if (!isVisible(segment)) continue;
      const line = segment.closest(".caption-visual-line, .caption-window") ?? segment;
      lines.set(line, [...(lines.get(line) ?? []), segment.textContent ?? ""]);
    }
    return Array.from(lines.values())
      .map((parts) => parts.join(" ").replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
  },

  captionsOn(doc) {
    const pressed = captionButton(doc)?.getAttribute("aria-pressed");
    return pressed == null ? undefined : pressed === "true";
  },

  enableCaptions(doc) {
    if (youtube.captionsOn(doc) === false) captionButton(doc)?.click();
  },

  tracks: readTracks,
  setTrack(doc, id) {
    youtube.enableCaptions(doc);
    sendBridge(doc, { type: "setTrack", id });
  },

  next(doc) {
    if (onShorts(doc)) sendBridge(doc, { type: "next" });
    else doc.querySelector<HTMLElement>(".ytp-next-button")?.click();
  },

  previous(doc, video) {
    if (onShorts(doc)) return sendBridge(doc, { type: "previous" });
    // Only playlists have a previous button.
    const button = doc.querySelector<HTMLElement>(".ytp-prev-button");
    if (button && isVisible(button)) button.click();
    else if (previousWatchEntry()) history.back();
    else video.currentTime = 0;
  },

  actions(doc) {
    return [
      pageButton(
        doc,
        ".ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button",
        "skip",
        "Skip ad",
      ),
    ].filter((action): action is SiteAction => !!action);
  },
};
