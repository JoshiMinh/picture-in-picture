import { expect, test, vi } from "vitest";
import { paint, readCaption, withCaptions } from "../src/lib/mirror";
import { fakeLayout, fakeVideo } from "./helpers";

test("reads the subtitle a player draws on the page", () => {
  fakeLayout();
  document.body.innerHTML = `<div class="jw-captions"></div><div class="art-subtitle" hidden></div>`;
  document.querySelector<HTMLElement>(".jw-captions")!.innerText = " Wow! ";
  document.querySelector<HTMLElement>(".art-subtitle")!.innerText = "Off screen";
  expect(readCaption(document)).toBe("Wow!");
});

test("paints the subtitle over the frame, wrapping long lines", () => {
  const context = {
    canvas: { width: 100, height: 100 },
    drawImage: vi.fn(),
    measureText: (text: string) => ({ width: text.length * 10 }),
    fillRect: vi.fn(),
    fillText: vi.fn(),
  };
  paint(context as unknown as CanvasRenderingContext2D, fakeVideo(), "one two three");
  expect(context.drawImage).toHaveBeenCalled();
  expect(context.fillText.mock.calls.map(([text]) => text)).toEqual(["one two", "three"]);
});

test("leaves videos without a subtitle layer alone", async () => {
  document.body.innerHTML = "";
  const video = fakeVideo();
  expect(await withCaptions(video)).toBe(video);
});
