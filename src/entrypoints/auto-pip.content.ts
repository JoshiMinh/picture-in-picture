// Copyright 2025 Google LLC
// SPDX-License-Identifier: Apache-2.0
import { defineContentScript } from "wxt/utils/define-content-script";
import { openCaptionedPip } from "../lib/pip/window";
import { getSite } from "../lib/sites";
import { findNativeVideo } from "../lib/video";

// Registered by the background script only while automatic PiP is on.
export default defineContentScript({
  matches: ["<all_urls>"],
  registration: "runtime",
  runAt: "document_start",
  main() {
    function enter(): void {
      const site = window === window.top ? getSite(location.hostname) : undefined;
      if (site) {
        const video = site.findVideo(document);
        if (video && !video.paused) openCaptionedPip(site, video, { auto: true });
        return;
      }
      findNativeVideo(document)?.requestPictureInPicture().catch(() => {});
    }

    function register(): void {
      try {
        navigator.mediaSession.setActionHandler("enterpictureinpicture" as MediaSessionAction, enter);
      } catch {
        // Browser without automatic picture-in-picture.
      }
    }

    register();
    // Sites set their own handlers when playback starts; take it back.
    document.addEventListener("play", register, true);
    document.addEventListener("playing", register, true);
  },
});
