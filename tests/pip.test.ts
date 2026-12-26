import { Window as HappyWindow } from "happy-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { formatTime } from "../src/lib/pip/controls";
import { closeCaptionedPip, openCaptionedPip } from "../src/lib/pip/window";
import { youtube } from "../src/lib/sites/youtube";
import { fakeLayout, fakeVideo } from "./helpers";

const { sent } = vi.hoisted(() => ({ sent: vi.fn(async (_message: unknown) => true) }));
vi.mock("wxt/browser", () => ({
  browser: {
    runtime: { sendMessage: sent },
    storage: { local: { get: async () => ({}), set: async () => {} } },
  },
}));

let pip: Window;

beforeEach(() => {
  fakeLayout();
  pip = new HappyWindow() as unknown as Window;
  (window as any).documentPictureInPicture = { requestWindow: async () => pip };
  document.body.innerHTML = `<div id="player"></div>
    <div class="caption-window"><span class="ytp-caption-segment">First line</span></div>`;
});

afterEach(() => closeCaptionedPip());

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

test("formats times", () => {
  expect(formatTime(5)).toBe("0:05");
  expect(formatTime(3725)).toBe("1:02:05");
});
