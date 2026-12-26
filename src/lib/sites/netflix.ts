import { findVisibleVideo } from "../video";
import { html5Controls, isVisible, pageButton } from "./generic";
import { CAPTIONS_ATTRIBUTE, READY_ATTRIBUTE, sendNetflix } from "./netflix-protocol";
import type { SiteAction, SiteAdapter } from "./types";

function lineText(node: Node): string {
  if (node.nodeName === "BR") return "\n";
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  return Array.from(node.childNodes, lineText).join("");
}

function bridgeReady(doc: Document): boolean {
  sendNetflix(doc, { type: "probe" });
  return doc.documentElement.hasAttribute(READY_ATTRIBUTE);
}

export const netflix: SiteAdapter = {
  id: "netflix",
  captionLayer: ".player-timedtext",

  // Only the watch page: browse pages autoplay previews we must not grab.
  findVideo: (doc) =>
    doc.location.pathname.startsWith("/watch") ? findVisibleVideo(doc) : undefined,

  readCaption(doc) {
    return Array.from(doc.querySelectorAll(".player-timedtext-text-container"))
      .filter(isVisible)
      .flatMap((container) => lineText(container).split("\n"))
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
  },

  captionsOn(doc) {
    if (!bridgeReady(doc)) return undefined;
    const state = doc.documentElement.getAttribute(CAPTIONS_ATTRIBUTE);
    return state === null ? undefined : state === "on";
  },

  enableCaptions(doc) {
    sendNetflix(doc, { type: "enableCaptions", language: navigator.language });
  },

  // Setting video.currentTime crashes the Netflix player, so seeking is only
  // offered when the player API is there.
  canSeek: bridgeReady,
  seek(_video, seconds) {
    sendNetflix(document, { type: "seek", seconds: Math.max(seconds, 0) });
  },
  play(video) {
    if (bridgeReady(document)) sendNetflix(document, { type: "play" });
    else html5Controls.play(video);
  },
  pause(video) {
    if (bridgeReady(document)) sendNetflix(document, { type: "pause" });
    else html5Controls.pause(video);
  },

  actions(doc) {
    return [
      pageButton(
        doc,
        '[data-uia="player-skip-intro"], [data-uia="player-skip-recap"]',
        "skip",
        "Skip intro",
      ),
      pageButton(
        doc,
        '[data-uia^="next-episode-seamless-button"], [data-uia="control-next"]',
        "next",
        "Next episode",
      ),
    ].filter((action): action is SiteAction => !!action);
  },
};
