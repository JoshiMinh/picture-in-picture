// Copyright 2018 Google LLC
// SPDX-License-Identifier: Apache-2.0
import { findNativeVideo } from "./video";

const ACTIVE = "__pip__";

async function requestNative(video: HTMLVideoElement): Promise<void> {
  await video.requestPictureInPicture();
  video.setAttribute(ACTIVE, "true");
  video.addEventListener("leavepictureinpicture", () => video.removeAttribute(ACTIVE), {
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
