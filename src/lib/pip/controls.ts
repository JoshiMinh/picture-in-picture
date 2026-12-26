import type { SiteAdapter } from "../sites/types";
import { icon, type IconName } from "./icons";
import type { LineTracker } from "./lines";
import { createMenu } from "./menu";
import { SPEEDS, type CaptionPrefs } from "./prefs";

const HIDE_AFTER = 2500;
const FLASH_FOR = 700;
// Holding one of these keys down must not flip the state back and forth.
const ONCE_PER_PRESS = new Set([" ", "k", "m", "c", "r"]);
const VIDEO_EVENTS = [
  "play",
  "playing",
  "pause",
  "waiting",
  "canplay",
  "seeking",
  "seeked",
  "timeupdate",
  "durationchange",
  "volumechange",
  "ratechange",
  "loadedmetadata",
  "emptied",
];

export interface ControlsOptions {
  window: Window;
  site: SiteAdapter;
  /** The opener page, where the site's player lives. */
  page: Document;
  getVideo(): HTMLVideoElement;
  lines: LineTracker;
  prefs: CaptionPrefs;
  onPrefsChange(): void;
  /** Opens the settings window, where the subtitle style lives. */
  openStyle(): void;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function createControls(options: ControlsOptions) {
  const { window: win, site, page, getVideo, lines, prefs, onPrefsChange, openStyle } = options;
  const doc = win.document;

  function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = ""): HTMLElementTagNameMap[K] {
    const element = doc.createElement(tag);
    element.className = className;
    return element;
  }

  function setIcon(button: HTMLButtonElement, name: IconName, label: string): void {
    if (button.title !== label) {
      button.setAttribute("aria-label", label);
      button.title = label;
    }
    if (button.dataset.icon === name) return;
    button.dataset.icon = name;
    button.replaceChildren(icon(doc, name));
  }

  function makeButton(name: IconName, label: string, onClick: () => void, className = "") {
    const button = el("button", className);
    button.type = "button";
    setIcon(button, name, label);
    button.addEventListener("click", onClick);
    return button;
  }

  function range(className: string, label: string): HTMLInputElement {
    const input = el("input", className);
    input.type = "range";
    input.min = "0";
    input.step = "any";
    input.setAttribute("aria-label", label);
    return input;
  }

  /** Colors the played part of a slider. */
  function setFill(input: HTMLInputElement): void {
    const max = Number(input.max) || 1;
    input.style.setProperty("--fill", `${(Number(input.value) / max) * 100}%`);
  }

  const flashBox = el("div", "flash");
  flashBox.hidden = true;
  flashBox.setAttribute("aria-live", "polite");
  let flashTimer: number | undefined;
  function flash(text: string): void {
    flashBox.textContent = text;
    flashBox.hidden = false;
    win.clearTimeout(flashTimer);
    flashTimer = win.setTimeout(() => (flashBox.hidden = true), FLASH_FOR);
  }

  function togglePlay(): void {
    const video = getVideo();
    if (video.paused) site.play(video);
    else site.pause(video);
  }

  function skip(seconds: number): void {
    const video = getVideo();
    if (!site.canSeek(page)) return;
    site.seek(video, video.currentTime + seconds);
    flash(`${seconds > 0 ? "+" : "−"}${Math.abs(seconds)}s`);
  }

  function replayLine(): void {
    const video = getVideo();
    if (!site.canSeek(page)) return;
    const start = lines.replayFrom(video.currentTime);
    // No line seen yet (subtitles off): step back a little instead.
    site.seek(video, start ?? video.currentTime - 5);
    site.play(video);
    flash("Replay");
  }

  function toggleMute(): void {
    const video = getVideo();
    video.muted = !video.muted;
    flash(video.muted ? "Muted" : "Sound on");
  }

  function setVolume(value: number): void {
    const video = getVideo();
    video.volume = Math.min(Math.max(value, 0), 1);
    video.muted = video.volume === 0;
  }

  function stepVolume(step: number): void {
    setVolume(getVideo().volume + step);
    flash(`Volume ${Math.round(getVideo().volume * 100)}%`);
  }

  // Undefined until the viewer picks one, so the site's own speed is kept.
  let speed: number | undefined;
  function setSpeed(value: number): void {
    speed = value;
    getVideo().playbackRate = value;
  }

  function stepSpeed(step: number): void {
    const current = SPEEDS.indexOf(getVideo().playbackRate);
    const index = Math.min(Math.max((current < 0 ? 1 : current) + step, 0), SPEEDS.length - 1);
    setSpeed(SPEEDS[index]!);
    flash(`${SPEEDS[index]}x`);
  }

  const captionsShown = () => prefs.show && site.captionsOn(page) !== false;

