// Chrome's standard PiP window shows only video frames: it draws neither page
// elements nor text tracks. So subtitles are painted into a copy of the video,
// and that copy is what pops out.
import { defaultPrefs, type CaptionPrefs } from "./pip/prefs";

export type CaptionStyle = Pick<
  CaptionPrefs,
  "show" | "size" | "background" | "color" | "position"
>;

/** Where a player draws its subtitles and how to paint them. */
export interface CaptionSource {
  /** Selector for the subtitle layer, hidden on the page while they show in PiP. */
  layers: string;
  read(doc: Document): string;
  style?(): CaptionStyle;
  /** Seconds for the window's back and forward buttons. */
  skip?(): number;
  /** Runs for as long as the copy exists and returns how to stop. */
  watch?(): () => void;
}

// Subtitle layers of the common HTML5 players, which embedded sites reuse.
const LAYERS = [
  ".jw-captions",
  ".art-subtitle",
  ".plyr__captions",
  ".vjs-text-track-display",
  ".shaka-text-container",
  ".dplayer-subtitle",
  ".fp-captions",
].join(", ");

const SOURCE = "data-pip-source";
const FRAME = 40;
// Share of the picture's height. Larger than on a full page, since the window is small.
const TEXT = { s: 0.055, m: 0.07, l: 0.09 };
const PLAIN: CaptionStyle = { show: true, size: "m", background: 0.7, color: "white", position: "bottom" };

export function readCaption(doc: Document): string {
  return Array.from(doc.querySelectorAll<HTMLElement>(LAYERS))
    .filter((layer) => layer.getClientRects().length > 0)
    .map((layer) => layer.innerText?.trim() ?? "")
    .filter(Boolean)
    .join("\n");
}

function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  return text.split("\n").flatMap((line) => {
    const rows: string[] = [];
    for (const word of line.split(" ")) {
      const longer = rows.length ? `${rows[rows.length - 1]} ${word}` : word;
      if (rows.length && context.measureText(longer).width <= width) rows[rows.length - 1] = longer;
      else rows.push(word);
    }
    return rows;
  });
}

