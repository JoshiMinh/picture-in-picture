import { browser } from "wxt/browser";
import type { SiteAdapter } from "../sites/types";
import { createCaptions } from "./captions";
import { createControls } from "./controls";
import { enableDrag, type MoveMessage } from "./drag";
import { createLineTracker } from "./lines";
import { showNotice } from "./notice";
import { placementSaver, restorePlacement } from "./placement";
import { defaultPrefs, loadPrefs, readPrefs, savePrefs } from "./prefs";
import { styles } from "./styles";

const TICK = 500;
// How long resizing must pause before the window takes the video's shape.
const SETTLE = 250;
// How long the site may take to mount a replacement player before we give up.
const LOST_GRACE = 5000;

// Shared between the injected script and the auto-PiP content script, which
// live in the same isolated world.
declare global {
  var __pipClose: (() => void) | undefined;
  var __pipOpening: boolean | undefined;
}

export function closeCaptionedPip(): boolean {
  if (!globalThis.__pipClose) return false;
  globalThis.__pipClose();
  return true;
}

export async function openCaptionedPip(
  site: SiteAdapter,
  video: HTMLVideoElement,
  { auto = false } = {},
): Promise<void> {
  if (globalThis.__pipClose || globalThis.__pipOpening) return;
  const api = (window as any).documentPictureInPicture;
  if (!api?.requestWindow) {
    if (!auto) showNotice("Captioned PiP is unavailable in this browser or on this page.", video);
    return;
  }

  globalThis.__pipOpening = true;
  let pip: Window;
  try {
    const rect = video.getBoundingClientRect();
    const width = Math.round(Math.max(320, Math.min(rect.width, 640)));
    // Request before any await, while the click still counts as user activation.
    pip = await api.requestWindow({
      width,
      height: Math.round(width / aspectRatio(video)),
      // Otherwise Chrome reopens at the last size, whatever shape that was.
      preferInitialWindowPlacement: true,
    });
  } catch {
    if (!auto) {
      showNotice("Captioned PiP could not start. This video or browser may restrict it.", video);
    }
    return;
  } finally {
    globalThis.__pipOpening = false;
  }

  try {
    mount(pip, site, video, auto);
  } catch {
    closeCaptionedPip();
    pip.close();
    showNotice("Captioned PiP could not start for this video.", video);
  }
}

function aspectRatio(video: HTMLVideoElement): number {
  return video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9;
}

/**
 * The window size, frame included, that matches the video and keeps about the
 * same area. Nothing when the window already has that shape.
 */
function fittedSize(pip: Window, video: HTMLVideoElement) {
  // Between two videos the shape is unknown; keep the window still.
  if (!video.videoWidth || !video.videoHeight) return;
  const { innerWidth, innerHeight, outerWidth, outerHeight } = pip;
  const ratio = aspectRatio(video);
  const width = Math.round(Math.sqrt(innerWidth * innerHeight * ratio));
  const height = Math.round(width / ratio);
  if (Math.abs(width - innerWidth) <= 4 && Math.abs(height - innerHeight) <= 4) return;
  return { width: width + outerWidth - innerWidth, height: height + outerHeight - innerHeight };
}

/**
 * Reshapes the window once resizing pauses. The page may only call resizeTo()
 * during a click, so the background script does it.
 */
function keepShape(pip: Window, getVideo: () => HTMLVideoElement): void {
  let timer: number | undefined;
  let asked = "";
  function fit(): void {
    const size = fittedSize(pip, getVideo());
    // Ask once per shape: Chrome may refuse sizes near the screen's limits.
    const shape = `${pip.innerWidth}x${pip.innerHeight}:${aspectRatio(getVideo())}`;
    if (!size || shape === asked) return;
    asked = shape;
    const from = {
      left: pip.screenX,
      top: pip.screenY,
      width: pip.outerWidth,
      height: pip.outerHeight,
    };
    const message: MoveMessage = {
      type: "pip-move",
      drag: Date.now(),
      from,
      left: from.left,
      top: from.top,
      ...size,
    };
    browser.runtime.sendMessage(message)?.catch(() => {});
  }
  function later(): void {
    pip.clearTimeout(timer);
    timer = pip.setTimeout(fit, SETTLE);
  }
  pip.addEventListener("resize", later);
  // A new episode or an ad can have another ratio. Video events do not bubble.
  pip.document.addEventListener("resize", later, true);
  pip.document.addEventListener("loadedmetadata", later, true);
  later();
}

/** Moves the video into the PiP window and returns how to put it back. */
function borrow(video: HTMLVideoElement, into: HTMLElement) {
  if (!video.isConnected) throw new Error("Video was replaced");
  const placeholder = document.createComment("Picture-in-picture video");
  const style = video.getAttribute("style");
  const controls = video.controls;
  const rate = video.playbackRate;
  video.before(placeholder);
  video.removeAttribute("style");
  video.controls = false;
  into.prepend(video);
  return {
    video,
    placeholder,
    giveBack(): void {
      // The site may have torn down its player; never put a stale video back.
      if (!placeholder.isConnected) {
        video.pause();
        video.remove();
        return;
      }
      placeholder.replaceWith(video);
      if (style === null) video.removeAttribute("style");
      else video.setAttribute("style", style);
      video.controls = controls;
      video.playbackRate = rate;
      // Lets the player lay the video out again.
      window.dispatchEvent(new Event("resize"));
    },
  };
}

