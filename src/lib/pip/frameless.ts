// Frameless mode: Chrome's standard PiP window has no permanent bar, so a
// subtitled copy of the video goes there instead of the captioned window.
import { browser } from "wxt/browser";
import { requestNative } from "../native";
import type { SiteAdapter } from "../sites/types";
import { loadPrefs, readPrefs, type CaptionPrefs } from "./prefs";

/** YouTube only: protected video, as on Netflix, cannot be copied. */
export function useFrameless(site: SiteAdapter, prefs: CaptionPrefs): boolean {
  return site.id === "youtube" && prefs.frameless && !!document.pictureInPictureEnabled;
}

export async function openFramelessPip(site: SiteAdapter, video: HTMLVideoElement): Promise<void> {
  const prefs = await loadPrefs();
  await requestNative(
    video,
    {
      layers: site.captionLayer,
      read: (doc) => site.readCaption(doc),
      style: () => prefs,
      skip: () => prefs.skip,
      // Changes made in the settings window apply to the open window.
      watch() {
        const apply: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes) => {
          if (changes.captionPrefs) Object.assign(prefs, readPrefs(changes.captionPrefs.newValue));
        };
        browser.storage.onChanged?.addListener(apply);
        return () => browser.storage.onChanged?.removeListener(apply);
      },
    },
    site.findVideo,
  );
}
