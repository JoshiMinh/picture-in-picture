import { browser } from "wxt/browser";

export interface CaptionPrefs {
  show: boolean;
  size: "s" | "m" | "l";
  /** Opacity of the box behind the text, 0 to 1. */
  background: number;
  color: "white" | "yellow";
  position: "bottom" | "top";
  /** Seconds for the back and forward buttons. */
  skip: number;
  /** YouTube opens in Chrome's standard window, which has no bar. */
  frameless: boolean;
}

export const defaultPrefs: CaptionPrefs = {
  show: true,
  size: "m",
  background: 0.75,
  color: "white",
  position: "bottom",
  skip: 10,
  frameless: false,
};

export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];

/** The subtitle style choices offered in the settings window. */
export const CAPTION_ROWS = [
  {
    key: "size",
    label: "Text size",
    choices: ["s", "m", "l"],
    names: ["Small", "Medium", "Large"],
  },
  {
    key: "background",
    label: "Background",
    choices: [0, 0.5, 0.75, 1],
    names: ["None", "50%", "75%", "100%"],
  },
  { key: "color", label: "Color", choices: ["white", "yellow"], names: ["White", "Yellow"] },
  { key: "position", label: "Position", choices: ["bottom", "top"], names: ["Bottom", "Top"] },
] as const;

export function readPrefs(saved: unknown): CaptionPrefs {
  const prefs = { ...defaultPrefs, ...(saved as Partial<CaptionPrefs> | undefined) };
  // Early builds stored the background as on/off.
  if (typeof prefs.background !== "number") {
    prefs.background = prefs.background ? defaultPrefs.background : 0;
  }
  return prefs;
}

export async function loadPrefs(): Promise<CaptionPrefs> {
  try {
    const { captionPrefs } = await browser.storage.local.get("captionPrefs");
    return readPrefs(captionPrefs);
  } catch {
    return { ...defaultPrefs };
  }
}

export function savePrefs(prefs: CaptionPrefs): void {
  browser.storage.local.set({ captionPrefs: prefs }).catch(() => {});
}
