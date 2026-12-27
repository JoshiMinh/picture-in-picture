import { defineContentScript } from "wxt/utils/define-content-script";
import { onAutoPip } from "../lib/auto-pip";
import { requestNative } from "../lib/native";
import { findNativeVideo } from "../lib/video";

// Loads on every other website, so it stays small.
export default defineContentScript({
  matches: ["<all_urls>"],
  registration: "runtime",
  runAt: "document_start",
  main() {
    onAutoPip(() => {
      const video = findNativeVideo(document);
      if (video) requestNative(video).catch(() => {});
    });
  },
});
