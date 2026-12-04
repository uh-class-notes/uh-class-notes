export function formatCourseNumber(courseNumber: string) {
  return courseNumber.endsWith('0')
    ? courseNumber.slice(0, -1)
    : courseNumber;
}
