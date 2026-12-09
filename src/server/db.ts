import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AttendanceEntry,
  AttendanceStatus,
  ClassSettings,
  DailyRosterItem,
  DailyTrendPoint,
  DashboardSummary,
  FacultyRecord,
  StudentRecord,
  StudentSelfDashboard,
} from '../shared/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'attendance.db');

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    roll_number TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    phone TEXT NOT NULL,
    guardian_name TEXT NOT NULL,
    guardian_phone TEXT NOT NULL,
    department TEXT NOT NULL DEFAULT 'Information Technology',
    year TEXT NOT NULL DEFAULT 'Second Year',
    section TEXT NOT NULL DEFAULT 'B',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS faculty (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    phone TEXT NOT NULL,
    designation TEXT NOT NULL DEFAULT 'Assistant Professor',
    department TEXT NOT NULL DEFAULT 'Information Technology',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    attendance_date TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('Present', 'Absent')),
    marked_by_role TEXT NOT NULL CHECK (marked_by_role IN ('admin', 'faculty')),
    marked_by_id INTEGER NOT NULL,
    marked_by_name TEXT NOT NULL,
    remarks TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (student_id, attendance_date)
  );

  CREATE TABLE IF NOT EXISTS class_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    college_name TEXT NOT NULL DEFAULT 'Mahendra Engineering College',
    department TEXT NOT NULL DEFAULT 'Information Technology',
    year TEXT NOT NULL DEFAULT 'Second Year',
    section TEXT NOT NULL DEFAULT 'B',
    academic_year TEXT NOT NULL DEFAULT '2026-2027',
    min_attendance_threshold INTEGER NOT NULL DEFAULT 80,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(attendance_date);
  CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id);
`);

db.prepare(`
  INSERT OR IGNORE INTO class_settings (id, college_name, department, year, section, academic_year, min_attendance_threshold)
  VALUES (1, 'Mahendra Engineering College', 'Information Technology', 'Second Year', 'B', '2026-2027', 80)
