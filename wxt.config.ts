import { resolve } from "node:path";
import { defineConfig } from "wxt";

export default defineConfig({
  srcDir: "src",
  publicDir: "src/public",
  imports: false,
  hooks: {
    // The package carries the licence with it.
    "build:publicAssets": (_wxt, files) => {
      files.push({ absoluteSrc: resolve("LICENSE"), relativeDest: "LICENSE" });
    },
  },
  manifest: ({ browser }) => ({
    name: "Picture-in-Picture Refined",
    // Releases take their version from the Git tag.
    version: process.env.RELEASE_VERSION ?? "1.4",
    ...(browser === "firefox" && {
      browser_specific_settings: {
        gecko: {
          id: "picture-in-picture-refined@joshiminh",
          // The first Firefox with Document Picture-in-Picture.
          strict_min_version: "151.0",
          data_collection_permissions: { required: ["none"] },
        },
      },
    }),
    description: "Picture-in-picture with subtitles and playback controls for YouTube and Netflix",
    icons: {
      16: "assets/icon16.png",
      32: "assets/icon32.png",
      48: "assets/icon48.png",
      128: "assets/icon128.png",
    },
    action: { default_icon: { 16: "assets/icon16.png", 32: "assets/icon32.png" } },
    commands: {
      _execute_action: {
        suggested_key: { windows: "Alt+P", mac: "Alt+P", chromeos: "Alt+P", linux: "Alt+P" },
      },
    },
    permissions: ["contextMenus", "scripting", "storage"],
    host_permissions: ["<all_urls>"],
  }),
});
