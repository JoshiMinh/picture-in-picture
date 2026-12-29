import { isNativeActive, toggleNativePip } from "../native";
import { getSite } from "../sites";
import { openFramelessPip, useFrameless } from "./frameless";
import { showNotice } from "./notice";
import { loadPrefs } from "./prefs";
import { closeCaptionedPip, openCaptionedPip } from "./window";

/** Toolbar click and keyboard shortcut. */
export async function togglePip(): Promise<void> {
  const site = window === window.top ? getSite(location.hostname) : undefined;
  if (!site) return toggleNativePip();
  if (closeCaptionedPip()) return;
  // A frameless window shows a copy that is not on the page, so look for its mark.
  if (document.pictureInPictureElement || isNativeActive()) return document.exitPictureInPicture();

  const video = site.findVideo(document);
  if (!video) {
    showNotice("No video is playing on this page.");
    return;
  }
  // Reading a setting is quick enough to keep the click's user activation.
  if (useFrameless(site, await loadPrefs())) {
    await openFramelessPip(site, video).catch(() => {
      showNotice("Frameless picture-in-picture could not start for this video.", video);
    });
    return;
  }
  await openCaptionedPip(site, video);
}
