import { defineContentScript } from "wxt/utils/define-content-script";
import {
  CAPTIONS_ATTRIBUTE,
  NETFLIX_EVENT,
  READY_ATTRIBUTE,
  type NetflixCommand,
} from "../lib/sites/netflix-protocol";

// Runs in the page's world. The player API is undocumented, so every call is
// optional and failures only hide the matching controls.
export default defineContentScript({
  matches: ["*://*.netflix.com/*"],
  world: "MAIN",
  main() {
    // The background script may inject this again into an already open tab.
    const flags = window as { __pipNetflixBridge?: boolean };
    if (flags.__pipNetflixBridge) return;
    flags.__pipNetflixBridge = true;

    function getPlayer(): any {
      const videoPlayer = (window as any).netflix?.appContext?.state?.playerApp?.getAPI?.()
        ?.videoPlayer;
      const ids: string[] = videoPlayer?.getAllPlayerSessionIds?.() ?? [];
      const id = ids.find((value) => String(value).startsWith("watch")) ?? ids[0];
      return id ? videoPlayer.getVideoPlayerBySessionId(id) : undefined;
    }

    const isOff = (track: any) => !track || track.isNoneTrack || track.displayName === "Off";

    function run(player: any, command: NetflixCommand): void {
      if (command.type === "play") player.play();
      else if (command.type === "pause") player.pause();
      else if (command.type === "seek") player.seek(Math.round(command.seconds * 1000));
      else if (command.type === "enableCaptions" && isOff(player.getTimedTextTrack())) {
        const tracks: any[] = player.getTimedTextTrackList().filter((t: any) => !isOff(t));
        const language = command.language.split("-")[0];
        const track = tracks.find((t) => t.bcp47?.startsWith(language)) ?? tracks[0];
        if (track) player.setTimedTextTrack(track);
      }
    }

    function publish(player: any): void {
      const root = document.documentElement;
      if (!player) {
        root.removeAttribute(READY_ATTRIBUTE);
        root.removeAttribute(CAPTIONS_ATTRIBUTE);
        return;
      }
      root.setAttribute(READY_ATTRIBUTE, "");
      root.setAttribute(CAPTIONS_ATTRIBUTE, isOff(player.getTimedTextTrack?.()) ? "off" : "on");
    }

    document.addEventListener(NETFLIX_EVENT, (event) => {
      try {
        const command = JSON.parse((event as CustomEvent<string>).detail) as NetflixCommand;
        const player = getPlayer();
        if (player) run(player, command);
        publish(player);
      } catch {
        publish(undefined);
      }
    });
  },
});
