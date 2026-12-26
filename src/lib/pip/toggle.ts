import { toggleNativePip } from "../native";
import { getSite } from "../sites";
import { showNotice } from "./notice";
import { closeCaptionedPip, openCaptionedPip } from "./window";

/** Toolbar click and keyboard shortcut. */
export async function togglePip(): Promise<void> {
  const site = window === window.top ? getSite(location.hostname) : undefined;
  if (!site) return toggleNativePip();
  if (closeCaptionedPip()) return;
  if (document.pictureInPictureElement) return document.exitPictureInPicture();

  const video = site.findVideo(document);
  if (!video) {
    showNotice("No video is playing on this page.");
    return;
  }
  await openCaptionedPip(site, video);
}
