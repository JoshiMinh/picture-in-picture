import type { CaptionPrefs } from "./prefs";

export function createCaptions(doc: Document) {
  const element = doc.createElement("div");
  element.className = "captions";
  element.hidden = true;
  const text = doc.createElement("span");
  element.append(text);

  return {
    element,
    render(caption: string, prefs: CaptionPrefs): void {
      if (text.textContent !== caption) text.textContent = caption;
      element.hidden = !prefs.show || !caption;
      element.dataset.size = prefs.size;
      element.dataset.color = prefs.color;
      element.dataset.position = prefs.position;
      element.style.setProperty("--box", String(prefs.background));
    },
  };
}
