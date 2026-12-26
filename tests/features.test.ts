import { expect, test, vi } from "vitest";
import { createLineTracker } from "../src/lib/pip/lines";
import { readPrefs } from "../src/lib/pip/prefs";
import { createSettings } from "../src/lib/pip/settings";
import { defaultPrefs } from "../src/lib/pip/prefs";

vi.mock("wxt/browser", () => ({ browser: {} }));

test("replays the current line, or the one before when it just started", () => {
  const lines = createLineTracker();
  lines.record("first line", 10);
  lines.record("second", 20);
  lines.record("second line grows", 21.5);
  expect(lines.replayFrom(25)).toBeCloseTo(19.8);
  expect(lines.replayFrom(20.5)).toBeCloseTo(9.8);
  expect(lines.replayFrom(5)).toBeUndefined();
  lines.clear();
  expect(lines.replayFrom(25)).toBeUndefined();
});

test("steps through speed and subtitle settings", () => {
  const prefs = { ...defaultPrefs };
  let speed = 1;
  const saved = vi.fn();
  const picked: string[] = [];
  const settings = createSettings({
    doc: document,
    prefs,
    getSpeed: () => speed,
    setSpeed: (value) => (speed = value),
    getTracks: () => ({ current: "en", list: [{ id: "en", label: "English" }, { id: "vi", label: "Vietnamese" }] }),
    setTrack: (id) => picked.push(id),
    onPrefsChange: saved,
  });
  settings.update();
  const rows = settings.element.querySelectorAll("button");
  rows[1]!.click();
  rows[3]!.click();
  expect(speed).toBe(1.25);
  expect(prefs.background).toBe(1);
  expect(rows[3]!.textContent).toBe("Background100%");
  expect(saved).toHaveBeenCalledTimes(1);

  expect(rows[0]!.textContent).toBe("LanguageEnglish");
  rows[0]!.click();
  const buttons = Array.from(settings.element.querySelectorAll("button"));
  buttons.find((b) => b.textContent === "Vietnamese")!.click();
  expect(picked).toEqual(["vi"]);
});

test("reads the old on/off background setting", () => {
  expect(readPrefs({ background: false }).background).toBe(0);
  expect(readPrefs({ background: true }).background).toBe(0.75);
});
