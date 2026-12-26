import type { CaptionTracks } from "../sites/types";
import type { CaptionPrefs } from "./prefs";

export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];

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

export interface SettingsOptions {
  doc: Document;
  prefs: CaptionPrefs;
  getSpeed(): number;
  setSpeed(speed: number): void;
  getTracks(): CaptionTracks | undefined;
  setTrack(id: string): void;
  onPrefsChange(): void;
}

/**
 * Side panel. Each setting is one button that steps through its choices;
 * Language opens a list, since there can be dozens.
 */
export function createSettings(options: SettingsOptions) {
  const { doc, prefs, getSpeed, setSpeed, getTracks, setTrack, onPrefsChange } = options;

  const element = doc.createElement("div");
  element.className = "panel";
  element.hidden = true;
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-label", "Settings");
  const main = doc.createElement("div");
  const languages = doc.createElement("div");
  languages.hidden = true;
  element.append(main, languages);

  function button(parent: Element, label: string, onClick: () => void) {
    const node = doc.createElement("button");
    node.type = "button";
    const name = doc.createElement("span");
    name.textContent = label;
    const value = doc.createElement("span");
    value.className = "value";
    node.append(name, value);
    node.addEventListener("click", onClick);
    parent.append(node);
    return { node, value };
  }

  function showLanguages(open: boolean): void {
    main.hidden = open;
    languages.hidden = !open;
  }

  const language = button(main, "Language", () => {
    const tracks = getTracks();
    if (!tracks) return;
    languages.replaceChildren();
    button(languages, "‹ Language", () => showLanguages(false));
    for (const track of tracks.list) {
      const item = button(languages, track.label, () => {
        setTrack(track.id);
        showLanguages(false);
        onPrefsChange();
        update();
      });
      item.node.setAttribute("aria-current", String(track.id === tracks.current));
    }
    showLanguages(true);
  });

  const speed = button(main, "Speed", () => {
    setSpeed(SPEEDS[(SPEEDS.indexOf(getSpeed()) + 1) % SPEEDS.length]!);
    update();
  });

  const rows = CAPTION_ROWS.map((row) => {
    const { value } = button(main, row.label, () => {
      const choices: readonly (string | number)[] = row.choices;
      const next = choices[(choices.indexOf(prefs[row.key]) + 1) % choices.length];
      Object.assign(prefs, { [row.key]: next });
      onPrefsChange();
      update();
    });
    return { row, value };
  });

  function update(): void {
    const tracks = getTracks();
    language.node.hidden = !tracks;
    language.value.textContent =
      tracks?.list.find((track) => track.id === tracks.current)?.label ?? "Off";
    speed.value.textContent = `${getSpeed()}x`;
    for (const { row, value } of rows) {
      const choices: readonly (string | number)[] = row.choices;
      value.textContent = row.names[choices.indexOf(prefs[row.key])] ?? "";
    }
  }

  return { element, update, reset: () => showLanguages(false) };
}
