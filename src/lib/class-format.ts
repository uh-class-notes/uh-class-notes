export function formatCourseNumber(courseNumber: string) {
  return /^\d{4}$/.test(courseNumber) && courseNumber.endsWith('0')
    ? courseNumber.slice(0, -1)
    : courseNumber;
}

export function formatSectionNumber(section: string) {
  return /^\d+$/.test(section) ? section.replace(/^0+(?=\d)/, '') : section;
}

export function formatSemesterName(code: string) {
  if (code === '10') return 'Fall';
  if (code === '20') return 'Spring';
  if (code === '30') return 'Summer';
  return `Term ${code}`;
}
