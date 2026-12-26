// Copyright 2025 Google LLC
// SPDX-License-Identifier: Apache-2.0
import { defineContentScript } from "wxt/utils/define-content-script";
import { onAutoPip } from "../lib/auto-pip";
import { openCaptionedPip } from "../lib/pip/window";
import { getSite } from "../lib/sites";
import { findNativeVideo } from "../lib/video";

// Registered by the background script only while automatic PiP is on.
export default defineContentScript({
  matches: ["*://*.youtube.com/*", "*://*.netflix.com/*"],
  registration: "runtime",
  runAt: "document_start",
  main() {
    onAutoPip(() => {
      const site = getSite(location.hostname);
      if (!site) {
        findNativeVideo(document)?.requestPictureInPicture().catch(() => {});
        return;
      }
      const video = site.findVideo(document);
      if (video && !video.paused) openCaptionedPip(site, video, { auto: true });
    });
  },
});
