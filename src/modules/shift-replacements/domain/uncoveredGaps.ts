export interface TimeSpan {
  start: Date;
  end: Date;
}

/** Tramos del turno que ninguna cobertura alcanza. */
export function uncoveredGaps(start: Date, end: Date, coverages: TimeSpan[]): TimeSpan[] {
  const gaps: TimeSpan[] = [];
  let cursor = start;
  for (const c of [...coverages].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    if (c.start > cursor && cursor < end)
      gaps.push({ start: cursor, end: c.start < end ? c.start : end });
    if (c.end > cursor) cursor = c.end;
  }
  if (cursor < end) gaps.push({ start: cursor, end });
  return gaps;
}
