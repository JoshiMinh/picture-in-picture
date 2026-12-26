/** happy-dom has no layout, so pretend everything without [hidden] is on screen. */
export function fakeLayout(): void {
  const rect = { width: 640, height: 360 };
  Element.prototype.getClientRects = function () {
    return (this.closest("[hidden]") ? [] : [rect]) as unknown as DOMRectList;
  };
  Element.prototype.getBoundingClientRect = () => rect as DOMRect;
  Element.prototype.checkVisibility = () => true;
}

export function fakeVideo(doc: Document = document, props: Record<string, unknown> = {}) {
  const video = doc.createElement("video");
  const values: Record<string, unknown> = {
    readyState: 4,
    paused: false,
    ended: false,
    error: null,
    duration: 100,
    videoWidth: 1280,
    videoHeight: 720,
    disablePictureInPicture: false,
    ...props,
  };
  for (const [key, value] of Object.entries(values)) {
    Object.defineProperty(video, key, { value, writable: true, configurable: true });
  }
  return video;
}