`).run();

export function getClassSettings(): ClassSettings {
  const row = db
    .prepare(
      `SELECT college_name, department, year, section, academic_year, min_attendance_threshold, updated_at
       FROM class_settings WHERE id = 1`
    )
    .get() as Record<string, unknown>;

  return {
    collegeName: String(row.college_name),
    department: String(row.department),
    year: String(row.year),
    section: String(row.section),
    academicYear: String(row.academic_year),
    minAttendanceThreshold: Number(row.min_attendance_threshold),
    updatedAt: String(row.updated_at),
  };
}

export function updateClassSettings(input: {
  academicYear: string;
  minAttendanceThreshold: number;
}): ClassSettings {
  db.prepare(
    `UPDATE class_settings
     SET academic_year = ?, min_attendance_threshold = ?, updated_at = datetime('now')
     WHERE id = 1`
  ).run(input.academicYear, input.minAttendanceThreshold);
  return getClassSettings();
}

export function getAdminCount(): number {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM admins').get() as { cnt: number };
  return Number(row.cnt);
}

export function getStudentWithStatsList(): StudentRecord[] {
  const settings = getClassSettings();
  const threshold = settings.minAttendanceThreshold;
  const rows = db
    .prepare(
      `SELECT
        s.id,
        s.full_name,
        s.roll_number,
        s.email,
        s.phone,
        s.guardian_name,
        s.guardian_phone,
        s.department,
        s.year,
        s.section,
        s.created_at,
        COUNT(a.id) AS total_working_days,
        COALESCE(SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END), 0) AS present_days,
        COALESCE(SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END), 0) AS absent_days
      FROM students s
      LEFT JOIN attendance a ON a.student_id = s.id
      GROUP BY s.id
      ORDER BY s.roll_number ASC, s.full_name ASC`
    )
    .all() as Record<string, unknown>[];

  return rows.map((r) => {
    const total = Number(r.total_working_days);
    const present = Number(r.present_days);
    const absent = Number(r.absent_days);
    const pct = total > 0 ? Math.round((present / total) * 10000) / 100 : 0;
    return {
      id: Number(r.id),
      fullName: String(r.full_name),
      rollNumber: String(r.roll_number),
      email: String(r.email),
      phone: String(r.phone),
      guardianName: String(r.guardian_name),
      guardianPhone: String(r.guardian_phone),
      department: String(r.department),
      year: String(r.year),
      section: String(r.section),
      createdAt: String(r.created_at),
      totalWorkingDays: total,
      presentDays: present,
      absentDays: absent,
      attendancePercentage: pct,
      eligible: total > 0 ? pct >= threshold : null,
    };
  });
}

export function getStudentByIdWithStats(studentId: number): StudentRecord | null {
  const settings = getClassSettings();
  const threshold = settings.minAttendanceThreshold;
  const r = db
    .prepare(
      `SELECT
        s.id,
        s.full_name,
        s.roll_number,
        s.email,
        s.phone,
        s.guardian_name,
        s.guardian_phone,
        s.department,
        s.year,
        s.section,
        s.created_at,
        COUNT(a.id) AS total_working_days,
        COALESCE(SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END), 0) AS present_days,
        COALESCE(SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END), 0) AS absent_days
      FROM students s
      LEFT JOIN attendance a ON a.student_id = s.id
      WHERE s.id = ?
      GROUP BY s.id`
    )
    .get(studentId) as Record<string, unknown> | undefined;

  if (!r) return null;
  const total = Number(r.total_working_days);
  const present = Number(r.present_days);
  const absent = Number(r.absent_days);
  const pct = total > 0 ? Math.round((present / total) * 10000) / 100 : 0;

  return {
    id: Number(r.id),
    fullName: String(r.full_name),
    rollNumber: String(r.roll_number),
    email: String(r.email),
    phone: String(r.phone),
    guardianName: String(r.guardian_name),
    guardianPhone: String(r.guardian_phone),
    department: String(r.department),
    year: String(r.year),
    section: String(r.section),
    createdAt: String(r.created_at),
    totalWorkingDays: total,
    presentDays: present,
    absentDays: absent,
    attendancePercentage: pct,
    eligible: total > 0 ? pct >= threshold : null,
  };
}

export function getFacultyList(): FacultyRecord[] {
  const rows = db
    .prepare(
      `SELECT id, full_name, email, phone, designation, department, created_at
       FROM faculty
       ORDER BY full_name ASC`
    )
    .all() as Record<string, unknown>[];

  return rows.map((r) => ({
    id: Number(r.id),
    fullName: String(r.full_name),
    email: String(r.email),
    phone: String(r.phone),
    designation: String(r.designation),
    department: String(r.department),
    createdAt: String(r.created_at),
  }));
}

export function getDailyRoster(date: string): DailyRosterItem[] {
  const rows = db
    .prepare(
      `SELECT
        s.id AS student_id,
        s.roll_number,
        s.full_name,
        s.email,
        a.id AS attendance_id,
        a.status,
        a.remarks,
        a.marked_by_name,
        a.updated_at
      FROM students s
      LEFT JOIN attendance a
        ON a.student_id = s.id AND a.attendance_date = ?
      ORDER BY s.roll_number ASC, s.full_name ASC`
    )
    .all(date) as Record<string, unknown>[];

  return rows.map((r) => ({
    studentId: Number(r.student_id),
    rollNumber: String(r.roll_number),
    fullName: String(r.full_name),
    email: String(r.email),
    attendanceId: r.attendance_id !== null ? Number(r.attendance_id) : null,
    status: r.status !== null ? (String(r.status) as AttendanceStatus) : null,
    remarks: r.remarks !== null ? String(r.remarks) : '',
    markedByName: r.marked_by_name !== null ? String(r.marked_by_name) : null,
    updatedAt: r.updated_at !== null ? String(r.updated_at) : null,
  }));
}

export function getAttendanceEntries(filters?: {
  date?: string;
  status?: string;
  studentId?: number;
  limit?: number;
}): AttendanceEntry[] {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.date) {
    conditions.push('a.attendance_date = ?');
    params.push(filters.date);
  }
  if (filters?.status && (filters.status === 'Present' || filters.status === 'Absent')) {
    conditions.push('a.status = ?');
    params.push(filters.status);
  }
  if (filters?.studentId) {
    conditions.push('a.student_id = ?');
    params.push(filters.studentId);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limitClause = filters?.limit ? `LIMIT ${Number(filters.limit)}` : '';

  const rows = db
    .prepare(
      `SELECT
        a.id,
        a.student_id,
        s.roll_number,
        s.full_name AS student_name,
        a.attendance_date,
        a.status,
        a.marked_by_role,
        a.marked_by_id,
        a.marked_by_name,
        a.remarks,
        a.created_at,
        a.updated_at
      FROM attendance a
      INNER JOIN students s ON s.id = a.student_id
      ${whereClause}
      ORDER BY a.attendance_date DESC, s.roll_number ASC
      ${limitClause}`
    )
    .all(...params) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: Number(r.id),
    studentId: Number(r.student_id),
    rollNumber: String(r.roll_number),
    studentName: String(r.student_name),
    attendanceDate: String(r.attendance_date),
    status: String(r.status) as AttendanceStatus,
    markedByRole: String(r.marked_by_role) as 'admin' | 'faculty',
    markedById: Number(r.marked_by_id),
    markedByName: String(r.marked_by_name),
    remarks: String(r.remarks ?? ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function getDailyTrend(): DailyTrendPoint[] {
  const rows = db
    .prepare(
      `SELECT
        attendance_date,
        SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS present_count,
        SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) AS absent_count,
        COUNT(*) AS total_count
      FROM attendance
      GROUP BY attendance_date
      ORDER BY attendance_date ASC`
    )
    .all() as Record<string, unknown>[];

  return rows.map((r) => {
    const present = Number(r.present_count);
    const absent = Number(r.absent_count);
    const total = Number(r.total_count);
    return {
      date: String(r.attendance_date),
      present,
      absent,
      total,
      percentage: total > 0 ? Math.round((present / total) * 10000) / 100 : 0,
    };
  });
}

export function getDashboardSummary(todayDate: string): DashboardSummary {
  const settings = getClassSettings();
  const students = getStudentWithStatsList();
  const facultyCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM faculty').get() as { cnt: number };
  const totalFaculty = Number(facultyCountRow.cnt);

  const aggRow = db
    .prepare(
      `SELECT
        COUNT(*) AS total_records,
        COALESCE(SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END), 0) AS total_present,
        COALESCE(SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END), 0) AS total_absent
      FROM attendance`
    )
    .get() as Record<string, unknown>;

  const totalRecords = Number(aggRow.total_records);
  const totalPresent = Number(aggRow.total_present);
  const totalAbsent = Number(aggRow.total_absent);
  const overallAttendancePercentage =
    totalRecords > 0 ? Math.round((totalPresent / totalRecords) * 10000) / 100 : 0;

  const todayRow = db
    .prepare(
      `SELECT
        COUNT(*) AS total_marked,
        COALESCE(SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END), 0) AS today_present,
        COALESCE(SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END), 0) AS today_absent
      FROM attendance
      WHERE attendance_date = ?`
    )
    .get(todayDate) as Record<string, unknown>;

  const shortageStudents = students.filter(
    (s) => s.totalWorkingDays > 0 && s.attendancePercentage < settings.minAttendanceThreshold
  );
  const studentsEligibleCount = students.filter(
    (s) => s.totalWorkingDays > 0 && s.attendancePercentage >= settings.minAttendanceThreshold
  ).length;
  const studentsPendingCount = students.filter((s) => s.totalWorkingDays === 0).length;

  return {
    totalStudents: students.length,
    totalFaculty,
    totalRecords,
    totalPresent,
    totalAbsent,
    overallAttendancePercentage,
    studentsBelowThreshold: shortageStudents.length,
    studentsEligibleCount,
    studentsPendingCount,
    threshold: settings.minAttendanceThreshold,
    todayDate,
    todayPresent: Number(todayRow.today_present),
    todayAbsent: Number(todayRow.today_absent),
    todayMarked: Number(todayRow.total_marked),
    dailyTrend: getDailyTrend(),
    shortageStudents,
    recentEntries: getAttendanceEntries({ limit: 15 }),
  };
}

export function getStudentSelfDashboard(studentId: number): StudentSelfDashboard | null {
  const student = getStudentByIdWithStats(studentId);
  if (!student) return null;

  const settings = getClassSettings();
  const records = getAttendanceEntries({ studentId });

  const monthRows = db
    .prepare(
      `SELECT
        substr(attendance_date, 1, 7) AS month_key,
        SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) AS present_count,
        SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) AS absent_count,
        COUNT(*) AS total_count
      FROM attendance
      WHERE student_id = ?
      GROUP BY substr(attendance_date, 1, 7)
      ORDER BY month_key ASC`
    )
    .all(studentId) as Record<string, unknown>[];

  const monthlySummary = monthRows.map((m) => {
    const present = Number(m.present_count);
    const absent = Number(m.absent_count);
    const total = Number(m.total_count);
    return {
      month: String(m.month_key),
      present,
      absent,
      total,
      percentage: total > 0 ? Math.round((present / total) * 10000) / 100 : 0,
    };
  });

  return {
    student,
    settings,
    records,
    monthlySummary,
  };
}
