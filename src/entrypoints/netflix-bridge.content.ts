import { defineContentScript } from "wxt/utils/define-content-script";
import { serveBridge, type BridgeCommand } from "../lib/sites/bridge";

// Netflix's player API is undocumented, so calls are defensive.
export default defineContentScript({
  matches: ["*://*.netflix.com/*"],
  world: "MAIN",
  main() {
    const playerApp = () => (window as any).netflix?.appContext?.state?.playerApp;

    function getPlayer(): any {
      const videoPlayer = playerApp()?.getAPI?.()?.videoPlayer;
      const ids: string[] = videoPlayer?.getAllPlayerSessionIds?.() ?? [];
      const id = ids.find((value) => String(value).startsWith("watch")) ?? ids[0];
      return id ? videoPlayer.getVideoPlayerBySessionId(id) : undefined;
    }

    const isOff = (track: any) => !track || track.isNoneTrack || track.displayName === "Off";
    const trackId = (track: any) => String(track.trackId ?? `${track.bcp47}|${track.displayName}`);
    const textTracks = (player: any): any[] =>
      player.getTimedTextTrackList().filter((track: any) => !isOff(track));

    /** Ids of the previous and next episode, from the title's metadata. */
    function neighbours(player: any): { previous?: number; next?: number } {
      const id = Number(player.getMovieId());
      const metadata = playerApp()?.getState?.()?.videoPlayer?.videoMetadata ?? {};
      for (const entry of Object.values<any>(metadata)) {
        const episodes: number[] = (entry?._video?.seasons ?? []).flatMap((season: any) =>
          season.episodes.map((episode: any) => Number(episode.id ?? episode.episodeId)),
        );
        const at = episodes.indexOf(id);
        if (at >= 0) return { previous: episodes[at - 1], next: episodes[at + 1] };
      }
      return {};
    }

    function watch(player: any, id: number): void {
      // Stay in the single-page app: a full load would close the PiP window.
      history.pushState({}, "", `/watch/${id}`);
      dispatchEvent(new PopStateEvent("popstate", { state: {} }));
      const before = player.getMovieId();
      setTimeout(() => {
        const current = getPlayer()?.getMovieId();
        if (current === undefined || current === before) location.assign(`/watch/${id}`);
      }, 3000);
    }

    function run(player: any, command: BridgeCommand): void {
      if (command.type === "play") player.play();
      else if (command.type === "pause") player.pause();
      else if (command.type === "seek") player.seek(Math.round(command.seconds * 1000));
      else if (command.type === "next" || command.type === "previous") {
        const id = neighbours(player)[command.type];
        if (id) watch(player, id);
        else if (command.type === "previous") player.seek(0);
        else document.querySelector<HTMLElement>('[data-uia^="next-episode-seamless-button"], [data-uia="control-next"]')?.click();
      } else if (command.type === "setTrack") {
        const track = textTracks(player).find((t) => trackId(t) === command.id);
        if (track) player.setTimedTextTrack(track);
      } else if (command.type === "enableCaptions" && isOff(player.getTimedTextTrack())) {
        const tracks = textTracks(player);
        const language = command.language.split("-")[0];
        const track = tracks.find((t) => t.bcp47?.startsWith(language)) ?? tracks[0];
        if (track) player.setTimedTextTrack(track);
      }
    }

    serveBridge(getPlayer, run, (player) => {
      const current = player.getTimedTextTrack?.();
      return {
        captionsOn: !isOff(current),
        tracks: {
          current: isOff(current) ? undefined : trackId(current),
          list: textTracks(player).map((track) => ({
            id: trackId(track),
            label: String(track.displayName),
          })),
        },
      };
    });
  },
});
