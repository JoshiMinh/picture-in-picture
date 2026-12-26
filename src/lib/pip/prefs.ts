import { browser } from "wxt/browser";

export interface CaptionPrefs {
  show: boolean;
  size: "s" | "m" | "l";
  background: boolean;
}

export const defaultPrefs: CaptionPrefs = { show: true, size: "m", background: true };

export async function loadPrefs(): Promise<CaptionPrefs> {
  try {
    const { captionPrefs } = await browser.storage.local.get("captionPrefs");
    return { ...defaultPrefs, ...(captionPrefs as Partial<CaptionPrefs> | undefined) };
  } catch {
    return { ...defaultPrefs };
  }
}

export function savePrefs(prefs: CaptionPrefs): void {
  browser.storage.local.set({ captionPrefs: prefs }).catch(() => {});
}
