const test = require("node:test");
const assert = require("node:assert/strict");
const { getSite, joinCaptionText, readCaption, selectVideo } = require("../src/captionSupport.js");

test("recognizes only YouTube and Netflix hostnames", () => {
  assert.equal(getSite("www.youtube.com"), "youtube");
  assert.equal(getSite("netflix.com"), "netflix");
  assert.equal(getSite("notnetflix.com"), null);
  assert.equal(getSite("youtube.com.example.org"), null);
});

test("reads visible site captions and clears them when removed", () => {
  let selector;
  let elements = [
    { textContent: " Hello  ", getClientRects: () => [1] },
    { textContent: "world", getClientRects: () => [1] },
    { textContent: "hidden", getClientRects: () => [] },
  ];
  const doc = { querySelectorAll: (value) => { selector = value; return elements; } };
  assert.equal(readCaption(doc, "youtube"), "Hello world");
  assert.equal(selector, ".ytp-caption-segment");
  elements = [];
  assert.equal(readCaption(doc, "netflix"), "");
  assert.equal(selector, ".player-timedtext-text-container");
  assert.equal(joinCaptionText(["  ", "a\nb"]), "a b");
});

test("prefers a playing visible video over a larger paused or hidden video", () => {
  const video = (width, height, paused, readyState = 2) => ({
    paused, readyState, getBoundingClientRect: () => ({ width, height }),
  });
  const playing = video(300, 200, false);
  assert.equal(selectVideo([video(900, 600, true), video(0, 0, false), playing]), playing);
  assert.equal(selectVideo([video(100, 100, false, 0)]), undefined);
});
