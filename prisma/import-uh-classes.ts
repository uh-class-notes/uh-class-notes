import 'dotenv/config';
import type { PrismaClient } from '@prisma/client';

const API_BASE = 'https://www.sis.hawaii.edu:9350/crseavail/api';
const REQUEST_DELAY_MS = 200;
const DAY_FIELDS = [
  ['monDay', 'Monday'],
  ['tueDay', 'Tuesday'],
  ['wedDay', 'Wednesday'],
  ['thuDay', 'Thursday'],
  ['friDay', 'Friday'],
  ['satDay', 'Saturday'],
  ['sunDay', 'Sunday'],
] as const;

type ApiRecord = Record<string, unknown>;

type Subject = {
  code: string;
  name: string;
};

type ImportedOffering = {
  campus: string;
  crn: string;
  subjectCode: string;
  courseNumber: string;
  section: string;
  courseName: string;
  subjectName: string;
  instructorLastName: string | null;
  meetings: ApiRecord[];
};

function getText(...values: unknown[]): string | null {
  const value = values.find(
    (candidate) =>
      candidate !== undefined && candidate !== null && candidate !== '',
  );
  return value === undefined || value === null ? null : String(value);
}

function requireText(description: string, ...values: unknown[]): string {
  const value = getText(...values);
  if (value === null) {
    throw new Error(`API data is missing ${description}.`);
  }
  return value;
}

function getRows(value: unknown, endpoint: string): ApiRecord[] {
  if (
    !Array.isArray(value) ||
    !value.every((row) => row !== null && typeof row === 'object')
  ) {
    throw new Error(
      `${endpoint} returned an unexpected response (expected a JSON array).`,
    );
  }
  return value as ApiRecord[];
}

