import type { SiteAdapter } from "../sites/types";
import { icon, type IconName } from "./icons";
import type { CaptionPrefs } from "./prefs";

const SKIP = 10;
const HIDE_AFTER = 2500;
const VIDEO_EVENTS = [
  "play",
  "pause",
  "timeupdate",
  "durationchange",
  "volumechange",
  "loadedmetadata",
  "emptied",
];

export interface ControlsOptions {
  window: Window;
  site: SiteAdapter;
  /** The opener page, where the site's player lives. */
  page: Document;
  getVideo(): HTMLVideoElement;
  prefs: CaptionPrefs;
  onPrefsChange(): void;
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
  const { window: win, site, page, getVideo, prefs, onPrefsChange } = options;
  const doc = win.document;

  function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = ""): HTMLElementTagNameMap[K] {
    const element = doc.createElement(tag);
    element.className = className;
    return element;
  }

  function setIcon(button: HTMLButtonElement, name: IconName, label: string): void {
    button.setAttribute("aria-label", label);
    button.title = label;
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

  function togglePlay(): void {
    const video = getVideo();
    if (video.paused) site.play(video);
    else site.pause(video);
  }

  function skip(seconds: number): void {
    const video = getVideo();
    if (site.canSeek(page)) site.seek(video, video.currentTime + seconds);
  }

  function toggleMute(): void {
    const video = getVideo();
    video.muted = !video.muted;
  }

  function setVolume(value: number): void {
    const video = getVideo();
    video.volume = Math.min(Math.max(value, 0), 1);
    video.muted = video.volume === 0;
  }

  function toggleCaptions(): void {
    const shown = prefs.show && site.captionsOn(page) !== false;
    prefs.show = !shown;
    if (prefs.show) site.enableCaptions(page);
    onPrefsChange();
    update();
  }

  const overlay = el("div", "overlay");
  const center = el("div", "center");
  const back = makeButton("back", `Back ${SKIP} seconds (J)`, () => skip(-SKIP));
  const play = makeButton("play", "Play (K)", togglePlay, "primary");
  const forward = makeButton("forward", `Forward ${SKIP} seconds (L)`, () => skip(SKIP));
  center.append(back, play, forward);

  const bar = el("div", "bar");
  const seek = range("seek", "Seek");
  const row = el("div", "row");
  const time = el("span", "time");
  const mute = makeButton("volume", "Mute (M)", toggleMute);
  const volume = range("volume", "Volume");
  volume.max = "1";
  const captions = makeButton("captions", "Subtitles (C)", toggleCaptions);
  const appearance = makeButton("textSize", "Subtitle appearance", () => {
    menu.hidden = !menu.hidden;
    appearance.setAttribute("aria-expanded", String(!menu.hidden));
  });
  appearance.setAttribute("aria-expanded", "false");
  const next = makeButton("next", "Next", () => runAction("next"));
  row.append(mute, volume, time, el("span", "spacer"), captions, appearance, next);
  bar.append(seek, row);
  overlay.append(center, bar);

  const menu = el("div", "menu");
  menu.hidden = true;
  menu.setAttribute("role", "group");
  menu.setAttribute("aria-label", "Subtitle appearance");
  const choices = ([
    ["s", "Small"],
    ["m", "Medium"],
    ["l", "Large"],
  ] as const).map(([size, label]) => {
    const button = el("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => {
      prefs.size = size;
      onPrefsChange();
      update();
    });
    return [size, button] as const;
  });
  const background = el("button");
  background.type = "button";
  background.textContent = "Background";
  background.addEventListener("click", () => {
    prefs.background = !prefs.background;
    onPrefsChange();
    update();
  });
  menu.append(...choices.map(([, button]) => button), background);

  const chip = el("button", "chip");
  chip.type = "button";
  chip.hidden = true;
  chip.addEventListener("click", () => runAction("skip"));

  // Page buttons come and go, so look them up again at click time.
  function runAction(id: "skip" | "next"): void {
    site.actions(page).find((action) => action.id === id)?.run();
  }

  let seeking = false;
  seek.addEventListener("input", () => {
    seeking = true;
    time.textContent = `${formatTime(Number(seek.value))} / ${formatTime(getVideo().duration)}`;
  });
  seek.addEventListener("change", () => {
    seeking = false;
    site.seek(getVideo(), Number(seek.value));
  });
  volume.addEventListener("input", () => setVolume(Number(volume.value)));

  function update(): void {
    const video = getVideo();
    setIcon(play, video.paused ? "play" : "pause", video.paused ? "Play (K)" : "Pause (K)");
    const silent = video.muted || video.volume === 0;
    setIcon(mute, silent ? "muted" : "volume", silent ? "Unmute (M)" : "Mute (M)");
    volume.value = String(silent ? 0 : video.volume);

    const seekable = site.canSeek(page) && Number.isFinite(video.duration);
    for (const element of [back, forward, seek]) element.hidden = !seekable;
    if (!seeking) {
      seek.max = String(seekable ? video.duration : 0);
      seek.value = String(video.currentTime);
      time.textContent = Number.isFinite(video.duration)
        ? `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`
        : "Live";
    }

    captions.setAttribute("aria-pressed", String(prefs.show && site.captionsOn(page) !== false));
    for (const [size, button] of choices) {
      button.setAttribute("aria-pressed", String(prefs.size === size));
    }
    background.setAttribute("aria-pressed", String(prefs.background));

    const actions = site.actions(page);
    const skipAction = actions.find((action) => action.id === "skip");
    chip.hidden = !skipAction;
    chip.textContent = skipAction?.label ?? "";
    const nextAction = actions.find((action) => action.id === "next");
    next.hidden = !nextAction;
    if (nextAction) setIcon(next, "next", nextAction.label);
  }

  let hideTimer: number | undefined;
  function hide(): void {
    win.clearTimeout(hideTimer);
    doc.body.classList.remove("active");
    menu.hidden = true;
    appearance.setAttribute("aria-expanded", "false");
  }
  function show(): void {
    doc.body.classList.add("active");
    win.clearTimeout(hideTimer);
    hideTimer = win.setTimeout(() => {
      // Keep the controls while the pointer rests on them or the menu is open.
      if (!menu.hidden || bar.matches(":hover") || center.matches(":hover")) show();
      else hide();
    }, HIDE_AFTER);
  }
  doc.addEventListener("pointermove", show);
  doc.addEventListener("pointerdown", show);
  doc.documentElement.addEventListener("pointerleave", hide);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) togglePlay();
  });

  const keys: Record<string, () => void> = {
    " ": togglePlay,
    k: togglePlay,
    j: () => skip(-SKIP),
    l: () => skip(SKIP),
    arrowleft: () => skip(-5),
    arrowright: () => skip(5),
    arrowup: () => setVolume(getVideo().volume + 0.05),
    arrowdown: () => setVolume(getVideo().volume - 0.05),
    m: toggleMute,
    c: toggleCaptions,
  };
  doc.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    const tag = (event.target as Element | null)?.tagName;
    // Focused buttons and sliders keep their own keys.
    if (tag === "BUTTON" && key === " ") return;
    if (tag === "INPUT" && key.startsWith("arrow")) return;
    const handler = keys[key];
    if (!handler) return;
    event.preventDefault();
    handler();
    show();
  });

  let bound: HTMLVideoElement | undefined;
  function bind(video?: HTMLVideoElement): void {
    for (const type of VIDEO_EVENTS) {
      bound?.removeEventListener(type, update);
      video?.addEventListener(type, update);
    }
    bound = video;
    seeking = false;
  }

  return {
    elements: [overlay, menu, chip],
    bind,
    update,
    destroy(): void {
      bind(undefined);
      win.clearTimeout(hideTimer);
    },
  };
}
