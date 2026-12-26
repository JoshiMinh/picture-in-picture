// Copyright 2018 Google LLC
// SPDX-License-Identifier: Apache-2.0
import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { pickPipWindow, type MoveMessage } from "../lib/pip/drag";
import { getSite } from "../lib/sites";

const AUTO_PIP = "autoPip";
const SETTINGS = "settings";

export default defineBackground(() => {
  browser.action.onClicked.addListener((tab) => {
    const tabId = tab.id;
    if (tabId == null) return;
    let hostname = "";
    try {
      hostname = new URL(tab.url ?? "").hostname;
    } catch {}
    // Not awaited: waiting would use up the click's user activation.
    const site = getSite(hostname);
    if (site) injectBridge(tabId, site.id);
    browser.scripting
      .executeScript({
        // Captioned PiP needs the top frame; native PiP may live in an iframe.
        target: getSite(hostname) ? { tabId } : { tabId, allFrames: true },
        files: ["/pip.js"],
      })
      .catch(() => {
        browser.action.setBadgeText({ tabId, text: "!" });
        browser.action.setTitle({ tabId, title: "Picture-in-picture is unavailable on this page" });
      });
  });

  function injectBridge(tabId: number, site: "youtube" | "netflix"): void {
    browser.scripting
      .executeScript({ target: { tabId }, files: [`/content-scripts/${site}-bridge.js`], world: "MAIN" })
      .catch(() => {});
  }

  // Content scripts only load with a page, so reach the tabs that are already open.
  async function prepareOpenTabs(autoPip: boolean): Promise<void> {
    const tabs = await browser.tabs.query({
      url: ["*://*.youtube.com/*", "*://*.netflix.com/*"],
    });
    for (const { id, url } of tabs) {
      if (id == null || !url) continue;
      const site = getSite(new URL(url).hostname);
      if (site) injectBridge(id, site.id);
      if (autoPip) {
        browser.scripting
          .executeScript({ target: { tabId: id }, files: ["/content-scripts/auto-pip.js"] })
          .catch(() => {});
      }
    }
  }

  async function isAutoPipOn(): Promise<boolean> {
    const { autoPip } = await browser.storage.local.get({ autoPip: true });
    return autoPip as boolean;
  }

  async function applyAutoPip(on: boolean): Promise<void> {
    browser.action.setTitle({ title: `Automatic picture-in-picture (${on ? "on" : "off"})` });
    browser.action.setBadgeText({ text: on ? "★" : "" });
    const registered = await browser.scripting.getRegisteredContentScripts({ ids: [AUTO_PIP] });
    if (on && registered.length === 0) {
      await browser.scripting.registerContentScripts([
        {
          id: AUTO_PIP,
          js: ["content-scripts/auto-pip.js"],
          matches: ["<all_urls>"],
          runAt: "document_start",
        },
      ]);
    } else if (!on && registered.length > 0) {
      await browser.scripting.unregisterContentScripts({ ids: [AUTO_PIP] });
    }
  }

  browser.runtime.onInstalled.addListener(async () => {
    const on = await isAutoPipOn();
    await browser.contextMenus.removeAll();
    browser.contextMenus.create({
      id: AUTO_PIP,
      contexts: ["action"],
      title: "Automatic picture-in-picture (BETA)",
      type: "checkbox",
      checked: on,
    });
    browser.contextMenus.create({ id: SETTINGS, contexts: ["action"], title: "Settings" });
    await applyAutoPip(on);
    await prepareOpenTabs(on);
  });

  browser.runtime.onStartup.addListener(async () => {
    browser.action.setBadgeBackgroundColor({ color: "#4285F4" });
    browser.action.setBadgeTextColor({ color: "#fff" });
    await applyAutoPip(await isAutoPipOn());
  });

  // Moves the PiP window while its picture is being dragged.
  let dragging: { key: string; window: Promise<{ id?: number; width?: number; height?: number } | undefined> };
  async function movePip(message: MoveMessage, tabId: number): Promise<void> {
    const key = `${tabId}:${message.drag}`;
    if (dragging?.key !== key) {
      dragging = {
        key,
        window: browser.windows.getAll().then((all) => pickPipWindow(all, message.from)),
      };
    }
    const target = await dragging.window;
    if (target?.id == null) return;
    // Passing the starting size stops it from creeping while moving.
    const { width = target.width, height = target.height } = message;
    await browser.windows.update(target.id, { left: message.left, top: message.top, width, height });
  }

  browser.runtime.onMessage.addListener((message: MoveMessage, sender, sendResponse) => {
    if (message?.type !== "pip-move" || sender.tab?.id == null) return;
    movePip(message, sender.tab.id)
      .catch(() => {})
      .finally(() => sendResponse(true));
    return true;
  });

  // A separate window, not a toolbar popup: the toolbar click must stay PiP.
  browser.contextMenus.onClicked.addListener(({ menuItemId, checked }) => {
    if (menuItemId === SETTINGS) {
      browser.windows.create({ url: "/settings.html", type: "popup", width: 340, height: 480 });
    } else {
      browser.storage.local.set({ autoPip: !!checked });
    }
  });

  browser.storage.onChanged.addListener(async (changes) => {
    if (!changes.autoPip) return;
    const on = !!changes.autoPip.newValue;
    await browser.contextMenus.update(AUTO_PIP, { checked: on }).catch(() => {});
    await applyAutoPip(on);
  });
});