export function paint(
  context: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  caption: string,
  style: CaptionStyle = PLAIN,
): void {
  const { width, height } = context.canvas;
  context.drawImage(video, 0, 0, width, height);
  if (!caption || !style.show) return;
  const size = Math.round(height * TEXT[style.size]);
  context.font = `${size}px sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  const limit = width * 0.9;
  const rows = wrap(context, caption, limit);
  const row = size * 1.3;
  const top = style.position === "top" ? height * 0.05 : height * 0.95 - rows.length * row;
  rows.forEach((text, index) => {
    const y = top + (index + 0.5) * row;
    // Text without spaces cannot wrap; it is squeezed to fit instead.
    const box = Math.min(context.measureText(text).width, limit) + size / 2;
    context.fillStyle = `rgba(0, 0, 0, ${style.background})`;
    context.fillRect((width - box) / 2, y - row / 2, box, row);
    context.fillStyle = style.color === "yellow" ? "#ffe45c" : "#fff";
    context.fillText(text, width / 2, y, limit);
  });
}

/** Keeps the canvas in the video's shape; the next video may have another. */
function fit(canvas: HTMLCanvasElement, video: HTMLVideoElement): void {
  // Unknown while the next video loads; keep the last shape.
  if (!video.videoWidth || !video.videoHeight) return;
  const width = Math.min(video.videoWidth, 1280);
  const height = Math.round((width * video.videoHeight) / video.videoWidth);
  // Setting a size, even the same one, clears the picture.
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

/** Page timers slow to once a second in hidden tabs; a worker's do not. */
function every(milliseconds: number, run: () => void): () => void {
  let timer: number | undefined;
  const fallBack = () => (timer ??= window.setInterval(run, milliseconds));
  let worker: Worker | undefined;
  try {
    const source = `setInterval(() => postMessage(0), ${milliseconds})`;
    const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    worker = new Worker(url);
    worker.onmessage = run;
    // A page's security policy may forbid the worker.
    worker.onerror = fallBack;
  } catch {
    fallBack();
  }
  return () => {
    worker?.terminate();
    window.clearInterval(timer);
  };
}

/**
 * The copy is a live stream, so Chrome gives its window no buttons or timeline
 * of its own. These describe the original to it instead.
 */
function takeControls(video: HTMLVideoElement, skip: () => number): () => void {
  const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
    ["play", () => void video.play()],
    ["pause", () => video.pause()],
    ["seekbackward", () => (video.currentTime -= skip())],
    ["seekforward", () => (video.currentTime += skip())],
    ["seekto", ({ seekTime }) => (video.currentTime = seekTime ?? video.currentTime)],
  ];
  function apply(): void {
    for (const [action, handler] of actions) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {}
    }
    const { duration, currentTime, playbackRate } = video;
    if (!Number.isFinite(duration)) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        position: Math.min(currentTime, duration),
        playbackRate,
      });
    } catch {}
  }
  // Players set their own handlers as they play; take them back.
  const events = ["play", "playing", "pause", "seeked", "timeupdate"];
  for (const event of events) video.addEventListener(event, apply);
  apply();
  return () => events.forEach((event) => video.removeEventListener(event, apply));
}

/**
 * The video to put into picture-in-picture: a subtitled copy when the player
 * draws its own subtitles, otherwise the video itself. A given source is always
 * copied, since its subtitles may be turned on later.
 */
export async function withCaptions(
  video: HTMLVideoElement,
  source?: CaptionSource,
): Promise<HTMLVideoElement> {
  const doc = video.ownerDocument;
  // Protected video would be copied as a black picture.
  if (!video.videoWidth || video.mediaKeys || (!source && !doc.querySelector(LAYERS))) return video;
  const { layers, read, style, skip, watch } = source ?? { layers: LAYERS, read: readCaption };

  let stop = () => {};
  try {
    const canvas = doc.createElement("canvas");
    fit(canvas, video);
    const context = canvas.getContext("2d")!;
    const draw = () => {
      fit(canvas, video);
      paint(context, video, read(doc), style?.());
    };
    draw();

    const copy = doc.createElement("video");
    copy.muted = true;
    copy.srcObject = canvas.captureStream();
    await copy.play();
    stop = every(FRAME, draw);
    if (video.paused) copy.pause();

    // Makes the video look moved, not doubled. Transparent, not hidden: frames
    // and captions are still read from the originals.
    const hideOnPage = doc.createElement("style");
    hideOnPage.textContent = `[${SOURCE}], ${layers} { opacity: 0 !important; }`;
    copy.addEventListener(
      "enterpictureinpicture",
      () => {
        video.setAttribute(SOURCE, "");
        doc.documentElement.append(hideOnPage);
      },
      { once: true },
    );

    // The window's play button works on the copy, the page's on the original.
    const toCopy = () => {
      if (video.paused !== copy.paused) video.paused ? copy.pause() : void copy.play();
    };
    let refreshing = false;
    const toVideo = () => {
      if (!refreshing && copy.paused !== video.paused) copy.paused ? video.pause() : void video.play();
    };
    // A paused copy keeps its old picture after a seek; run it briefly.
    const refresh = () => {
      if (!video.paused || refreshing) return;
      refreshing = true;
      const done = () => (refreshing = false);
      copy.addEventListener("pause", done, { once: true });
      copy.play().then(() => window.setTimeout(() => (video.paused ? copy.pause() : done()), 100), done);
    };
    video.addEventListener("seeked", refresh);
    video.addEventListener("play", toCopy);
    video.addEventListener("pause", toCopy);
    copy.addEventListener("play", toVideo);
    copy.addEventListener("pause", toVideo);
    const release = takeControls(video, skip ?? (() => defaultPrefs.skip));
    const unwatch = watch?.();
    copy.addEventListener(
      "leavepictureinpicture",
      () => {
        stop();
        release();
        unwatch?.();
        hideOnPage.remove();
        video.removeAttribute(SOURCE);
        video.removeEventListener("seeked", refresh);
        video.removeEventListener("play", toCopy);
        video.removeEventListener("pause", toCopy);
        copy.removeEventListener("pause", toVideo);
        copy.srcObject = null;
      },
      { once: true },
    );
    return copy;
  } catch {
    // Protected video cannot be copied; show it without subtitles.
    stop();
    return video;
  }
}
