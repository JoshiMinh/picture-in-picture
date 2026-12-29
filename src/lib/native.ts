// Copyright 2018 Google LLC
// SPDX-License-Identifier: Apache-2.0
import { withCaptions, type CaptionSource } from "./mirror";
import { findNativeVideo } from "./video";

const ACTIVE = "__pip__";

type Find = (doc: Document) => HTMLVideoElement | undefined;

export function isNativeActive(): boolean {
  return !!document.querySelector(`[${ACTIVE}]`);
}

export async function requestNative(
  video: HTMLVideoElement,
  captions?: CaptionSource,
  find: Find = findNativeVideo,
): Promise<void> {
  const shown = await withCaptions(video, captions);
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
  // Sites that swap their main video keep PiP on the new one.
  new ResizeObserver((_, observer) => {
    if (!isNativeActive()) return observer.disconnect();
    const next = find(document);
    if (next && !next.hasAttribute(ACTIVE)) {
      observer.disconnect();
      requestNative(next, captions, find).catch(() => {});
    }
  }).observe(video);
}

export async function toggleNativePip(): Promise<void> {
  const video = findNativeVideo(document);
  if (!video) return;
  if (video.hasAttribute(ACTIVE)) await document.exitPictureInPicture();
  else await requestNative(video);
}
