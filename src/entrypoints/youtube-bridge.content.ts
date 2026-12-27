import { defineContentScript } from "wxt/utils/define-content-script";
import { serveBridge, type BridgeCommand } from "../lib/sites/bridge";
import { stepShort } from "../lib/sites/shorts";

// Subtitle tracks and Shorts are only reachable through the page's own objects.
export default defineContentScript({
  matches: ["*://*.youtube.com/*"],
  world: "MAIN",
  main() {
    const getPlayer = (): any => {
      const id = location.pathname.startsWith("/shorts/") ? "shorts-player" : "movie_player";
      const player = document.getElementById(id) as any;
      return player?.getPlayerResponse ? player : undefined;
    };

    const captionTracks = (player: any): any[] =>
      player.getPlayerResponse()?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];

    function run(player: any, command: BridgeCommand): void {
      if (command.type === "next") stepShort(document, 1);
      if (command.type === "previous") stepShort(document, -1);
      if (command.type !== "setTrack") return;
      const track = captionTracks(player).find((t) => t.vssId === command.id);
      if (!track) return;
      player.loadModule("captions");
      player.setOption("captions", "track", {
        languageCode: track.languageCode,
        kind: track.kind,
        vss_id: track.vssId,
      });
    }

    serveBridge(getPlayer, run, (player) => ({
      tracks: {
        current: player.getOption?.("captions", "track")?.vss_id,
        list: captionTracks(player).map((track) => ({
          id: String(track.vssId),
          label: String(track.name?.simpleText ?? track.name?.runs?.[0]?.text ?? track.languageCode),
        })),
      },
    }));
  },
});
