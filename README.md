<p align="center">
  <img src="src/public/assets/icon128.png" width="96" alt="">
</p>

<h1 align="center">Picture-in-Picture with Captions</h1>

<p align="center">Subtitles and playback controls in a floating window, for YouTube and Netflix.</p>

## Install

Requires Node 22+ and pnpm.

```sh
pnpm install
pnpm build
```

Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and
select `.output/chrome-mv3`.

## Use

Click the toolbar button or press `Alt+P`. Do it again to close the window.

| Action | Key |
|---|---|
| Play or pause | `Space`, `K` |
| Skip 10 seconds | `J`, `L` |
| Skip 5 seconds | Left, Right |
| Volume, mute | Up, Down, `M` |
| Subtitles | `C` |
| Replay the last line | `R` |
| Slower, faster | `<`, `>` |

- The settings button sets speed and subtitle size, background, color and
  position.
- Choose the subtitle language in the site's player.
- Automatic picture-in-picture on tab switch can be turned off by
  right-clicking the toolbar button.
- Other sites get Chrome's standard picture-in-picture.

## Limits

- Chrome always shows the site address above the window.
- While you resize, the picture is cropped to fill the window. Click inside to
  restore the video's shape.
- Netflix image-based subtitles cannot be shown.
- Netflix seeking uses an undocumented API and may stop working.
- Site redesigns can break subtitle detection.
- DRM is not bypassed.

## Develop

```sh
pnpm dev
pnpm compile
pnpm test
```

| Path | Contents |
|---|---|
| `src/entrypoints/` | Background, injected scripts, Netflix bridge |
| `src/lib/sites/` | One adapter per site |
| `src/lib/pip/` | Window, captions, controls |

## License

[Apache 2.0](LICENSE). Based on
[GoogleChromeLabs/picture-in-picture-chrome-extension](https://github.com/GoogleChromeLabs/picture-in-picture-chrome-extension).
