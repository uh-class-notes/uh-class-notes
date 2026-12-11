export type PdfScheduleInfo = {
  crns: string[];
  year: number | null;
  semester: string | null;
  termCode: string | null;
};

export function parsePdfScheduleInfo(text: string): PdfScheduleInfo {
  const crns = [
    ...new Set(
      [...text.matchAll(/\bCRN\s*[:#]?\s*(\d{5})\b/gi)].map(
        (match) => match[1],
      ),
    ),
  ];

  const semesterMatch = /(Fall|Spring|Summer|Winter)\s+(20\d{2})/i.exec(text);
  const parsedSemester = semesterMatch
    ? semesterMatch[1].charAt(0).toUpperCase() +
      semesterMatch[1].slice(1).toLowerCase()
    : null;
  const year = semesterMatch ? Number(semesterMatch[2]) : null;
  const termCode = parsedSemester === 'Fall'
    ? '10'
    : parsedSemester === 'Spring'
      ? '20'
      : parsedSemester === 'Summer'
        ? '30'
        : parsedSemester === 'Winter'
          ? '40'
          : null;

  return { crns, year, semester: parsedSemester, termCode };
}
