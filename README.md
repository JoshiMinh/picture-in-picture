# Picture-in-Picture Chrome Extension

A simple Chrome Extension to demonstrate the [Picture-in-Picture Web API](https://wicg.github.io/picture-in-picture/) in Chrome.

Get it on the Chrome Web Store at https://chrome.google.com/webstore/detail/hkgfoiooedgoejojocmhlaklaeopbecg

<img src="https://raw.githubusercontent.com/beaufortfrancois/picture-in-picture-chrome-extension/master/screenshot.png">

## Configuration

The keyboard shortcut (defaults to `Alt-P`) can be changed on the
Chrome Extension Shortcuts settings page:
chrome://extensions/shortcuts

## Captioned picture-in-picture

On desktop Chrome, enable captions in the YouTube or Netflix player and click
the extension. The extension attempts to open a Document PiP window and mirrors
the captions rendered by the site. Change the language or turn captions off
in the site player. Close the window to return the video to its original place.

If Document PiP cannot start, the extension offers native PiP without captions
when available. The captioned window also has a button to switch to native PiP.
Other sites and automatic PiP continue to use native video PiP.

Streaming sites change their player markup. Netflix protected playback may
prevent moving the video or displaying it in Document PiP. Compatibility with
protected titles requires testing with authorized playback and remains unverified.
The extension does not bypass playback restrictions.

## Development and testing

Load the `src` directory as an unpacked extension from `chrome://extensions`.
Run the unit tests with `node --test tests/*.test.cjs`.

For release verification, test YouTube and Netflix with captions on and off.
Change languages, seek, pause and resume, close the PiP window, and navigate to
another video. Verify audio and video continue, captions clear when disabled,
and the player returns to the tab. Test a protected Netflix title with an
authorized account and check the native fallback when Document PiP is blocked.
