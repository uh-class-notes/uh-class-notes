export type NoteClassFilter = {
  year: string;
  semester: string;
  subjcode: string;
  crsenumb: string;
  section: string;
};

export type SavedNoteClassFilter = NoteClassFilter & {
  id: number;
  showInNotes: boolean;
};

export function getNoteClassFilterValue(noteClass: NoteClassFilter): string {
  return JSON.stringify([
    noteClass.year,
    noteClass.semester,
    noteClass.subjcode,
    noteClass.crsenumb,
    noteClass.section,
  ]);
}

export function parseNoteClassFilters(values: string[]): NoteClassFilter[] {
  const classes = new Map<string, NoteClassFilter>();

  for (const value of values) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      continue;
    }

    if (
      Array.isArray(parsed) &&
      parsed.length === 5 &&
      typeof parsed[0] === 'string' &&
      parsed[0].length > 0 &&
      typeof parsed[1] === 'string' &&
      parsed[1].length > 0 &&
      typeof parsed[2] === 'string' &&
      parsed[2].length > 0 &&
      typeof parsed[3] === 'string' &&
      parsed[3].length > 0 &&
      typeof parsed[4] === 'string' &&
      parsed[4].length > 0
    ) {
      classes.set(JSON.stringify(parsed), {
        year: parsed[0],
        semester: parsed[1],
        subjcode: parsed[2],
        crsenumb: parsed[3],
        section: parsed[4],
      });
    }
  }

  return [...classes.values()];
}
