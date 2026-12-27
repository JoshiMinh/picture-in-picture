import { Window as HappyWindow } from "happy-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { formatTime } from "../src/lib/pip/controls";
import { closeCaptionedPip, openCaptionedPip } from "../src/lib/pip/window";
import { TRACKS_ATTRIBUTE } from "../src/lib/sites/bridge";
import { youtube } from "../src/lib/sites/youtube";
import { fakeLayout, fakeVideo } from "./helpers";

const { sent, stored } = vi.hoisted(() => ({
  sent: vi.fn(async (_message: unknown) => true),
  stored: {} as Record<string, unknown>,
}));
vi.mock("wxt/browser", () => ({
  browser: {
    runtime: { sendMessage: sent },
    storage: {
      local: {
        get: async () => ({ ...stored }),
        set: async (items: object) => void Object.assign(stored, items),
      },
    },
  },
}));

let pip: Window;

beforeEach(() => {
  fakeLayout();
  delete stored.pipBounds;
  pip = new HappyWindow() as unknown as Window;
  (window as any).documentPictureInPicture = { requestWindow: async () => pip };
  document.body.innerHTML = `<div id="player"></div>
    <div class="ytp-caption-window-container">
      <div class="caption-window"><span class="ytp-caption-segment">First line</span></div>
    </div>`;
});

afterEach(() => {
  closeCaptionedPip();
  document.documentElement.removeAttribute(TRACKS_ATTRIBUTE);
});

function mountVideo() {
  const video = fakeVideo(document, { currentTime: 50 });
  video.setAttribute("style", "width: 10px;");
  document.getElementById("player")!.append(video);
  return video;
}

