// Runs in the extension's isolated world in the top frame.
(async function () {
  const support = globalThis.pipCaptionSupport;
  const site = support.getSite(location.hostname);
  if (!site) return;

  function showFallback(video, message) {
    document.getElementById("__extension_pip_notice")?.remove();
    const host = document.createElement("div");
    host.id = "__extension_pip_notice";
    host.style.cssText = "position:fixed;right:20px;top:20px;z-index:2147483647";
    const shadow = host.attachShadow({ mode: "closed" });
    const box = document.createElement("div");
    box.style.cssText = "background:#202124;color:white;padding:14px;border-radius:8px;font:14px/1.4 system-ui;max-width:300px;box-shadow:0 2px 12px #0006";
    const label = document.createElement("div");
    label.textContent = message;
    box.append(label);
    if (video && !video.disablePictureInPicture && video.requestPictureInPicture) {
      const button = document.createElement("button");
      button.textContent = "Open PiP without subtitles";
      button.style.cssText = "margin:10px 8px 0 0;cursor:pointer";
      button.addEventListener("click", async () => {
        try {
          await video.requestPictureInPicture();
          host.remove();
        } catch {
          label.textContent = "The browser also blocked native PiP for this video.";
          button.remove();
        }
      });
      box.append(button);
    }
    const close = document.createElement("button");
    close.textContent = "Dismiss";
    close.style.cssText = "margin:10px 0 0;cursor:pointer";
    close.addEventListener("click", () => host.remove());
    box.append(close);
    shadow.append(box);
    document.documentElement.append(host);
    setTimeout(() => host.remove(), 20000);
  }

  if (globalThis.__extensionCaptionWindow && !globalThis.__extensionCaptionWindow.closed) {
    globalThis.__extensionCaptionWindow.close();
    return;
  }
  if (document.pictureInPictureElement) {
    try { await document.exitPictureInPicture(); } catch {}
    return;
  }
  const video = support.selectVideo(document.querySelectorAll("video"));
  if (!video) {
    showFallback(null, "No visible video is ready for picture-in-picture.");
    return;
  }
  if (!window.documentPictureInPicture?.requestWindow) {
    showFallback(video, "Captioned PiP is unavailable in this browser or on this page.");
    return;
  }

  let pip;
  let placeholder;
  let timer;
  let restored = false;
  const originalStyle = video.getAttribute("style");
  const originalControls = video.controls;
  const originalUrl = location.href;
  function restore() {
    if (restored) return;
    restored = true;
    clearInterval(timer);
    window.removeEventListener("pagehide", closeWindow);
    if (placeholder?.parentNode) {
      placeholder.replaceWith(video);
      if (originalStyle === null) video.removeAttribute("style");
      else video.setAttribute("style", originalStyle);
      video.controls = originalControls;
    }
    if (globalThis.__extensionCaptionWindow === pip) delete globalThis.__extensionCaptionWindow;
  }
  function closeWindow() {
    restore();
    if (pip && !pip.closed) pip.close();
  }
  try {
    const rect = video.getBoundingClientRect();
    // Request immediately while the extension click still supplies user activation.
    pip = await window.documentPictureInPicture.requestWindow({
      width: Math.round(Math.max(320, Math.min(rect.width, 960))),
      height: Math.round(Math.max(180, Math.min(rect.height, 540))),
    });
    globalThis.__extensionCaptionWindow = pip;
    pip.addEventListener("pagehide", restore, { once: true });
    window.addEventListener("pagehide", closeWindow, { once: true });
    if (!video.isConnected) throw new Error("Video was replaced");
    placeholder = document.createComment("Picture-in-picture video");
    video.before(placeholder);
    const pipDoc = pip.document;
    pipDoc.title = "Captioned picture-in-picture";
    const style = pipDoc.createElement("style");
    style.textContent = `
      html, body { margin:0; width:100%; height:100%; background:#000; overflow:hidden; }
      video { width:100% !important; height:100% !important; object-fit:contain !important; }
      #captions { position:absolute; bottom:12%; left:5%; right:5%; text-align:center;
        pointer-events:none; color:white; font:600 clamp(16px, 4vw, 36px)/1.3 system-ui;
        white-space:pre-line; text-shadow:0 1px 3px #000; }
      #captions span { background:rgba(0,0,0,.8); box-decoration-break:clone;
        -webkit-box-decoration-break:clone; padding:2px 5px; }
      #native { position:absolute; top:8px; right:8px; font:12px system-ui;
        color:white; background:#222c; border:1px solid #aaa; border-radius:4px; padding:5px; }
    `;
    pipDoc.head.append(style);
    const captions = pipDoc.createElement("div");
    captions.id = "captions";
    const text = pipDoc.createElement("span");
    captions.append(text);
    const native = pipDoc.createElement("button");
    native.id = "native";
    native.textContent = "Native PiP";
    native.title = "Switch to native PiP without subtitles";
    native.disabled = video.disablePictureInPicture || !video.requestPictureInPicture;
    native.addEventListener("click", () => {
      closeWindow();
      video.requestPictureInPicture().catch(() => {
        showFallback(video, "The browser blocked native PiP for this video.");
      });
    });
    video.controls = true;
    video.removeAttribute("style");
    pipDoc.body.append(video, captions, native);
    function refresh() {
      if (location.href !== originalUrl || !placeholder.isConnected || video.error) {
        closeWindow();
        return;
      }
      const next = support.readCaption(document, site);
      if (text.textContent !== next) text.textContent = next;
      captions.hidden = !next;
    }
    refresh();
    if (!restored) timer = setInterval(refresh, 100);
  } catch {
    closeWindow();
    showFallback(video, "Captioned PiP could not start. This video or browser may restrict it.");
  }
})();