async function getApi(endpoint: string, params: Record<string, string> = {}) {
  const url = new URL(`${API_BASE}/${endpoint}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url, {
    headers: { 'X-Recaptcha-Token': '' },
  });
  if (!response.ok) {
    throw new Error(`${endpoint} request failed: HTTP ${response.status}`);
  }
  return getRows(await response.json(), endpoint);
}

function parseDate(value: unknown, field: string): Date | null {
  const text = getText(value);
  if (text === null) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) {
    throw new Error(`Unexpected ${field} value "${text}" in meeting data.`);
  }
  return new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
}

function getSubjects(
  records: ApiRecord[],
  termCode: string,
  campusCode: string,
): Subject[] {
  const subjects = new Map<string, Subject>();

  for (const row of records) {
    if (row.stvtermCode !== termCode || row.ssbsectCampCode !== campusCode) {
      continue;
    }

    const code = getText(row.stvsubjCode);
    const name = getText(row.stvsubjDesc);
    if (code && name) subjects.set(code, { code, name });
  }

  return Array.from(subjects.values()).sort((a, b) =>
    a.code.localeCompare(b.code),
  );
}

function indexByCrn(rows: ApiRecord[], ...crnFields: string[]) {
  const indexed = new Map<string, ApiRecord[]>();
  for (const row of rows) {
    const crn = getText(...crnFields.map((field) => row[field]));
    if (!crn) continue;
    const matches = indexed.get(crn) ?? [];
    matches.push(row);
    indexed.set(crn, matches);
  }
  return indexed;
}

function makeOfferings(
  subject: Subject,
  baseSections: ApiRecord[],
  courses: ApiRecord[],
  meetings: ApiRecord[],
  campusCode: string,
): ImportedOffering[] {
  const baseByCrn = indexByCrn(baseSections, 'ssbsectCrn', 'crn');
  const coursesByCrn = indexByCrn(courses, 'ssbsectCrn1', 'crn');
  const meetingsByCrn = indexByCrn(meetings, 'crn', 'ssbsectCrn');
  const crns = new Set([...baseByCrn.keys(), ...coursesByCrn.keys()]);

  return Array.from(crns, (crn) => {
    const base = baseByCrn.get(crn)?.[0] ?? {};
    const course = coursesByCrn.get(crn)?.[0] ?? {};

    return {
      campus: requireText(
        `campus for CRN ${crn}`,
        base.ssbsectCampCode,
        course.ssbsectCampCode1,
        campusCode,
      ),
      crn,
      subjectCode: requireText(
        `subject code for CRN ${crn}`,
        base.ssbsectSubjCode,
        course.ssbsectSubjCode1,
        subject.code,
      ),
      courseNumber: requireText(
        `course number for CRN ${crn}`,
        base.ssbsectCrseNumb,
        course.ssbsectCrseNumb1,
        course.crseNumb,
        course.scbcrseCrseNumb,
      ),
      section: requireText(
        `section number for CRN ${crn}`,
        base.ssbsectSeqNumb,
        course.ssbsectSeqNumb1,
      ),
      courseName: requireText(
        `course title for CRN ${crn}`,
        course.title,
        course.ssbsectCrseTitle,
        course.scbcrseTitle,
      ),
      subjectName: subject.name,
      instructorLastName: getText(base.spridenLastName),
      meetings: meetingsByCrn.get(crn) ?? [],
    };
  });
}

export async function importUhClasses(
  prisma: PrismaClient,
  termCode = process.env.UH_TERM || '202710',
  campusCode = process.env.UH_CAMPUS || 'MAN',
) {
  if (!/^\d{6}$/.test(termCode)) {
    throw new Error(
      `Invalid term code "${termCode}". Set UH_TERM to a six-digit term code.`,
    );
  }

  if (!/^[A-Z]{3}$/.test(campusCode)) {
    throw new Error(
      `Invalid campus code "${campusCode}". Set UH_CAMPUS to a three-letter campus code.`,
    );
  }

  console.log(`Fetching ${termCode} subjects for campus ${campusCode}...`);
  const subjects = getSubjects(await getApi('subjects'), termCode, campusCode);
  if (subjects.length === 0) {
    throw new Error(
      `No subjects found for term ${termCode} and campus ${campusCode}.`,
    );
  }

  const importedOfferings: ImportedOffering[] = [];
  for (const [index, subject] of subjects.entries()) {
    const params = {
      termCode,
      subjectCode: subject.code,
      campusCode,
    };
    const [baseSections, courses, meetings] = await Promise.all([
      getApi('base-section', params),
      getApi('courses', params),
      getApi('meetings', params),
    ]);

    importedOfferings.push(
      ...makeOfferings(subject, baseSections, courses, meetings, campusCode),
    );
    console.log(`Fetched ${index + 1}/${subjects.length}: ${subject.code}`);
    if (index + 1 < subjects.length) {
      await new Promise((resolve) => setTimeout(resolve, REQUEST_DELAY_MS));
    }
  }

  if (importedOfferings.length === 0) {
    throw new Error(
      `No class offerings found for term ${termCode} and campus ${campusCode}.`,
    );
  }

  const semester = termCode.substring(4);
  const term = await prisma.term.upsert({
    where: { code: termCode },
    update: { year: Number(termCode.substring(0, 4)), semester },
    create: {
      code: termCode,
      year: Number(termCode.substring(0, 4)),
      semester,
    },
  });

  const courseIds = new Map<string, number>();
  for (const offering of importedOfferings) {
    const key = `${offering.subjectCode}:${offering.courseNumber}`;
    if (courseIds.has(key)) continue;

    const course = await prisma.course.upsert({
      where: {
        subjcode_crsenumb: {
          subjcode: offering.subjectCode,
          crsenumb: offering.courseNumber,
        },
      },
      update: {
        name: offering.courseName,
        subjectName: offering.subjectName,
      },
      create: {
        subjcode: offering.subjectCode,
        crsenumb: offering.courseNumber,
        name: offering.courseName,
        subjectName: offering.subjectName,
      },
    });
    courseIds.set(key, course.id);
  }

  const offeringIds = new Map<string, number>();
  for (const offering of importedOfferings) {
    const courseId = courseIds.get(
      `${offering.subjectCode}:${offering.courseNumber}`,
    );
    if (courseId === undefined) {
      throw new Error(`Could not resolve course for CRN ${offering.crn}.`);
    }

    const savedOffering = await prisma.offering.upsert({
      where: {
        termId_campcode_crn: {
          termId: term.id,
          campcode: offering.campus,
          crn: offering.crn,
        },
      },
      update: {
        courseId,
        seqnumb: offering.section,
        lastName: offering.instructorLastName,
      },
      create: {
        termId: term.id,
        courseId,
        campcode: offering.campus,
        crn: offering.crn,
        seqnumb: offering.section,
        lastName: offering.instructorLastName,
      },
    });
    offeringIds.set(offering.crn, savedOffering.id);
  }

  const meetingData = importedOfferings.flatMap((offering) => {
    const offeringId = offeringIds.get(offering.crn);
    if (offeringId === undefined) {
      throw new Error(`Could not resolve offering for CRN ${offering.crn}.`);
    }

    return offering.meetings.map((meeting) => ({
      offeringId,
      days: DAY_FIELDS.filter(
        ([field]) => getText(meeting[field]) !== null,
      ).map(([, day]) => day),
      beginTime: getText(meeting.beginTime),
      endTime: getText(meeting.endTime),
      startDate: parseDate(meeting.startDate, 'startDate'),
      endDate: parseDate(meeting.endDate, 'endDate'),
      building: getText(meeting.bldgCode),
      room: getText(meeting.roomCode),
    }));
  });

  if (meetingData.length === 0) {
    throw new Error(
      'The API returned no meeting records; existing meeting data was not changed.',
    );
  }

  await prisma.$transaction([
    prisma.offeringMeeting.deleteMany({
      where: { offeringId: { in: Array.from(offeringIds.values()) } },
    }),
    prisma.offeringMeeting.createMany({ data: meetingData }),
  ]);

  console.log(
    `Saved ${importedOfferings.length} offerings and ${meetingData.length} meeting records for ${termCode}/${campusCode}.`,
  );
}
