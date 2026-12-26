import { browser } from "wxt/browser";
import { loadPrefs, savePrefs } from "../../lib/pip/prefs";
import { CAPTION_ROWS } from "../../lib/pip/settings";

const SKIPS = [5, 10, 15, 30];

function fill(select: HTMLSelectElement, values: readonly (string | number)[], names: readonly string[]) {
  values.forEach((value, i) => select.add(new Option(names[i], String(value))));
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
    prefs.skip = Number(skip.value);
    savePrefs(prefs);
  });

  for (const row of CAPTION_ROWS) {
    const label = document.createElement("label");
    const select = document.createElement("select");
    fill(select, row.choices, row.names);
    select.value = String(prefs[row.key]);
    select.addEventListener("change", () => {
      const choices: readonly (string | number)[] = row.choices;
      Object.assign(prefs, { [row.key]: choices.find((c) => String(c) === select.value) });
      savePrefs(prefs);
    });
    label.append(row.label, select);
    document.getElementById("captions")!.append(label);
  }
}

main();
