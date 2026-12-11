import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { formatSemesterName } from '@/lib/class-format';

export type RegisteredClassSection = {
  year: string;
  semester: string;
  subjcode: string;
  crsenumb: string;
  section: string;
  noteCount: number;
};

export type NoteFilterOptions = {
  years: string[];
  semesters: { year: string; semester: string }[];
  subjcodes: string[];
  courses: { subjcode: string; crsenumb: string }[];
  sections: { subjcode: string; crsenumb: string; section: string }[];
  registeredClassSections?: RegisteredClassSection[];
};

export type NoteFilterValues = {
  year: string;
  semester: string;
  subjcode: string;
  crsenumb: string;
  section: string;
};

export async function getNoteFilterOptions(
  where: Prisma.NoteDataWhereInput,
): Promise<NoteFilterOptions> {
  const rows = await prisma.noteData.findMany({
    where,
    distinct: ['semester', 'subjcode', 'crsenumb', 'section'],
    select: {
      semester: true,
      subjcode: true,
      crsenumb: true,
      section: true,
    },
  });

  const years = new Set<string>();
  const semesters = new Map<string, { year: string; semester: string }>();
  const subjcodes = new Set<string>();
  const courses = new Map<string, { subjcode: string; crsenumb: string }>();
  const sections = new Map<
    string,
    { subjcode: string; crsenumb: string; section: string }
  >();

  for (const row of rows) {
    const semesterMatch = /^(.+)\s+(\d{4})$/.exec(row.semester);
    const semester = semesterMatch?.[1] ?? row.semester;
    const year = semesterMatch?.[2] ?? '';
    semesters.set(JSON.stringify([year, semester]), { year, semester });
    if (year) years.add(year);

    subjcodes.add(row.subjcode);
    courses.set(JSON.stringify([row.subjcode, row.crsenumb]), {
      subjcode: row.subjcode,
      crsenumb: row.crsenumb,
    });

    if (row.section) {
      sections.set(JSON.stringify([row.subjcode, row.crsenumb, row.section]), {
        subjcode: row.subjcode,
        crsenumb: row.crsenumb,
        section: row.section,
      });
    }
  }

  return {
    years: [...years].sort((a, b) => Number(b) - Number(a)),
    semesters: [...semesters.values()].sort(
      (a, b) =>
        b.year.localeCompare(a.year) || a.semester.localeCompare(b.semester),
    ),
    subjcodes: [...subjcodes].sort(),
    courses: [...courses.values()].sort(
      (a, b) =>
        a.subjcode.localeCompare(b.subjcode) ||
        a.crsenumb.localeCompare(b.crsenumb, undefined, { numeric: true }),
    ),
    sections: [...sections.values()].sort(
      (a, b) =>
        a.subjcode.localeCompare(b.subjcode) ||
        a.crsenumb.localeCompare(b.crsenumb, undefined, { numeric: true }) ||
        a.section.localeCompare(b.section, undefined, { numeric: true }),
    ),
  };
}

export async function getRegisteredClassSections(
  noteWhere: Prisma.NoteDataWhereInput = {},
): Promise<RegisteredClassSection[]> {
  const [rows, noteGroups] = await Promise.all([
    prisma.offering.findMany({
      select: {
        seqnumb: true,
        term: { select: { year: true, semester: true } },
        course: { select: { subjcode: true, crsenumb: true } },
      },
    }),
    prisma.noteData.groupBy({
      by: ['semester', 'subjcode', 'crsenumb', 'section'],
      where: noteWhere,
      _count: { _all: true },
    }),
  ]);
  const noteCounts = new Map(
    noteGroups.map((group) => [
      JSON.stringify([
        group.semester,
        group.subjcode,
        group.crsenumb,
        group.section,
      ]),
      group._count._all,
    ]),
  );
  const classSections = new Map<string, RegisteredClassSection>();

  for (const row of rows) {
    const formattedSemester = formatSemesterName(row.term.semester);
    const year = String(row.term.year);
    const classSection = {
      year,
      semester: formattedSemester,
      subjcode: row.course.subjcode,
      crsenumb: row.course.crsenumb,
      section: row.seqnumb,
      noteCount:
        noteCounts.get(
          JSON.stringify([
            `${formattedSemester} ${year}`,
            row.course.subjcode,
            row.course.crsenumb,
            row.seqnumb,
          ]),
        ) ?? 0,
    };
    classSections.set(
      JSON.stringify([
        classSection.year,
        classSection.semester,
        classSection.subjcode,
        classSection.crsenumb,
        classSection.section,
      ]),
      classSection,
    );
  }

  return [...classSections.values()].sort(
    (a, b) =>
      b.year.localeCompare(a.year) ||
      a.semester.localeCompare(b.semester) ||
      a.subjcode.localeCompare(b.subjcode) ||
      a.crsenumb.localeCompare(b.crsenumb, undefined, { numeric: true }) ||
      a.section.localeCompare(b.section, undefined, { numeric: true }),
  );
}

export function buildNoteFilterWhere(
  filters: NoteFilterValues,
): Prisma.NoteDataWhereInput {
  const conditions: Prisma.NoteDataWhereInput[] = [];

  if (filters.year) {
    conditions.push({ semester: { endsWith: ` ${filters.year}` } });
  }

  if (filters.semester) {
    conditions.push(
      /\s\d{4}$/.test(filters.semester)
        ? { semester: filters.semester }
        : { semester: { startsWith: `${filters.semester} ` } },
    );
  }

  if (filters.subjcode) {
    conditions.push({ subjcode: filters.subjcode });
  }

  if (filters.subjcode && filters.crsenumb) {
    conditions.push({ crsenumb: filters.crsenumb });
  }

  if (filters.subjcode && filters.crsenumb && filters.section) {
    conditions.push({ section: filters.section });
  }

  return conditions.length > 0 ? { AND: conditions } : {};
}
