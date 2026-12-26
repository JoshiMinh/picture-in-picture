import { findVisibleVideo } from "../video";
import { html5Controls, isVisible, pageButton } from "./generic";
import type { SiteAction, SiteAdapter } from "./types";

function captionButton(doc: Document): HTMLElement | null {
  return doc.querySelector<HTMLElement>(".ytp-subtitles-button");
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

  actions(doc) {
    return [
      pageButton(
        doc,
        ".ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button",
        "skip",
        "Skip ad",
      ),
      pageButton(doc, ".ytp-next-button", "next", "Next video"),
    ].filter((action): action is SiteAction => !!action);
  },
};