  function showCaptions(show: boolean): void {
    prefs.show = show;
    onPrefsChange();
    update();
  }

  function toggleCaptions(): void {
    const show = !captionsShown();
    if (show) site.enableCaptions(page);
    showCaptions(show);
  }

  const menu = createMenu(doc);

  function openSpeeds(): void {
    const current = getVideo().playbackRate;
    menu.toggle(
      speedButton,
      SPEEDS.map((value) => ({
        label: `${value}x`,
        checked: value === current,
        run() {
          setSpeed(value);
          update();
        },
      })),
    );
  }

  /** Off, then the languages. A site that cannot list them gets a plain switch. */
  function openSubtitles(): void {
    const tracks = site.tracks(page);
    if (!tracks) return toggleCaptions();
    const shown = captionsShown();
    menu.toggle(captions, [
      { label: "Off", checked: !shown, run: () => showCaptions(false) },
      ...tracks.list.map((track) => ({
        label: track.label,
        checked: shown && track.id === tracks.current,
        run() {
          site.setTrack(page, track.id);
          lines.clear();
          showCaptions(true);
        },
      })),
      { label: "Style...", run: openStyle },
    ]);
  }

  const shade = el("div", "shade");
  const overlay = el("div", "overlay");
  const center = el("div", "center");
  const previous = makeButton("previous", "Previous", () => site.previous(page, getVideo()));
  const back = makeButton("back", "Back", () => skip(-prefs.skip));
  const play = makeButton("play", "Play (K)", togglePlay, "primary");
  const forward = makeButton("forward", "Forward", () => skip(prefs.skip));
  const next = makeButton("next", "Next", () => site.next(page, getVideo()));
  center.append(previous, back, play, forward, next);

  const bar = el("div", "bar");
  const scrubber = el("div", "scrubber");
  const seek = range("seek", "Seek");
  const preview = el("span", "preview");
  preview.hidden = true;
  scrubber.append(seek, preview);
  const row = el("div", "row");
  const sound = el("div", "sound");
  const mute = makeButton("volume", "Mute (M)", toggleMute);
  const volume = range("volume", "Volume");
  volume.max = "1";
  sound.append(mute, volume);
  const time = el("span", "time");
  const replay = makeButton("replay", "Replay line (R)", replayLine);
  const captions = makeButton("captions", "Subtitles (C)", openSubtitles);
  const speedButton = el("button", "speed");
  speedButton.type = "button";
  speedButton.addEventListener("click", openSpeeds);
  row.append(sound, time, el("span", "spacer"), replay, speedButton, captions);
  bar.append(scrubber, row);
  overlay.append(center, bar);

  const spinner = el("div", "spinner");
  spinner.hidden = true;

  const chip = el("button", "chip");
  chip.type = "button";
  chip.hidden = true;
  // Page buttons come and go, so look them up again at click time.
  chip.addEventListener("click", () => site.actions(page)[0]?.run());

