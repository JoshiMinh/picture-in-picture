const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const support = require("../src/captionSupport.js");
const source = fs.readFileSync(require.resolve("../src/captionPip.js"), "utf8");

function environment({ fail = false } = {}) {
  const listeners = {};
  const video = {
    isConnected: true, readyState: 2, paused: false, controls: false, style: null, disablePictureInPicture: false,
    getBoundingClientRect: () => ({ width: 640, height: 360 }),
    getAttribute() { return this.style; },
    setAttribute(_, value) { this.style = value; },
    removeAttribute() { this.style = null; },
    before(node) {
      node.isConnected = true;
      node.parentNode = { replaceWith: () => {} };
      node.replaceWith = (replacement) => { this.restored = replacement === this; };
    },
    requestPictureInPicture: async () => {},
  };
  let caption = "First line";
  const element = () => ({
    style: {}, children: [], textContent: "",
    append(...children) { this.children.push(...children); },
    addEventListener() {},
    attachShadow() { return element(); },
    remove() {},
  });
  const pipDoc = { head: element(), body: element(), createElement: element };
  const pip = {
    document: pipDoc, closed: false,
    addEventListener: (name, fn) => { listeners[name] = fn; },
    close() { this.closed = true; listeners.pagehide?.(); },
  };
  const doc = {
    querySelectorAll: (selector) => selector === "video" ? [video] :
      [{ textContent: caption, getClientRects: () => [1] }],
    getElementById: () => null, createElement: element,
    createComment: element, documentElement: element(),
  };
  let tick;
  let cleared = false;
  const context = {
    pipCaptionSupport: support, document: doc,
    location: { hostname: "www.youtube.com", href: "https://www.youtube.com/watch?v=1" },
    window: {
      documentPictureInPicture: { requestWindow: async () => {
        if (fail) throw new Error("blocked");
        return pip;
      } },
      addEventListener() {}, removeEventListener() {},
    },
    setInterval: (fn) => { tick = fn; return 1; },
    clearInterval: () => { cleared = true; }, setTimeout() {},
  };
  return { context, pip, pipDoc, video, tick: () => tick(), cleared: () => cleared,
    setCaption: (value) => { caption = value; } };
}

test("updates captions and restores the video when the window closes", async () => {
  const env = environment();
  await vm.runInNewContext(source, env.context);
  const captions = env.pipDoc.body.children[1];
  assert.equal(captions.children[0].textContent, "First line");
  env.setCaption("Second line");
  env.tick();
  assert.equal(captions.children[0].textContent, "Second line");
  env.setCaption("");
  env.tick();
  assert.equal(captions.hidden, true);
  env.pip.close();
  assert.equal(env.video.restored, true);
  assert.equal(env.video.controls, false);
  assert.equal(env.cleared(), true);
});

test("a blocked Document PiP request leaves the video in place", async () => {
  const env = environment({ fail: true });
  await vm.runInNewContext(source, env.context);
  assert.equal(env.video.restored, undefined);
  assert.equal(env.video.controls, false);
  assert.equal(env.context.__extensionCaptionWindow, undefined);
});
