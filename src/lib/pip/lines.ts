// Remembers when each subtitle line appeared, for "replay line".
const LEAD = 0.2;
// Within this time of a line's start, replay goes to the line before it.
const RECENT = 1;

const lastLine = (caption: string) => caption.slice(caption.lastIndexOf("\n") + 1);

export function createLineTracker() {
  let starts: number[] = [];
  let previous = "";

  return {
    record(caption: string, time: number): void {
      // Auto captions grow word by word; that is still the same line.
      const isNew = caption && (!previous || !lastLine(caption).startsWith(lastLine(previous)));
      previous = caption;
      if (!isNew || starts.some((start) => Math.abs(start - time) < RECENT / 2)) return;
      starts.push(time);
      starts.sort((a, b) => a - b);
    },
    /** Where to seek to hear the current (or just finished) line again. */
    replayFrom(time: number): number | undefined {
      const start = starts.filter((value) => value < time - RECENT).pop();
      return start === undefined ? undefined : Math.max(start - LEAD, 0);
    },
    clear(): void {
      starts = [];
      previous = "";
    },
  };
}

export type LineTracker = ReturnType<typeof createLineTracker>;
