// The players' APIs only exist in the page's own JavaScript world. The
// extension's isolated world sends commands as DOM events (dispatch is
// synchronous), and the bridge there answers through attributes on <html>.
import type { CaptionTracks } from "./types";

export const BRIDGE_EVENT = "pip-extension:player";
export const READY_ATTRIBUTE = "data-pip-ready";
export const CAPTIONS_ATTRIBUTE = "data-pip-captions";
export const TRACKS_ATTRIBUTE = "data-pip-tracks";

export type BridgeCommand =
  | { type: "probe" }
  | { type: "play" }
  | { type: "pause" }
  | { type: "next" }
  | { type: "previous" }
  | { type: "seek"; seconds: number }
  | { type: "setTrack"; id: string }
  | { type: "enableCaptions"; language: string };

export function sendBridge(doc: Document, command: BridgeCommand): void {
  doc.dispatchEvent(new CustomEvent(BRIDGE_EVENT, { detail: JSON.stringify(command) }));
}

export function readTracks(doc: Document): CaptionTracks | undefined {
  sendBridge(doc, { type: "probe" });
  try {
    const tracks = JSON.parse(doc.documentElement.getAttribute(TRACKS_ATTRIBUTE) ?? "") as CaptionTracks;
    return tracks.list.length ? tracks : undefined;
  } catch {
    return undefined;
  }
}

export interface PlayerState {
  captionsOn?: boolean;
  tracks?: CaptionTracks;
}

/**
 * Runs in the page's world. `getPlayer` and `run` may throw on undocumented
 * APIs; a failure only hides the matching controls.
 */
export function serveBridge<P>(
  getPlayer: () => P | undefined,
  run: (player: P, command: BridgeCommand) => void,
  state: (player: P) => PlayerState,
): void {
  // The background script may inject a bridge again into an already open tab.
  const flags = window as { __pipBridge?: boolean };
  if (flags.__pipBridge) return;
  flags.__pipBridge = true;

  function publish(player: P | undefined): void {
    const root = document.documentElement;
    const { captionsOn, tracks } = player ? state(player) : ({} as PlayerState);
    const set = (name: string, value: string | undefined) =>
      value === undefined ? root.removeAttribute(name) : root.setAttribute(name, value);
    set(READY_ATTRIBUTE, player ? "" : undefined);
    set(CAPTIONS_ATTRIBUTE, captionsOn === undefined ? undefined : captionsOn ? "on" : "off");
    set(TRACKS_ATTRIBUTE, tracks && JSON.stringify(tracks));
  }

  document.addEventListener(BRIDGE_EVENT, (event) => {
    try {
      const command = JSON.parse((event as CustomEvent<string>).detail) as BridgeCommand;
      const player = getPlayer();
      if (player) run(player, command);
      publish(player);
    } catch {
      publish(undefined);
    }
  });
}
