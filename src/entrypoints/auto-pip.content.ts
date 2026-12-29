// Copyright 2025 Google LLC
// SPDX-License-Identifier: Apache-2.0
import { defineContentScript } from "wxt/utils/define-content-script";
import { browser } from "wxt/browser";
import { onAutoPip } from "../lib/auto-pip";
import { isNativeActive } from "../lib/native";
import { openFramelessPip, useFrameless } from "../lib/pip/frameless";
import { defaultPrefs, loadPrefs, readPrefs } from "../lib/pip/prefs";
import { openCaptionedPip } from "../lib/pip/window";
import { getSite } from "../lib/sites";
import { findNativeVideo } from "../lib/video";

// Registered by the background script only while automatic PiP is on.
export default defineContentScript({
  matches: ["*://*.youtube.com/*", "*://*.netflix.com/*"],
  registration: "runtime",
  runAt: "document_start",
  main() {
    // Read ahead, so that opening does not have to wait for storage.
    let prefs = defaultPrefs;
    loadPrefs().then((saved) => (prefs = saved));
    browser.storage.onChanged?.addListener((changes) => {
      if (changes.captionPrefs) prefs = readPrefs(changes.captionPrefs.newValue);
    });

    onAutoPip(() => {
      const site = getSite(location.hostname);
      if (!site) {
        findNativeVideo(document)?.requestPictureInPicture().catch(() => {});
        return;
      }
      const video = site.findVideo(document);
      if (!video || video.paused || isNativeActive()) return;
      // Chrome closes a standard window itself when the user comes back.
      if (useFrameless(site, prefs)) openFramelessPip(site, video).catch(() => {});
      else openCaptionedPip(site, video, { auto: true });
    });
  },
});
