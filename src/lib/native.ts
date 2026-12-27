// Copyright 2018 Google LLC
// SPDX-License-Identifier: Apache-2.0
import { withCaptions } from "./mirror";
import { findNativeVideo } from "./video";

const ACTIVE = "__pip__";

export async function requestNative(video: HTMLVideoElement): Promise<void> {
  const shown = await withCaptions(video);
  try {
    await shown.requestPictureInPicture();
  } catch (error) {
    // A copy that never opened still has to be shut down.
    if (shown !== video) shown.dispatchEvent(new Event("leavepictureinpicture"));
    throw error;
  }
  video.setAttribute(ACTIVE, "true");
  shown.addEventListener("leavepictureinpicture", () => video.removeAttribute(ACTIVE), {
    once: true,
  });
  new ResizeObserver(followLargestVideo).observe(video);
}

// Sites that swap their main video keep PiP on the new one.
function followLargestVideo(entries: ResizeObserverEntry[], observer: ResizeObserver): void {
  const observed = entries[0]!.target;
  if (!document.querySelector(`[${ACTIVE}]`)) {
    observer.unobserve(observed);
    return;
  }
  const video = findNativeVideo(document);
  if (video && !video.hasAttribute(ACTIVE)) {
    observer.unobserve(observed);
    requestNative(video).catch(() => {});
  }
}

export async function toggleNativePip(): Promise<void> {
  const video = findNativeVideo(document);
  if (!video) return;
  if (video.hasAttribute(ACTIVE)) await document.exitPictureInPicture();
  else await requestNative(video);
}