  let seeking = false;
  seek.addEventListener("input", () => {
    seeking = true;
    setFill(seek);
    time.textContent = `${formatTime(Number(seek.value))} / ${formatTime(getVideo().duration)}`;
  });
  // No "change" event fires when a drag ends where it started.
  const release = () => (seeking = false);
  seek.addEventListener("pointerup", release);
  seek.addEventListener("pointercancel", release);
  seek.addEventListener("change", () => {
    seeking = false;
    site.seek(getVideo(), Number(seek.value));
  });
  seek.addEventListener("pointermove", (event) => {
    const box = seek.getBoundingClientRect();
    if (!box.width) return;
    const at = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1);
    preview.textContent = formatTime(at * Number(seek.max));
    preview.style.left = `${Math.min(Math.max(at * 100, 6), 94)}%`;
    preview.hidden = false;
  });
  seek.addEventListener("pointerleave", () => (preview.hidden = true));
  volume.addEventListener("input", () => setVolume(Number(volume.value)));

  function update(): void {
    const video = getVideo();
    setIcon(play, video.paused ? "play" : "pause", video.paused ? "Play (K)" : "Pause (K)");
    const silent = video.muted || video.volume === 0;
    setIcon(mute, silent ? "muted" : "volume", silent ? "Unmute (M)" : "Mute (M)");
    volume.value = String(silent ? 0 : video.volume);
    setFill(volume);
    spinner.hidden = !(video.seeking || (!video.paused && video.readyState < 3));

    const seekable = site.canSeek(page) && Number.isFinite(video.duration);
    for (const element of [back, forward, scrubber, replay]) element.hidden = !seekable;
    // Not worth redrawing while the controls are out of sight.
    if (!seeking && doc.body.classList.contains("active")) {
      seek.max = String(seekable ? video.duration : 0);
      seek.value = String(video.currentTime);
      setFill(seek);
      time.textContent = Number.isFinite(video.duration)
        ? `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`
        : "Live";
    }

    captions.setAttribute("aria-pressed", String(captionsShown()));
    const rate = `${video.playbackRate}x`;
    if (speedButton.textContent !== rate) {
      speedButton.textContent = rate;
      speedButton.setAttribute("aria-label", `Speed ${rate}`);
      speedButton.title = "Speed (< >)";
    }

    setIcon(back, "back", `Back ${prefs.skip} seconds (J)`);
    setIcon(forward, "forward", `Forward ${prefs.skip} seconds (L)`);

    const [skipAction] = site.actions(page);
    chip.hidden = !skipAction;
    const chipLabel = skipAction?.label ?? "";
    if (chip.textContent !== chipLabel) chip.textContent = chipLabel;
  }

  let hideTimer: number | undefined;
  function hide(): void {
    win.clearTimeout(hideTimer);
    doc.body.classList.remove("active");
    menu.close();
  }
  function show(): void {
    if (!doc.body.classList.contains("active")) {
      doc.body.classList.add("active");
      update();
    }
    win.clearTimeout(hideTimer);
    hideTimer = win.setTimeout(() => {
      // Keep the controls while the pointer rests on them or a list is open.
      if (!menu.element.hidden || bar.matches(":hover") || center.matches(":hover")) show();
      else hide();
    }, HIDE_AFTER);
  }
  doc.addEventListener("pointermove", show);
  doc.addEventListener("pointerdown", show);
  doc.addEventListener("focusin", show);
  // A mouse click must not leave focus behind, or Space would press that button
  // again instead of pausing. Keyboard users still Tab to every control.
  doc.addEventListener("mousedown", (event) => {
    if ((event.target as Element).closest("button")) event.preventDefault();
  });
  // Likewise for sliders, which would keep the arrow keys.
  for (const slider of [seek, volume]) slider.addEventListener("pointerup", () => slider.blur());
  // A list placed for the old size would end up in the wrong spot.
  win.addEventListener("resize", () => menu.close());
  doc.documentElement.addEventListener("pointerleave", hide);
  doc.addEventListener("click", (event) => {
    const target = event.target as Node;
    // A click can land on the video, before the overlay takes the pointer.
    const onPicture = target === overlay || target === getVideo() || target === doc.body;
    if (menu.element.hidden) {
      if (onPicture) togglePlay();
    } else if (!menu.contains(target)) {
      menu.close();
    }
  });

  const keys: Record<string, () => void> = {
    " ": togglePlay,
    k: togglePlay,
    j: () => skip(-prefs.skip),
    l: () => skip(prefs.skip),
    r: replayLine,
    arrowleft: () => skip(-5),
    arrowright: () => skip(5),
    arrowup: () => stepVolume(0.05),
    arrowdown: () => stepVolume(-0.05),
    "<": () => stepSpeed(-1),
    ">": () => stepSpeed(1),
    m: toggleMute,
    c: toggleCaptions,
    escape: menu.close,
  };
  doc.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    const tag = (event.target as Element | null)?.tagName;
    if (!menu.element.hidden && (key === "arrowup" || key === "arrowdown")) {
      event.preventDefault();
      menu.move(key === "arrowup" ? -1 : 1);
      return;
    }
    // Focused buttons and sliders keep their own keys.
    if (tag === "BUTTON" && key === " ") return;
    if (tag === "INPUT" && key.startsWith("arrow")) return;
    const handler = keys[key];
    if (!handler) return;
    event.preventDefault();
    if (event.repeat && ONCE_PER_PRESS.has(key)) return;
    handler();
    show();
  });

  let bound: HTMLVideoElement | undefined;
  function onNewSource(): void {
    lines.clear();
  }
  // Players reset the speed when they load the next video.
  function keepSpeed(): void {
    if (bound && speed) bound.playbackRate = speed;
  }
  function bind(video?: HTMLVideoElement): void {
    for (const type of VIDEO_EVENTS) {
      bound?.removeEventListener(type, update);
      video?.addEventListener(type, update);
    }
    bound?.removeEventListener("emptied", onNewSource);
    video?.addEventListener("emptied", onNewSource);
    bound?.removeEventListener("loadedmetadata", keepSpeed);
    video?.addEventListener("loadedmetadata", keepSpeed);
    if (video !== bound) lines.clear();
    bound = video;
    keepSpeed();
    seeking = false;
  }

  return {
    elements: [shade, overlay, spinner, flashBox, menu.element, chip],
    bind,
    update,
    destroy(): void {
      bind(undefined);
      win.clearTimeout(hideTimer);
      win.clearTimeout(flashTimer);
    },
  };
}
