// Netflix's player API only exists in the page's own JavaScript world. The
// extension's isolated world sends commands as DOM events (dispatch is
// synchronous), and the bridge answers through attributes on <html>.
export const NETFLIX_EVENT = "pip-extension:netflix";
export const READY_ATTRIBUTE = "data-pip-netflix-ready";
export const CAPTIONS_ATTRIBUTE = "data-pip-netflix-captions";

export type NetflixCommand =
  | { type: "probe" }
  | { type: "play" }
  | { type: "pause" }
  | { type: "seek"; seconds: number }
  | { type: "enableCaptions"; language: string };

export function sendNetflix(doc: Document, command: NetflixCommand): void {
  doc.dispatchEvent(new CustomEvent(NETFLIX_EVENT, { detail: JSON.stringify(command) }));
}
