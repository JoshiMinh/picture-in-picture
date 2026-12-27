import { beforeEach, expect, test, vi } from "vitest";
import { getSite } from "../src/lib/sites";
import { netflix } from "../src/lib/sites/netflix";
import { stepShort } from "../src/lib/sites/shorts";
import { BRIDGE_EVENT, READY_ATTRIBUTE, TRACKS_ATTRIBUTE } from "../src/lib/sites/bridge";
import { youtube } from "../src/lib/sites/youtube";
import { findVisibleVideo } from "../src/lib/video";
import { fakeLayout, fakeVideo } from "./helpers";

beforeEach(() => {
  fakeLayout();
  document.body.innerHTML = "";
  document.documentElement.removeAttribute(READY_ATTRIBUTE);
});

test("recognizes only YouTube and Netflix hostnames", () => {
  expect(getSite("www.youtube.com")?.id).toBe("youtube");
  expect(getSite("netflix.com")?.id).toBe("netflix");
  expect(getSite("notnetflix.com")).toBeUndefined();
  expect(getSite("youtube.com.example.org")).toBeUndefined();
});

test("keeps YouTube caption lines and skips hidden ones", () => {
  document.body.innerHTML = `
    <div class="caption-window">
      <span class="caption-visual-line"><span class="ytp-caption-segment">Hello</span><span class="ytp-caption-segment"> world</span></span>
      <span class="caption-visual-line"><span class="ytp-caption-segment">again</span></span>
    </div>
    <div hidden><span class="ytp-caption-segment">hidden</span></div>`;
  expect(youtube.readCaption(document)).toBe("Hello world\nagain");
});

test("keeps Netflix <br> line breaks", () => {
  document.body.innerHTML = `
    <div class="player-timedtext-text-container"><span><span>First line</span><br><span>second </span><i>line</i></span></div>`;
  expect(netflix.readCaption(document)).toBe("First line\nsecond line");
});

test("presses the YouTube subtitles button only when captions are off", () => {
  document.body.innerHTML = `<button class="ytp-subtitles-button" aria-pressed="false"></button>`;
  const button = document.querySelector("button")!;
  const click = vi.fn(() => button.setAttribute("aria-pressed", "true"));
  button.addEventListener("click", click);
  youtube.enableCaptions(document);
  youtube.enableCaptions(document);
  expect(click).toHaveBeenCalledTimes(1);
  expect(youtube.captionsOn(document)).toBe(true);
});

test("never seeks Netflix through the video element", () => {
  const video = fakeVideo(document, { currentTime: 5 });
  const commands: unknown[] = [];
  const listener = (event: Event) => commands.push(JSON.parse((event as CustomEvent).detail));
  document.addEventListener(BRIDGE_EVENT, listener);
  expect(netflix.canSeek(document)).toBe(false);
  netflix.seek(video, -3);
  document.removeEventListener(BRIDGE_EVENT, listener);
  expect(video.currentTime).toBe(5);
  expect(commands).toContainEqual({ type: "seek", seconds: 0 });
});

test("prefers a playing visible video", () => {
  const paused = fakeVideo(document, { paused: true });
  const playing = fakeVideo();
  const unloaded = fakeVideo(document, { readyState: 0 });
  document.body.append(paused, unloaded, playing);
  expect(findVisibleVideo(document)).toBe(playing);
});

test("lists subtitle tracks published by the bridge", () => {
  const tracks = { current: "en", list: [{ id: "en", label: "English" }] };
  document.documentElement.setAttribute(TRACKS_ATTRIBUTE, JSON.stringify(tracks));
  expect(netflix.tracks(document)).toEqual(tracks);
  document.documentElement.removeAttribute(TRACKS_ATTRIBUTE);
  expect(netflix.tracks(document)).toBeUndefined();
});

test("loads the neighbouring Short, even without scroll animation", () => {
  document.body.innerHTML = "<ytd-shorts></ytd-shorts><div id='shorts-player'></div>";
  const seekTo = vi.fn();
  Object.assign(document.getElementById("shorts-player")!, { seekTo });
  const loadVideo = vi.fn();
  const shorts = { index: 0, shortsProcessedSequence: [1, 2], loadVideo };
  Object.assign(document.querySelector("ytd-shorts")!, { polymerController: shorts });

  stepShort(document, 1);
  expect(loadVideo).toHaveBeenCalledWith(1);
  stepShort(document, -1);
  expect(seekTo).toHaveBeenCalledWith(0);
  expect(loadVideo).toHaveBeenCalledTimes(1);
});

test("restarts the video when YouTube has no previous one", () => {
  const video = fakeVideo(document, { currentTime: 30 });
  youtube.previous(document, video);
  expect(video.currentTime).toBe(0);
});