const caption = () => pip.document.querySelector(".captions span")!.textContent;
const button = (label: string) =>
  pip.document.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`)!;

test("moves the video, mirrors captions and restores the page on close", async () => {
  const video = mountVideo();
  await openCaptionedPip(youtube, video);
  expect(video.ownerDocument).toBe(pip.document);
  expect(caption()).toBe("First line");
  const hidden = () =>
    Array.from(document.querySelectorAll("style")).some((s) =>
      s.textContent!.includes(".ytp-caption-window-container"),
    );
  expect(hidden()).toBe(true);

  document.querySelector(".ytp-caption-segment")!.textContent = "Second line";
  await vi.waitFor(() => expect(caption()).toBe("Second line"));

  closeCaptionedPip();
  expect(hidden()).toBe(false);
  expect(video.parentElement?.id).toBe("player");
  expect(video.getAttribute("style")).toBe("width: 10px;");
});

test("skips ten seconds from the controls and the keyboard", async () => {
  const video = mountVideo();
  await openCaptionedPip(youtube, video);
  button("Forward").click();
  expect(video.currentTime).toBe(60);
  pip.document.body.dispatchEvent(new (pip as any).KeyboardEvent("keydown", { key: "j", bubbles: true }));
  expect(video.currentTime).toBe(50);
});

test("the subtitles button hides the mirrored captions", async () => {
  await openCaptionedPip(youtube, mountVideo());
  button("Subtitles").click();
  expect(pip.document.querySelector<HTMLElement>(".captions")!.hidden).toBe(true);
});

test("follows the video when the site replaces its player", async () => {
  const first = mountVideo();
  await openCaptionedPip(youtube, first);
  document.getElementById("player")!.remove();
  const second = fakeVideo();
  document.body.append(second);
  await vi.waitFor(() => expect(second.ownerDocument).toBe(pip.document), { timeout: 2000 });
  expect(first.isConnected).toBe(false);
});

test("leaves the video in place when the request is blocked", async () => {
  (window as any).documentPictureInPicture.requestWindow = async () => {
    throw new Error("blocked");
  };
  const video = mountVideo();
  await openCaptionedPip(youtube, video);
  expect(video.parentElement?.id).toBe("player");
  expect(document.getElementById("__extension_pip_notice")).not.toBeNull();
});

test("opens at the video's ratio and asks to reshape after a resize", async () => {
  const request = vi.fn(async (_options: object) => pip);
  (window as any).documentPictureInPicture.requestWindow = request;
  await openCaptionedPip(youtube, mountVideo());
  expect(request).toHaveBeenCalledWith({
    width: 640,
    height: 360,
    preferInitialWindowPlacement: true,
  });

  const sizes = { innerWidth: 640, innerHeight: 640, outerWidth: 656, outerHeight: 680 };
  for (const [key, value] of Object.entries(sizes)) {
    Object.defineProperty(pip, key, { value, configurable: true });
  }
  pip.dispatchEvent(new (pip as any).Event("resize"));
  // Same area at 16:9, plus the window frame.
  await vi.waitFor(() =>
    expect(sent).toHaveBeenCalledWith(
      expect.objectContaining({ type: "pip-move", width: 853 + 16, height: 480 + 40 }),
    ),
  );
});

test("reopens where the window was closed", async () => {
  const bounds = { screenX: 900, screenY: 120, outerWidth: 340, outerHeight: 600 };
  for (const [key, value] of Object.entries(bounds)) {
    Object.defineProperty(pip, key, { value, configurable: true });
  }
  await openCaptionedPip(youtube, mountVideo());
  // Saving starts once the window has been put in place.
  await new Promise((resolve) => setTimeout(resolve, 20));
  closeCaptionedPip();
  const saved = { left: 900, top: 120, width: 340, height: 600 };
  await vi.waitFor(() => expect(stored.pipBounds).toEqual(saved));

  pip = new HappyWindow() as unknown as Window;
  sent.mockClear();
  await openCaptionedPip(youtube, mountVideo());
  await vi.waitFor(() =>
    expect(sent).toHaveBeenCalledWith(expect.objectContaining({ type: "pip-move", ...saved })),
  );
});

test("reads subtitles only when the subtitle layer changes", async () => {
  await openCaptionedPip(youtube, mountVideo());
  await new Promise((resolve) => setTimeout(resolve, 20));
  const read = vi.spyOn(youtube, "readCaption");
  document.body.append(document.createElement("div"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(read).not.toHaveBeenCalled();
  read.mockRestore();
});

test("does not swap to a paused video while its own one loads", async () => {
  const video = mountVideo();
  await openCaptionedPip(youtube, video);
  Object.defineProperty(video, "readyState", { value: 0, configurable: true });
  document.body.append(fakeVideo(document, { paused: true }));
  await new Promise((resolve) => setTimeout(resolve, 700));
  expect(video.ownerDocument).toBe(pip.document);
});

test("a click on the picture plays or pauses", async () => {
  const video = mountVideo();
  const pause = vi.fn();
  video.pause = pause;
  await openCaptionedPip(youtube, video);
  video.dispatchEvent(new (pip as any).MouseEvent("click", { bubbles: true }));
  expect(pause).toHaveBeenCalledTimes(1);
});

const menu = () => pip.document.querySelector<HTMLElement>(".menu")!;
const choose = (label: string) =>
  Array.from(menu().querySelectorAll("button"))
    .find((item) => item.textContent === label)!
    .click();

test("the speed button lists speeds and applies one", async () => {
  const video = mountVideo();
  await openCaptionedPip(youtube, video);
  button("Speed").click();
  expect(menu().hidden).toBe(false);
  choose("1.5x");
  expect(video.playbackRate).toBe(1.5);
  expect(menu().hidden).toBe(true);
  expect(button("Speed").textContent).toBe("1.5x");
});

test("the subtitles button lists Off, the languages and Style", async () => {
  document.documentElement.setAttribute(
    TRACKS_ATTRIBUTE,
    JSON.stringify({ current: "en", list: [{ id: "en", label: "English" }] }),
  );
  await openCaptionedPip(youtube, mountVideo());
  const captions = pip.document.querySelector<HTMLElement>(".captions")!;
  button("Subtitles").click();
  expect(Array.from(menu().children, (item) => item.textContent)).toEqual(["Off", "English", "Style..."]);
  choose("Off");
  expect(captions.hidden).toBe(true);
  button("Subtitles").click();
  choose("Style...");
  expect(sent).toHaveBeenCalledWith({ type: "pip-settings" });
});

test("a click on the picture closes an open list without pausing", async () => {
  const video = mountVideo();
  video.pause = vi.fn();
  await openCaptionedPip(youtube, video);
  button("Speed").click();
  video.dispatchEvent(new (pip as any).MouseEvent("click", { bubbles: true }));
  expect(menu().hidden).toBe(true);
  expect(video.pause).not.toHaveBeenCalled();
});

test("a mouse click leaves no focus, and arrows walk an open list", async () => {
  const video = mountVideo();
  video.volume = 0.5;
  await openCaptionedPip(youtube, video);
  const press = new (pip as any).MouseEvent("mousedown", { bubbles: true, cancelable: true });
  button("Speed").dispatchEvent(press);
  expect(press.defaultPrevented).toBe(true);

  button("Speed").click();
  const arrow = new (pip as any).KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true });
  pip.document.body.dispatchEvent(arrow);
  expect(pip.document.activeElement).toBe(menu().querySelector("button"));
  expect(video.volume).toBe(0.5);
});

test("formats times", () => {
  expect(formatTime(5)).toBe("0:05");
  expect(formatTime(3725)).toBe("1:02:05");
});
