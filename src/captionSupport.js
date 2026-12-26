// Caption readers use rendered player text and never request subtitle files.
// Keep selectors isolated here because streaming sites change their markup.
(function (root) {
  function getSite(hostname) {
    if (hostname === "youtube.com" || hostname.endsWith(".youtube.com")) return "youtube";
    if (hostname === "netflix.com" || hostname.endsWith(".netflix.com")) return "netflix";
    return null;
  }

  function joinCaptionText(parts) {
    return parts.map((part) => part.replace(/\s+/g, " ").trim()).filter(Boolean).join(" ");
  }

  function readCaption(doc, site) {
    const selectors = {
      youtube: ".ytp-caption-segment",
      netflix: ".player-timedtext-text-container",
    };
    const selector = selectors[site];
    if (selector) {
      const parts = Array.from(doc.querySelectorAll(selector))
        .filter((element) => element.getClientRects().length > 0 &&
          (!element.checkVisibility || element.checkVisibility({ checkVisibilityCSS: true })))
        .map((element) => element.textContent || "");
      return joinCaptionText(parts);
    }
    // Native text tracks render on the video itself in the PiP document.
    return "";
  }

  function selectVideo(videos) {
    return Array.from(videos)
      .filter((video) => video.readyState > 0 && video.getBoundingClientRect().width > 0 &&
        video.getBoundingClientRect().height > 0)
      .sort((a, b) => {
        const ar = a.getBoundingClientRect();
        const br = b.getBoundingClientRect();
        return Number(a.paused) - Number(b.paused) || br.width * br.height - ar.width * ar.height;
      })[0];
  }

  const api = { getSite, joinCaptionText, readCaption, selectVideo };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.pipCaptionSupport = api;
})(globalThis);
