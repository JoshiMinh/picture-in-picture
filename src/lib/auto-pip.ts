/** Runs `enter` when Chrome asks the page for automatic picture-in-picture. */
export function onAutoPip(enter: () => void): void {
  function register(): void {
    try {
      navigator.mediaSession.setActionHandler("enterpictureinpicture" as MediaSessionAction, enter);
    } catch {
      // Browser without automatic picture-in-picture.
    }
  }

  register();
  // Sites set their own handlers when playback starts; take it back.
  document.addEventListener("play", register, true);
  document.addEventListener("playing", register, true);
}
