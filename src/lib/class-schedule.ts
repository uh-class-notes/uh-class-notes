export type ClassMeetingSchedule = {
  days: string[];
  startDate: string | null;
  endDate: string | null;
};

const DAY_NUMBERS = new Map([
  ['Sunday', 0],
  ['Monday', 1],
  ['Tuesday', 2],
  ['Wednesday', 3],
  ['Thursday', 4],
  ['Friday', 5],
  ['Saturday', 6],
]);
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function dateToDayNumber(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null;
  }
  return Math.floor(date.getTime() / MILLISECONDS_PER_DAY);
}

export function formatDatabaseDate(value: Date | null) {
  return value?.toISOString().slice(0, 10) ?? null;
}

export function getAllowedClassDates(meetings: ClassMeetingSchedule[]) {
  const scheduledMeetings = meetings.filter((meeting) =>
    meeting.days.some((day) => DAY_NUMBERS.has(day)),
  );
  const applicableMeetings =
    scheduledMeetings.length > 0 ? scheduledMeetings : meetings;
  const dates = new Set<string>();

  for (const meeting of applicableMeetings) {
    const startDay = dateToDayNumber(meeting.startDate);
    const endDay = dateToDayNumber(meeting.endDate);
    if (startDay === null || endDay === null || endDay < startDay) continue;

    const meetingDays = new Set(
      meeting.days
        .map((day) => DAY_NUMBERS.get(day))
        .filter((day): day is number => day !== undefined),
    );

    for (let day = startDay; day <= endDay; day += 1) {
      if (
        scheduledMeetings.length > 0 &&
        !meetingDays.has(new Date(day * MILLISECONDS_PER_DAY).getUTCDay())
      ) {
        continue;
      }

      dates.add(
        new Date(day * MILLISECONDS_PER_DAY).toISOString().slice(0, 10),
      );
    }
  }

  return Array.from(dates).sort();
}
