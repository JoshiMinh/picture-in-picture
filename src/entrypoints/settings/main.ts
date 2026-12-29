import { browser } from "wxt/browser";
import { CAPTION_ROWS, loadPrefs, savePrefs, type CaptionPrefs } from "../../lib/pip/prefs";

const SKIPS = [5, 10, 15, 30];

function fill(select: HTMLSelectElement, values: readonly (string | number)[], names: readonly string[]) {
  values.forEach((value, i) => select.add(new Option(names[i], String(value))));
}

async function save(change: Partial<CaptionPrefs>): Promise<void> {
  savePrefs({ ...(await loadPrefs()), ...change });
}

async function main(): Promise<void> {
  const prefs = await loadPrefs();

  const autoPip = document.getElementById("autoPip") as HTMLInputElement;
  const stored = await browser.storage.local.get({ autoPip: true });
  autoPip.checked = !!stored.autoPip;
  autoPip.addEventListener("change", () => browser.storage.local.set({ autoPip: autoPip.checked }));

  const skip = document.getElementById("skip") as HTMLSelectElement;
  fill(skip, SKIPS, SKIPS.map((seconds) => `${seconds} seconds`));
  skip.value = String(prefs.skip);
  skip.addEventListener("change", () => {
    save({ skip: Number(skip.value) });
  });

  const frameless = document.getElementById("frameless") as HTMLInputElement;
  frameless.checked = prefs.frameless;
  frameless.addEventListener("change", () => {
    save({ frameless: frameless.checked });
  });
  // Firefox cannot open its standard window for an extension.
  if (!document.pictureInPictureEnabled) {
    for (const id of ["framelessRow", "framelessNote"]) document.getElementById(id)!.hidden = true;
  }

  for (const row of CAPTION_ROWS) {
    const label = document.createElement("label");
    const select = document.createElement("select");
    fill(select, row.choices, row.names);
    select.value = String(prefs[row.key]);
    select.addEventListener("change", () => {
      const choices: readonly (string | number)[] = row.choices;
      save({ [row.key]: choices.find((c) => String(c) === select.value) });
    });
    label.append(row.label, select);
    document.getElementById("captions")!.append(label);
  }
}

main();
