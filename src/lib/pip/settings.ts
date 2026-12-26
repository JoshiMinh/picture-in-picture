import type { CaptionPrefs } from "./prefs";

export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];

export interface SettingsOptions {
  doc: Document;
  prefs: CaptionPrefs;
  getSpeed(): number;
  setSpeed(speed: number): void;
  onPrefsChange(): void;
}

interface Row {
  label: string;
  choices: (string | number)[];
  names: string[];
  get(): string | number;
  set(value: never): void;
}

/** Side panel. Each row is one button that steps through its choices. */
export function createSettings({ doc, prefs, getSpeed, setSpeed, onPrefsChange }: SettingsOptions) {
  const pref = <K extends keyof CaptionPrefs>(key: K, value: CaptionPrefs[K]) => {
    prefs[key] = value;
    onPrefsChange();
  };
  const rows: Row[] = [
    {
      label: "Speed",
      choices: SPEEDS,
      names: SPEEDS.map((speed) => `${speed}x`),
      get: getSpeed,
      set: setSpeed,
    },
    {
      label: "Text size",
      choices: ["s", "m", "l"],
      names: ["Small", "Medium", "Large"],
      get: () => prefs.size,
      set: (value: CaptionPrefs["size"]) => pref("size", value),
    },
    {
      label: "Background",
      choices: [0, 0.5, 0.75, 1],
      names: ["None", "50%", "75%", "100%"],
      get: () => prefs.background,
      set: (value: number) => pref("background", value),
    },
    {
      label: "Color",
      choices: ["white", "yellow"],
      names: ["White", "Yellow"],
      get: () => prefs.color,
      set: (value: CaptionPrefs["color"]) => pref("color", value),
    },
    {
      label: "Position",
      choices: ["bottom", "top"],
      names: ["Bottom", "Top"],
      get: () => prefs.position,
      set: (value: CaptionPrefs["position"]) => pref("position", value),
    },
  ];

  const element = doc.createElement("div");
  element.className = "panel";
  element.hidden = true;
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-label", "Settings");

  const buttons = rows.map((row) => {
    const button = doc.createElement("button");
    button.type = "button";
    const name = doc.createElement("span");
    name.textContent = row.label;
    const value = doc.createElement("span");
    value.className = "value";
    button.append(name, value);
    button.addEventListener("click", () => {
      const next = (row.choices.indexOf(row.get()) + 1) % row.choices.length;
      row.set(row.choices[next] as never);
      update();
    });
    element.append(button);
    return value;
  });

  function update(): void {
    rows.forEach((row, i) => {
      const current = row.get();
      // The site may have set a speed that is not one of ours.
      buttons[i]!.textContent = row.names[row.choices.indexOf(current)] ?? `${current}x`;
    });
  }

  return { element, update };
}
