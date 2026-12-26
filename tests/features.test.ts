import { Window as HappyWindow } from "happy-dom";
import { expect, test, vi } from "vitest";
import { enableDrag, pickPipWindow } from "../src/lib/pip/drag";
import { createLineTracker } from "../src/lib/pip/lines";
import { readPrefs } from "../src/lib/pip/prefs";
import { createSettings } from "../src/lib/pip/settings";
import { defaultPrefs } from "../src/lib/pip/prefs";

const { sent } = vi.hoisted(() => ({ sent: vi.fn(async (_message: unknown) => true) }));
vi.mock("wxt/browser", () => ({ browser: { runtime: { sendMessage: sent } } }));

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

test("finds the PiP window among the always-on-top ones", () => {
  const from = { left: 100, top: 100, width: 480, height: 300 };
  const windows = [
    { id: 1, ...from, alwaysOnTop: false },
    { id: 2, left: 900, top: 500, width: 480, height: 300, alwaysOnTop: true },
    { id: 3, left: 101, top: 100, width: 480, height: 300, alwaysOnTop: true },
  ];
  expect(pickPipWindow(windows, from)?.id).toBe(3);
});

test("dragging the picture asks to move the window and is not a click", async () => {
  const frame = new HappyWindow() as unknown as Window;
  const doc = frame.document;
  const video = doc.createElement("video");
  doc.body.append(video);
  const clicked = vi.fn();
  video.addEventListener("click", clicked);
  enableDrag(frame);
  const fire = (type: string, x: number) =>
    video.dispatchEvent(
      Object.assign(new (frame as any).Event(type, { bubbles: true }), {
        button: 0, buttons: 1, screenX: x, screenY: 0, pointerId: 1,
      }),
    );
  fire("pointerdown", 10);
  fire("pointermove", 60);
  fire("pointerup", 60);
  fire("click", 60);
  expect(clicked).not.toHaveBeenCalled();
  expect(sent).toHaveBeenCalledWith(expect.objectContaining({ type: "pip-move" }));
});
