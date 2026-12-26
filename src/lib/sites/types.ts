export interface SiteAction {
  id: "skip";
  label: string;
  run(): void;
}

export interface CaptionTracks {
  current?: string;
  list: { id: string; label: string }[];
}

export interface PlayerControls {
  canSeek(doc: Document): boolean;
  seek(video: HTMLVideoElement, seconds: number): void;
  play(video: HTMLVideoElement): void;
  pause(video: HTMLVideoElement): void;
}

/** Everything that depends on a streaming site's markup lives behind this. */
export interface SiteAdapter extends PlayerControls {
  id: "youtube" | "netflix";
  findVideo(doc: Document): HTMLVideoElement | undefined;
  /** Selector for the page's subtitle layer, hidden while they show in PiP. */
  captionLayer: string;
  /** Caption text currently rendered by the player, one line per "\n". */
  readCaption(doc: Document): string;
  /** `undefined` when the player does not tell us. */
  captionsOn(doc: Document): boolean | undefined;
  enableCaptions(doc: Document): void;
  /** Subtitle languages, if the player can list them. */
  tracks(doc: Document): CaptionTracks | undefined;
  setTrack(doc: Document, id: string): void;
  next(doc: Document, video: HTMLVideoElement): void;
  /** Previous video or episode; restarts this one when there is none. */
  previous(doc: Document, video: HTMLVideoElement): void;
  actions(doc: Document): SiteAction[];
}
