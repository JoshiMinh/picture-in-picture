import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { paint } from "../src/lib/mirror";
import { isNativeActive } from "../src/lib/native";
import { togglePip } from "../src/lib/pip/toggle";
import { fakeLayout, fakeVideo } from "./helpers";

const { stored } = vi.hoisted(() => ({ stored: {} as Record<string, unknown> }));
vi.mock("wxt/browser", () => ({
  browser: {
    runtime: { sendMessage: async () => true },
    storage: { local: { get: async () => ({ ...stored }), set: async () => {} } },
  },
}));

const context = {
  canvas: { width: 1000, height: 1000 },
  drawImage: vi.fn(),
  measureText: (text: string) => ({ width: text.length * 10 }),
  fillRect: vi.fn(),
  fillText: vi.fn(),
  fillStyle: "",
};
const shown: HTMLVideoElement[] = [];
const exit = vi.fn(async () => {
  shown.pop()!.dispatchEvent(new Event("leavepictureinpicture"));
});

beforeEach(() => {
  fakeLayout();
  vi.stubGlobal("location", { hostname: "www.youtube.com" });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  Object.assign(document, { pictureInPictureEnabled: true, exitPictureInPicture: exit });
  stored.captionPrefs = { frameless: true };
  HTMLCanvasElement.prototype.getContext = (() => context) as never;
  HTMLCanvasElement.prototype.captureStream = () => new MediaStream();
  HTMLMediaElement.prototype.play = async () => {};
  HTMLVideoElement.prototype.requestPictureInPicture = async function () {
    shown.push(this);
    this.dispatchEvent(new Event("enterpictureinpicture"));
    return {} as PictureInPictureWindow;
  };
  document.body.innerHTML = "";
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test("opens a subtitled copy in the standard window and closes it again", async () => {
  const video = fakeVideo();
  document.body.append(video);
  await togglePip();
  expect(shown).toHaveLength(1);
  expect(shown[0]).not.toBe(video);
  expect(video.parentElement).toBe(document.body);
  expect(isNativeActive()).toBe(true);
  // Turned on after opening, the subtitles still have a layer to be hidden in.
  expect(document.documentElement.textContent).toContain(".ytp-caption-window-container");

  await togglePip();
  expect(exit).toHaveBeenCalled();
  expect(isNativeActive()).toBe(false);
  expect(document.documentElement.textContent).not.toContain(".ytp-caption-window-container");
});

test("redraws the paused window after a seek without starting the video", async () => {
  const video = fakeVideo(document, { paused: true });
  const start = vi.fn(async () => {});
  video.play = start;
  document.body.append(video);
  await togglePip();
  const copy = shown[0]!;
  Object.defineProperty(copy, "paused", { value: false, configurable: true });
  const redraw = vi.fn(async () => void copy.dispatchEvent(new Event("play")));
  copy.play = redraw;

  video.dispatchEvent(new Event("seeked"));
  expect(redraw).toHaveBeenCalled();
  expect(start).not.toHaveBeenCalled();
  await togglePip();
});

test("shows protected video itself, since a copy would be black", async () => {
  const video = fakeVideo(document, { mediaKeys: {} });
  document.body.append(video);
  await togglePip();
  expect(shown[0]).toBe(video);
  await togglePip();
});

test("paints in the chosen subtitle style", () => {
  const video = fakeVideo();
  const style = { show: true, size: "l", background: 0, color: "yellow", position: "top" } as const;
  paint(context as unknown as CanvasRenderingContext2D, video, "Hi", style);
  expect(context.fillStyle).toBe("#ffe45c");
  expect(context.fillText.mock.calls[0]![2]).toBeLessThan(200);

  context.fillText.mockClear();
  paint(context as unknown as CanvasRenderingContext2D, video, "Hi", { ...style, show: false });
  expect(context.fillText).not.toHaveBeenCalled();
});
