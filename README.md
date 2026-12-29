<p align="center">
  <img src="src/public/assets/icon128.png" width="112" alt="Picture-in-Picture Refined logo">
</p>

<h1 align="center">Picture-in-Picture Refined</h1>

<p align="center">A floating video window with subtitles and real controls, for YouTube and Netflix.</p>

## Features

- Subtitles in the window, with language, size, color, background and position.
- Play, seek, skip, volume, speed, previous and next, skip intro or ad.
- Replay the last subtitle line.
- Drag the picture to move the window; it keeps the video's shape.
- Optional automatic picture-in-picture when you switch tabs.
- Optional frameless window for YouTube, with no bar above the picture.
- Other sites get Chrome's standard picture-in-picture, with subtitles copied from
  common players (JW Player, ArtPlayer, Plyr, Video.js, Shaka, DPlayer, Flowplayer).

## Install

Requires Chrome 116+ or Firefox 151+. To build, Node 22+ and pnpm.

```sh
pnpm install
pnpm build
```

In Chrome, open `chrome://extensions`, turn on Developer mode, choose **Load
unpacked** and select `.output/chrome-mv3`.

For Firefox, run `pnpm zip:firefox`, open `about:debugging`, choose **This
Firefox**, **Load Temporary Add-on** and select
`.output/firefox-mv3/manifest.json`. The Firefox build is new and has had less
testing than Chrome.

## Use

Click the toolbar button or press `Alt+P`. Do it again to close the window.
In the window, the speed button changes the speed and **CC** turns subtitles off
or picks their language. Right-click the toolbar button and choose **Settings**
for automatic picture-in-picture, skip length and subtitle style.

**Frameless window on YouTube**, also in Settings, uses Chrome's standard window.
Subtitles are painted into the picture in your chosen style. Turn them on and pick
their language in the YouTube player. The window has Chrome's buttons instead of
the ones below, and the keys below do not work in it.

| Action | Key |
|---|---|
| Play or pause | `Space`, `K` |
| Back or forward (skip length) | `J`, `L` |
| Back or forward 5 seconds | Left, Right |
| Volume, mute | Up, Down, `M` |
| Subtitles | `C` |
| Replay the last line | `R` |
| Slower, faster | `<`, `>` |

## Limits

- Chrome always shows the site address above the window, except the frameless one.
- The frameless window is not available on Netflix, whose protected video cannot
  be copied, or in Firefox.
- Netflix image-based subtitles cannot be shown.
- Seeking, language and episode controls rely on undocumented site APIs, and site
  redesigns can break subtitle detection.
- DRM is not bypassed.

## Privacy

Picture-in-Picture Refined collects no data. It has no servers, analytics or
tracking, and it sends nothing anywhere.

- Subtitles and video state are read from the open page only to show them in the
  floating window. They are not saved.
- Your settings are stored in Chrome's local extension storage, on your device.
  Removing the extension deletes them.

For questions, open an issue in this repository.

## Develop

```sh
pnpm dev
pnpm compile
pnpm test
pnpm zip
pnpm zip:firefox
```

| Path | Contents |
|---|---|
| `src/entrypoints/` | Background, injected scripts, page bridges, settings |
| `src/lib/sites/` | One adapter per site |
| `src/lib/pip/` | Window, captions, controls |
| `.github/workflows/` | Release packaging |

## Release

Publish a release on GitHub with a tag such as `v1.1`. The workflow takes the
version from the tag, runs the checks, builds and attaches:

| File | Upload to |
|---|---|
| `picture-in-picture-refined-<version>-chrome.zip` | Chrome Web Store |
| `picture-in-picture-refined-<version>-firefox.zip` | Firefox Add-ons |
| `picture-in-picture-refined-<version>-sources.zip` | Firefox Add-ons, when asked for source code |

`<version>` in the file name always has three numbers, such as `1.1.0`. Stores
need each upload to have a higher version than the last. Uploading to the stores
is done by hand.

## Chrome Web Store

Everything to fill in at the
[developer dashboard](https://chrome.google.com/webstore/devconsole). Publishing
needs a developer account (one-time fee) with 2-Step Verification.

### Package

Upload the Chrome zip from the GitHub release, or build it with `pnpm zip` and
take it from `.output/`.

### Store listing

| Field | Value |
|---|---|
| Name (from the package) | Picture-in-Picture Refined |
| Summary (from the package) | Picture-in-picture with subtitles and playback controls for YouTube and Netflix |
| Category | Entertainment |
| Language | English |
| Homepage URL | `https://github.com/JoshiMinh/picture-in-picture` |
| Support URL | `https://github.com/JoshiMinh/picture-in-picture/issues` |
| Mature content | No |

Detailed description:

```text
Watch YouTube and Netflix in a floating window that keeps your subtitles.

- Subtitles with your choice of language, size, color, background and position
- Play, seek, skip, volume and speed
- Previous and next video or episode, skip intro and skip ad
- Replay the last subtitle line
- Drag the picture to move the window; it keeps the video's shape
- Optional automatic picture-in-picture when you switch tabs
- Keyboard shortcuts, including Alt+P to open and close

Other websites get Chrome's standard picture-in-picture.

No data is collected. This extension is not affiliated with or endorsed by
YouTube, Google or Netflix.
```

### Images

| Asset | Size | Required | Status |
|---|---|---|---|
| Store icon | 128x128 PNG | Yes | In the package |
| Screenshots, 1 to 5 | 1280x800 or 640x400 | Yes | Take them before submitting |
| Small promo tile | 440x280 PNG or JPEG | No, but it helps ranking | Not made |
| Marquee promo tile | 1400x560 PNG or JPEG | No | Not needed |

Use only pictures you have the right to show.

### Privacy tab

**Single purpose**

```text
Show the video on the current page in a floating picture-in-picture window, with
its subtitles and playback controls.
```

**Permission justifications**

| Permission | Justification |
|---|---|
| `contextMenus` | Adds the automatic picture-in-picture switch and the Settings entry to the toolbar button's menu. |
| `scripting` | Opens picture-in-picture when the user clicks the button or presses the shortcut, and registers the automatic picture-in-picture script when that option is on. |
| `storage` | Saves the user's subtitle, skip and automatic picture-in-picture settings on the device. |
| Host access (`<all_urls>`) | Videos can be on any website. Automatic picture-in-picture must be ready on the page before the user leaves the tab, and the YouTube and Netflix controls work with the player on those pages. |

**Remote code:** No. All code is in the package.

**Data usage:** tick no data types, then tick all the certifications.

**Privacy policy URL:**
`https://github.com/JoshiMinh/picture-in-picture#privacy`

### Distribution

Visibility Public (or Unlisted to share by link only), all regions, free.
Access to all sites usually means a longer review.

## Firefox Add-ons

Submit at the [developer hub](https://addons.mozilla.org/developers/). Use the
same name, summary, description, screenshots and privacy text as above.

| Field | Value |
|---|---|
| Category | Photos, Music & Videos |
| License | Apache License 2.0 |
| Data collection | None (declared in the manifest) |
| Source code | Upload the sources zip |

Note to reviewers:

```text
Build with Node 22 and pnpm: pnpm install && pnpm zip:firefox
The output is in .output/firefox-mv3.
```

## License

[Apache 2.0](LICENSE). Based on
[GoogleChromeLabs/picture-in-picture-chrome-extension](https://github.com/GoogleChromeLabs/picture-in-picture-chrome-extension).
YouTube and Netflix are trademarks of their owners; this project is not
affiliated with them.
