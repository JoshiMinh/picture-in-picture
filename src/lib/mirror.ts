// Chrome's standard PiP window shows only video frames: it draws neither page
// elements nor text tracks. So subtitles are painted into a copy of the video,
// and that copy is what pops out.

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
const SKIP = 10;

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
): void {
  const { width, height } = context.canvas;
  context.drawImage(video, 0, 0, width, height);
  if (!caption) return;
  // Larger than on a full page, since the window is small.
  const size = Math.round(height * 0.07);
  context.font = `${size}px sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  const rows = wrap(context, caption, width * 0.9);
  const row = size * 1.3;
  rows.forEach((text, index) => {
    const y = height * 0.95 - (rows.length - index - 0.5) * row;
    const box = context.measureText(text).width + size / 2;
    context.fillStyle = "rgba(0, 0, 0, 0.7)";
    context.fillRect((width - box) / 2, y - row / 2, box, row);
    context.fillStyle = "#fff";
    context.fillText(text, width / 2, y);
  });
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
function takeControls(video: HTMLVideoElement): () => void {
  const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
    ["play", () => void video.play()],
    ["pause", () => video.pause()],
    ["seekbackward", () => (video.currentTime -= SKIP)],
    ["seekforward", () => (video.currentTime += SKIP)],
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
 * draws its own subtitles, otherwise the video itself.
 */
export async function withCaptions(video: HTMLVideoElement): Promise<HTMLVideoElement> {
  const doc = video.ownerDocument;
  if (!video.videoWidth || !doc.querySelector(LAYERS)) return video;

  let stop = () => {};
  try {
    const canvas = doc.createElement("canvas");
    canvas.width = Math.min(video.videoWidth, 1280);
    canvas.height = Math.round((canvas.width * video.videoHeight) / video.videoWidth);
    const context = canvas.getContext("2d")!;
    const draw = () => paint(context, video, readCaption(doc));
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
    hideOnPage.textContent = `[${SOURCE}], ${LAYERS} { opacity: 0 !important; }`;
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
    const toVideo = () => {
      if (copy.paused !== video.paused) copy.paused ? video.pause() : void video.play();
    };
    video.addEventListener("play", toCopy);
    video.addEventListener("pause", toCopy);
    copy.addEventListener("play", toVideo);
    copy.addEventListener("pause", toVideo);
    const release = takeControls(video);
    copy.addEventListener(
      "leavepictureinpicture",
      () => {
        stop();
        release();
        hideOnPage.remove();
        video.removeAttribute(SOURCE);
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
