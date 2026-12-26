# Picture-in-Picture with Captions

A Chrome extension that keeps subtitles and playback controls in
picture-in-picture on YouTube and Netflix. Other sites get Chrome's own video
picture-in-picture. Forked from
[GoogleChromeLabs/picture-in-picture-chrome-extension](https://github.com/GoogleChromeLabs/picture-in-picture-chrome-extension)
(Apache 2.0).

## Use

Click the toolbar button or press `Alt+P` (change it at
`chrome://extensions/shortcuts`). Click again, or close the window, to put the
video back.

On YouTube and Netflix, hover the window for the controls:

| Control | Key |
|---|---|
| Play / pause | `Space`, `K` |
| Back / forward 10 seconds | `J` / `L` |
| Back / forward 5 seconds | `←` / `→` |
| Volume / mute | `↑` `↓` / `M` |
| Subtitles | `C` |

The window also has a seek bar, subtitle size and background settings, next
video or episode, and skip buttons when the site shows them. Choose the subtitle
language in the site's player.

Right-click the toolbar button to turn automatic picture-in-picture on or off.

## Known limits

- The captioned window uses Chrome's Document Picture-in-Picture (desktop
  Chrome), so its title bar shows the site address.
- Netflix subtitles delivered as images (some languages) cannot be mirrored.
- Netflix seeking relies on an undocumented player API. The seek controls are
  hidden if it is unavailable.
- Selectors can break when the sites change their markup. They live in
  `src/lib/sites/`.
- No DRM or playback restriction is bypassed.

## Development

Requires Node 22 or newer and pnpm.

```sh
pnpm install
pnpm dev      # rebuild on change
pnpm build    # output in .output/chrome-mv3
pnpm compile  # type check
pnpm test
```

Load `.output/chrome-mv3` from `chrome://extensions` (Developer mode, Load
unpacked).

| Path | Contents |
|---|---|
| `src/entrypoints/` | Background worker, injected script, auto PiP, Netflix page bridge |
| `src/lib/sites/` | One adapter per streaming site |
| `src/lib/pip/` | PiP window, captions, controls |

Before a release, check on YouTube and Netflix: captions on and off, language
change, seeking, subtitles while the tab is hidden, next video or episode,
closing the window, automatic PiP, and native PiP on another site.
