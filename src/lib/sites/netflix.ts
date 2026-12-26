import { findVisibleVideo } from "../video";
import { CAPTIONS_ATTRIBUTE, readTracks, READY_ATTRIBUTE, sendBridge } from "./bridge";
import { html5Controls, isVisible, pageButton } from "./generic";
import type { SiteAction, SiteAdapter } from "./types";

function lineText(node: Node): string {
  if (node.nodeName === "BR") return "\n";
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  return Array.from(node.childNodes, lineText).join("");
}

function bridgeReady(doc: Document): boolean {
  sendBridge(doc, { type: "probe" });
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
    sendBridge(doc, { type: "enableCaptions", language: navigator.language });
  },

  tracks: readTracks,
  setTrack(doc, id) {
    sendBridge(doc, { type: "setTrack", id });
  },

  next(doc) {
    sendBridge(doc, { type: "next" });
  },
  previous(doc) {
    sendBridge(doc, { type: "previous" });
  },

  // Setting video.currentTime crashes the Netflix player, so seeking is only
  // offered when the player API is there.
  canSeek: bridgeReady,
  seek(_video, seconds) {
    sendBridge(document, { type: "seek", seconds: Math.max(seconds, 0) });
  },
  play(video) {
    if (bridgeReady(document)) sendBridge(document, { type: "play" });
    else html5Controls.play(video);
  },
  pause(video) {
    if (bridgeReady(document)) sendBridge(document, { type: "pause" });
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
    ].filter((action): action is SiteAction => !!action);
  },
};
