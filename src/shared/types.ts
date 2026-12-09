export type UserRole = 'admin' | 'faculty' | 'student';

export type AttendanceStatus = 'Present' | 'Absent';

export interface AuthUser {
  id: number;
  role: UserRole;
  fullName: string;
  email: string;
  department: string;
  designation?: string;
  rollNumber?: string;
  year?: string;
  section?: string;
}

export interface ClassSettings {
  collegeName: string;
  department: string;
  year: string;
  section: string;
  academicYear: string;
  minAttendanceThreshold: number;
  updatedAt: string;
}

export interface StudentRecord {
  id: number;
  fullName: string;
  rollNumber: string;
  email: string;
  phone: string;
  guardianName: string;
  guardianPhone: string;
  department: string;
  year: string;
  section: string;
  createdAt: string;
  totalWorkingDays: number;
  presentDays: number;
  absentDays: number;
  attendancePercentage: number;
  eligible: boolean | null;
}

export interface FacultyRecord {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  createdAt: string;
}

export interface AttendanceEntry {
  id: number;
  studentId: number;
  rollNumber: string;
  studentName: string;
  attendanceDate: string;
  status: AttendanceStatus;
  markedByRole: 'admin' | 'faculty';
  markedById: number;
  markedByName: string;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface DailyRosterItem {
  studentId: number;
  rollNumber: string;
  fullName: string;
  email: string;
  attendanceId: number | null;
  status: AttendanceStatus | null;
  remarks: string;
  markedByName: string | null;
  updatedAt: string | null;
}

export interface DailyTrendPoint {
  date: string;
  present: number;
  absent: number;
  total: number;
  percentage: number;
}

export interface DashboardSummary {
  totalStudents: number;
  totalFaculty: number;
  totalRecords: number;
  totalPresent: number;
  totalAbsent: number;
  overallAttendancePercentage: number;
  studentsBelowThreshold: number;
  studentsEligibleCount: number;
  studentsPendingCount: number;
  threshold: number;
  todayDate: string;
  todayPresent: number;
  todayAbsent: number;
  todayMarked: number;
  dailyTrend: DailyTrendPoint[];
  shortageStudents: StudentRecord[];
  recentEntries: AttendanceEntry[];
}

export interface StudentSelfDashboard {
  student: StudentRecord;
  settings: ClassSettings;
  records: AttendanceEntry[];
  monthlySummary: {
    month: string;
    present: number;
    absent: number;
    total: number;
    percentage: number;
  }[];
}
