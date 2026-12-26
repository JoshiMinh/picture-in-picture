function area(video: HTMLVideoElement): number {
  const rect = video.getClientRects()[0];
  return rect ? rect.width * rect.height : 0;
}

/** Largest loaded video that allows native picture-in-picture. */
export function findNativeVideo(doc: Document): HTMLVideoElement | undefined {
  return Array.from(doc.querySelectorAll("video"))
    .filter((video) => video.readyState !== 0 && !video.disablePictureInPicture)
    .sort((a, b) => area(b) - area(a))[0];
}

/** Visible loaded video, preferring one that is playing. */
export function findVisibleVideo(doc: Document): HTMLVideoElement | undefined {
  return Array.from(doc.querySelectorAll("video"))
    .filter((video) => video.readyState > 0 && area(video) > 0)
    .sort((a, b) => Number(a.paused) - Number(b.paused) || area(b) - area(a))[0];
}
