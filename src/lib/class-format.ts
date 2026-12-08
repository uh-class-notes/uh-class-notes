export function formatCourseNumber(courseNumber: string) {
  return courseNumber.endsWith('0') ? courseNumber.slice(0, -1) : courseNumber;
}

export function formatSemesterName(code: string) {
  if (code === '10') return 'Fall';
  if (code === '20') return 'Spring';
  if (code === '30') return 'Summer';
  return `Term ${code}`;
}
