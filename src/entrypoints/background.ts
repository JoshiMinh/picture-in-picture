// Copyright 2018 Google LLC
// SPDX-License-Identifier: Apache-2.0
import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { getSite } from "../lib/sites";

const AUTO_PIP = "autoPip";

export default defineBackground(() => {
  browser.action.onClicked.addListener((tab) => {
    const tabId = tab.id;
    if (tabId == null) return;
    let hostname = "";
    try {
      hostname = new URL(tab.url ?? "").hostname;
    } catch {}
    // Not awaited: waiting would use up the click's user activation.
    if (getSite(hostname)?.id === "netflix") injectNetflixBridge(tabId);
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

  function injectNetflixBridge(tabId: number): void {
    browser.scripting
      .executeScript({ target: { tabId }, files: ["/content-scripts/netflix-bridge.js"], world: "MAIN" })
      .catch(() => {});
  }

  // Content scripts only load with a page, so reach the tabs that are already open.
  async function prepareOpenTabs(autoPip: boolean): Promise<void> {
    const tabs = await browser.tabs.query({
      url: ["*://*.youtube.com/*", "*://*.netflix.com/*"],
    });
    for (const { id, url } of tabs) {
      if (id == null || !url) continue;
      if (getSite(new URL(url).hostname)?.id === "netflix") injectNetflixBridge(id);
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
    await applyAutoPip(on);
    await prepareOpenTabs(on);
  });

  browser.runtime.onStartup.addListener(async () => {
    browser.action.setBadgeBackgroundColor({ color: "#4285F4" });
    browser.action.setBadgeTextColor({ color: "#fff" });
    await applyAutoPip(await isAutoPipOn());
  });

  browser.contextMenus.onClicked.addListener(async ({ checked }) => {
    const on = !!checked;
    await browser.storage.local.set({ autoPip: on });
    await applyAutoPip(on);
  });
});