function mount(pip: Window, site: SiteAdapter, video: HTMLVideoElement, auto: boolean): void {
  const doc = pip.document;
  doc.title = document.title || "Picture-in-picture";
  const style = doc.createElement("style");
  style.textContent = styles;
  doc.head.append(style);

  const prefs = { ...defaultPrefs };
  let borrowed: ReturnType<typeof borrow>;
  let lostSince: number | undefined;
  let closed = false;
  let queued = false;
  let savePlacement: (() => void) | undefined;
  let onStorage: Parameters<typeof browser.storage.onChanged.addListener>[0] | undefined;

  const captions = createCaptions(doc);
  const lines = createLineTracker();
  const controls = createControls({
    lines,
    window: pip,
    site,
    page: document,
    getVideo: () => borrowed.video,
    prefs,
    onPrefsChange() {
      savePrefs(prefs);
      renderCaptions();
    },
    openStyle() {
      browser.runtime.sendMessage({ type: "pip-settings" })?.catch(() => {});
    },
  });

  function renderCaptions(): void {
    queued = false;
    if (closed) return;
    const caption = site.readCaption(document);
    lines.record(caption, borrowed.video.currentTime);
    captions.render(caption, prefs);
  }

  // Players change their page constantly; only the subtitle layer matters here.
  const inLayer = (node: Node) =>
    !!(node.nodeType === 1 ? (node as Element) : node.parentElement)?.closest(site.captionLayer);
  const addsLayer = (node: Node) =>
    node.nodeType === 1 &&
    ((node as Element).matches(site.captionLayer) ||
      !!(node as Element).querySelector(site.captionLayer));

  // Mutation callbacks are not throttled in hidden tabs, unlike page timers.
  const observer = new MutationObserver((records) => {
    if (queued) return;
    const relevant = records.some(
      (record) => inLayer(record.target) || Array.from(record.addedNodes).some(addsLayer),
    );
    if (!relevant) return;
    queued = true;
    queueMicrotask(renderCaptions);
  });

  /** Follows the player when the site replaces its video (next episode). */
  function follow(): boolean {
    const current = borrowed.video;
    const connected = borrowed.placeholder.isConnected;
    const stale = !connected || current.readyState === 0 || current.ended;
    const replacement = stale ? site.findVideo(document) : undefined;
    // While our video is still on the page, only a playing one may take over:
    // a paused one is likely a preview, not the next episode.
    if (replacement && replacement !== current && (!connected || !replacement.paused)) {
      borrowed.giveBack();
      borrowed = borrow(replacement, doc.body);
      controls.bind(replacement);
      lostSince = undefined;
    } else if (connected) {
      lostSince = undefined;
    } else {
      lostSince ??= Date.now();
      if (Date.now() - lostSince > LOST_GRACE) return false;
    }
    return true;
  }

  function tick(): void {
    if (borrowed.video.error || !follow()) {
      close();
      return;
    }
    renderCaptions();
    controls.update();
    savePlacement?.();
  }

  function restore(): void {
    if (closed) return;
    closed = true;
    savePlacement?.();
    observer.disconnect();
    if (onStorage) browser.storage.onChanged?.removeListener(onStorage);
    pip.clearInterval(timer);
    controls.destroy();
    window.removeEventListener("pagehide", close);
    document.removeEventListener("visibilitychange", onVisible);
    borrowed.giveBack();
    hideOnPage.remove();
    globalThis.__pipClose = undefined;
  }
  function close(): void {
    restore();
    pip.close();
  }
  // An automatically opened window goes away when the user comes back.
  function onVisible(): void {
    if (document.visibilityState === "visible") close();
  }

  // Move the video last, so a failure above leaves the page untouched.
  borrowed = borrow(video, doc.body);
  doc.body.append(captions.element, ...controls.elements);
  controls.bind(borrowed.video);
  // Transparent, not hidden: captions are still read from these elements.
  const hideOnPage = document.createElement("style");
  hideOnPage.textContent = `${site.captionLayer} { opacity: 0 !important; }`;
  document.documentElement.append(hideOnPage);
  globalThis.__pipClose = close;
  // Move first, then fit the shape there; saving earlier would lose the old spot.
  restorePlacement(pip).then(() => {
    if (closed) return;
    savePlacement = placementSaver(pip);
    keepShape(pip, () => borrowed.video);
  });
  enableDrag(pip);
  pip.addEventListener("pagehide", restore, { once: true });
  window.addEventListener("pagehide", close);
  if (auto) document.addEventListener("visibilitychange", onVisible);
  observer.observe(document.body, { childList: true, characterData: true, subtree: true });
  // The PiP window is visible, so its timers run at full speed.
  const timer = pip.setInterval(tick, TICK);
  tick();

  // Changes made in the settings window apply to an open PiP window.
  onStorage = (changes) => {
    if (!changes.captionPrefs) return;
    Object.assign(prefs, readPrefs(changes.captionPrefs.newValue));
    tick();
  };
  browser.storage.onChanged?.addListener(onStorage);

  loadPrefs().then((saved) => {
    if (closed) return;
    Object.assign(prefs, saved);
    tick();
  });
}
