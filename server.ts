import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  db,
  getAdminCount,
  getAttendanceEntries,
  getClassSettings,
  getDailyRoster,
  getDailyTrend,
  getDashboardSummary,
  getFacultyList,
  getStudentByIdWithStats,
  getStudentSelfDashboard,
  getStudentWithStatsList,
  updateClassSettings,
} from './src/server/db.ts';
import {
  hashPassword,
  requireAuth,
  requireRole,
  safeCompareStrings,
  signSessionToken,
  verifyPassword,
} from './src/server/auth.ts';
import type { AuthenticatedRequest } from './src/server/auth.ts';
import type { AttendanceStatus, AuthUser, UserRole } from './src/shared/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function todayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function cleanStr(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function isValidDateString(dateStr: string): boolean {
  if (!DATE_REGEX.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(dateStr);
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Auth status endpoint (public, returns no secrets or emails)
  app.get('/api/auth/status', (_req, res) => {
    const envAdminPassword = cleanStr(process.env.ADMIN_PASSWORD);
    const adminConfigured = Boolean(envAdminPassword) || getAdminCount() > 0;
    res.json({
      adminConfigured,
      envAdminActive: Boolean(envAdminPassword),
      settings: getClassSettings(),
    });
  });

  // One-time first-run Admin setup (locks permanently once claimed or when ADMIN_PASSWORD env is set)
  app.post('/api/auth/admin-setup', (req, res) => {
    const envAdminPassword = cleanStr(process.env.ADMIN_PASSWORD);
    if (envAdminPassword) {
      res.status(403).json({ error: 'Admin account is managed via environment configuration.' });
      return;
    }

    const fullName = cleanStr(req.body?.fullName);
    const email = cleanStr(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter the administrator full name.' });
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'Please enter a valid administrator email ID.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    try {
      db.exec('BEGIN IMMEDIATE');
      const existingCount = getAdminCount();
      if (existingCount > 0) {
        db.exec('ROLLBACK');
        res.status(403).json({ error: 'Administrator account has already been initialized.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const info = db
        .prepare('INSERT INTO admins (full_name, email, password_hash) VALUES (?, ?, ?)')
        .run(fullName, email, passwordHash);

      db.exec('COMMIT');

      const adminId = Number(info.lastInsertRowid);
      const user: AuthUser = {
        id: adminId,
        role: 'admin',
        fullName,
        email,
        department: 'Information Technology',
      };
      const token = signSessionToken({
        sub: adminId,
        role: 'admin',
        email,
        fullName,
      });

      res.status(201).json({ token, user });
    } catch (error) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      console.error('Admin setup failed:', error);
      res.status(500).json({ error: 'Failed to initialize administrator account.' });
    }
  });

  // Role-based Login
  app.post('/api/auth/login', (req, res) => {
    const role = cleanStr(req.body?.role) as UserRole;
    const email = cleanStr(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (role !== 'admin' && role !== 'faculty' && role !== 'student') {
      res.status(400).json({ error: 'Invalid login role specified.' });
      return;
    }
    if (!EMAIL_REGEX.test(email) || !password) {
      res.status(400).json({ error: 'Email ID and password are required.' });
      return;
    }

    if (role === 'admin') {
      const envAdminPassword = cleanStr(process.env.ADMIN_PASSWORD);
      const envAdminEmail = (cleanStr(process.env.ADMIN_EMAIL) || 'admin@mahendra.edu.in').toLowerCase();

      if (envAdminPassword) {
        if (email === envAdminEmail && safeCompareStrings(password, envAdminPassword)) {
          const user: AuthUser = {
            id: 0,
            role: 'admin',
            fullName: 'System Administrator',
            email: envAdminEmail,
            department: 'Information Technology',
          };
          const token = signSessionToken({
            sub: 0,
            role: 'admin',
            email: envAdminEmail,
            fullName: user.fullName,
          });
          res.json({ token, user });
          return;
        }
        res.status(401).json({ error: 'Invalid administrator email ID or password.' });
        return;
      }

      const row = db
        .prepare('SELECT id, full_name, email, password_hash FROM admins WHERE email = ?')
        .get(email) as Record<string, unknown> | undefined;

      if (!row || !verifyPassword(password, String(row.password_hash))) {
        res.status(401).json({ error: 'Invalid administrator email ID or password.' });
        return;
      }

      const user: AuthUser = {
        id: Number(row.id),
        role: 'admin',
        fullName: String(row.full_name),
        email: String(row.email),
        department: 'Information Technology',
      };
      const token = signSessionToken({
        sub: user.id,
        role: 'admin',
        email: user.email,
        fullName: user.fullName,
      });
      res.json({ token, user });
      return;
    }

    if (role === 'faculty') {
      const row = db
        .prepare(
          'SELECT id, full_name, email, designation, department, password_hash FROM faculty WHERE email = ?'
        )
        .get(email) as Record<string, unknown> | undefined;

      if (!row || !verifyPassword(password, String(row.password_hash))) {
        res.status(401).json({ error: 'Invalid faculty email ID or password.' });
        return;
      }

      const user: AuthUser = {
        id: Number(row.id),
        role: 'faculty',
        fullName: String(row.full_name),
        email: String(row.email),
        designation: String(row.designation),
        department: String(row.department),
      };
      const token = signSessionToken({
        sub: user.id,
        role: 'faculty',
        email: user.email,
        fullName: user.fullName,
      });
      res.json({ token, user });
      return;
    }

    // Student login
    const row = db
      .prepare(
        'SELECT id, full_name, email, roll_number, department, year, section, password_hash FROM students WHERE email = ?'
      )
      .get(email) as Record<string, unknown> | undefined;

    if (!row || !verifyPassword(password, String(row.password_hash))) {
      res.status(401).json({ error: 'Invalid student email ID or password.' });
      return;
    }

    const user: AuthUser = {
      id: Number(row.id),
      role: 'student',
      fullName: String(row.full_name),
      email: String(row.email),
      rollNumber: String(row.roll_number),
      department: String(row.department),
      year: String(row.year),
      section: String(row.section),
    };
    const token = signSessionToken({
      sub: user.id,
      role: 'student',
      email: user.email,
      fullName: user.fullName,
    });
    res.json({ token, user });
  });

  // Current authenticated profile
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.auth!;
    if (auth.role === 'admin') {
      res.json({
        user: {
          id: auth.sub,
          role: 'admin',
          fullName: auth.fullName,
          email: auth.email,
          department: 'Information Technology',
        } satisfies AuthUser,
      });
      return;
    }

    if (auth.role === 'faculty') {
      const row = db
        .prepare('SELECT id, full_name, email, designation, department FROM faculty WHERE id = ?')
        .get(auth.sub) as Record<string, unknown> | undefined;
      if (!row) {
        res.status(401).json({ error: 'Faculty account not found.' });
        return;
      }
      res.json({
        user: {
          id: Number(row.id),
          role: 'faculty',
          fullName: String(row.full_name),
          email: String(row.email),
          designation: String(row.designation),
          department: String(row.department),
        } satisfies AuthUser,
      });
      return;
    }

    const row = db
      .prepare(
        'SELECT id, full_name, email, roll_number, department, year, section FROM students WHERE id = ?'
      )
      .get(auth.sub) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(401).json({ error: 'Student account not found.' });
      return;
    }
    res.json({
      user: {
        id: Number(row.id),
        role: 'student',
        fullName: String(row.full_name),
        email: String(row.email),
        rollNumber: String(row.roll_number),
        department: String(row.department),
        year: String(row.year),
        section: String(row.section),
      } satisfies AuthUser,
    });
  });

  // Password change for authenticated user (Admin DB account, Faculty, or Student)
  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
    const auth = req.auth!;
    if (auth.role === 'admin' && auth.sub === 0) {
      res.status(400).json({
        error: 'Environment-configured admin passwords must be updated in project Secrets.',
      });
      return;
    }

    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword || newPassword.length < 6) {
      res.status(400).json({
        error: 'Current password is required and new password must be at least 6 characters.',
      });
      return;
    }

    const table =
      auth.role === 'admin' ? 'admins' : auth.role === 'faculty' ? 'faculty' : 'students';
    const row = db
      .prepare(`SELECT password_hash FROM ${table} WHERE id = ?`)
      .get(auth.sub) as { password_hash: string } | undefined;

    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const nextHash = hashPassword(newPassword);
    db.prepare(`UPDATE ${table} SET password_hash = ? WHERE id = ?`).run(nextHash, auth.sub);
    res.json({ message: 'Password updated successfully.' });
  });

  // Settings routes
  app.get('/api/settings', requireAuth, (_req, res) => {
    res.json({ settings: getClassSettings() });
  });

  app.put('/api/settings', requireAuth, requireRole('admin'), (req, res) => {
    const academicYear = cleanStr(req.body?.academicYear);
    const threshold = Number(req.body?.minAttendanceThreshold);

    if (academicYear.length < 4 || academicYear.length > 20) {
      res.status(400).json({ error: 'Academic year must be between 4 and 20 characters.' });
      return;
    }
    if (!Number.isInteger(threshold) || threshold < 1 || threshold > 100) {
      res.status(400).json({ error: 'Minimum attendance threshold must be an integer from 1 to 100.' });
      return;
    }

    const updated = updateClassSettings({
      academicYear,
      minAttendanceThreshold: threshold,
    });
    res.json({ settings: updated });
  });

  // Student Management (Admin & Faculty can view; ONLY Admin can create/edit/delete)
  app.get('/api/students', requireAuth, requireRole('admin', 'faculty'), (_req, res) => {
    res.json({ students: getStudentWithStatsList(), settings: getClassSettings() });
  });

  app.post('/api/students', requireAuth, requireRole('admin'), (req, res) => {
    const fullName = cleanStr(req.body?.fullName);
    const rollNumber = cleanStr(req.body?.rollNumber).toUpperCase();
    const email = cleanStr(req.body?.email).toLowerCase();
    const phone = cleanStr(req.body?.phone);
    const guardianName = cleanStr(req.body?.guardianName);
    const guardianPhone = cleanStr(req.body?.guardianPhone);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    // Enforce single-class scope: IT – Second Year – B Section
    const department = 'Information Technology';
    const year = 'Second Year';
    const section = 'B';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Student full name is required.' });
      return;
    }
    if (rollNumber.length < 2) {
      res.status(400).json({ error: 'Roll number is required.' });
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'A valid student email ID is required.' });
      return;
    }
    if (phone.length < 7) {
      res.status(400).json({ error: 'A valid student phone number is required.' });
      return;
    }
    if (guardianName.length < 2) {
      res.status(400).json({ error: 'Guardian name is required.' });
      return;
    }
    if (guardianPhone.length < 7) {
      res.status(400).json({ error: 'A valid guardian phone number is required.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Login password must be at least 6 characters.' });
      return;
    }

    const dupRoll = db
      .prepare('SELECT id FROM students WHERE roll_number = ?')
      .get(rollNumber);
    if (dupRoll) {
      res.status(409).json({
        error: `Roll number "${rollNumber}" is already registered in IT Second Year B Section.`,
      });
      return;
    }

    const dupEmail = db.prepare('SELECT id FROM students WHERE email = ?').get(email);
    if (dupEmail) {
      res.status(409).json({ error: `Student email ID "${email}" is already registered.` });
      return;
    }

    try {
      const passwordHash = hashPassword(password);
      const result = db
        .prepare(
          `INSERT INTO students (
            full_name, roll_number, email, phone, guardian_name, guardian_phone,
            department, year, section, password_hash
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          fullName,
          rollNumber,
          email,
          phone,
          guardianName,
          guardianPhone,
          department,
          year,
          section,
          passwordHash
        );

      const student = getStudentByIdWithStats(Number(result.lastInsertRowid));
      res.status(201).json({ student });
    } catch (error) {
      console.error('Create student failed:', error);
      res.status(500).json({ error: 'Failed to register student.' });
    }
  });

  app.put('/api/students/:id', requireAuth, requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid student ID.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM students WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const fullName = cleanStr(req.body?.fullName);
    const rollNumber = cleanStr(req.body?.rollNumber).toUpperCase();
    const email = cleanStr(req.body?.email).toLowerCase();
    const phone = cleanStr(req.body?.phone);
    const guardianName = cleanStr(req.body?.guardianName);
    const guardianPhone = cleanStr(req.body?.guardianPhone);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2 || rollNumber.length < 2 || !EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'Valid full name, roll number, and email ID are required.' });
      return;
    }
    if (phone.length < 7 || guardianName.length < 2 || guardianPhone.length < 7) {
      res.status(400).json({ error: 'Valid phone number, guardian name, and guardian phone are required.' });
      return;
    }
    if (password && password.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    const dupRoll = db
      .prepare('SELECT id FROM students WHERE roll_number = ? AND id != ?')
      .get(rollNumber, id);
    if (dupRoll) {
      res.status(409).json({
        error: `Roll number "${rollNumber}" is already assigned to another student.`,
      });
      return;
    }

    const dupEmail = db
      .prepare('SELECT id FROM students WHERE email = ? AND id != ?')
      .get(email, id);
    if (dupEmail) {
      res.status(409).json({
        error: `Email ID "${email}" is already assigned to another student.`,
      });
      return;
    }

    try {
      if (password) {
        const passwordHash = hashPassword(password);
        db.prepare(
          `UPDATE students
           SET full_name = ?, roll_number = ?, email = ?, phone = ?, guardian_name = ?,
               guardian_phone = ?, department = 'Information Technology', year = 'Second Year',
               section = 'B', password_hash = ?, updated_at = datetime('now')
           WHERE id = ?`
        ).run(fullName, rollNumber, email, phone, guardianName, guardianPhone, passwordHash, id);
      } else {
        db.prepare(
          `UPDATE students
           SET full_name = ?, roll_number = ?, email = ?, phone = ?, guardian_name = ?,
               guardian_phone = ?, department = 'Information Technology', year = 'Second Year',
               section = 'B', updated_at = datetime('now')
           WHERE id = ?`
        ).run(fullName, rollNumber, email, phone, guardianName, guardianPhone, id);
      }

      const student = getStudentByIdWithStats(id);
      res.json({ student });
    } catch (error) {
      console.error('Update student failed:', error);
      res.status(500).json({ error: 'Failed to update student.' });
    }
  });

  app.delete('/api/students/:id', requireAuth, requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid student ID.' });
      return;
    }

    const info = db.prepare('DELETE FROM students WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.json({ deletedId: id });
  });

  // Faculty Management (Admin only)
  app.get('/api/faculty', requireAuth, requireRole('admin'), (_req, res) => {
    res.json({ faculty: getFacultyList() });
  });

  app.post('/api/faculty', requireAuth, requireRole('admin'), (req, res) => {
    const fullName = cleanStr(req.body?.fullName);
    const email = cleanStr(req.body?.email).toLowerCase();
    const phone = cleanStr(req.body?.phone);
    const designation = cleanStr(req.body?.designation) || 'Assistant Professor';
    const department = cleanStr(req.body?.department) || 'Information Technology';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Faculty full name is required.' });
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'A valid faculty email ID is required.' });
      return;
    }
    if (phone.length < 7) {
      res.status(400).json({ error: 'A valid faculty phone number is required.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Login password must be at least 6 characters.' });
      return;
    }

    const dup = db.prepare('SELECT id FROM faculty WHERE email = ?').get(email);
    if (dup) {
      res.status(409).json({ error: `Faculty email ID "${email}" is already registered.` });
      return;
    }

    try {
      const passwordHash = hashPassword(password);
      const result = db
        .prepare(
          `INSERT INTO faculty (full_name, email, phone, designation, department, password_hash)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(fullName, email, phone, designation, department, passwordHash);

      const created = db
        .prepare('SELECT id, full_name, email, phone, designation, department, created_at FROM faculty WHERE id = ?')
        .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

      res.status(201).json({
        faculty: {
          id: Number(created.id),
          fullName: String(created.full_name),
          email: String(created.email),
          phone: String(created.phone),
          designation: String(created.designation),
          department: String(created.department),
          createdAt: String(created.created_at),
        },
      });
    } catch (error) {
      console.error('Create faculty failed:', error);
      res.status(500).json({ error: 'Failed to register faculty member.' });
    }
  });

  app.put('/api/faculty/:id', requireAuth, requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid faculty ID.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM faculty WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Faculty member not found.' });
      return;
    }

    const fullName = cleanStr(req.body?.fullName);
    const email = cleanStr(req.body?.email).toLowerCase();
    const phone = cleanStr(req.body?.phone);
    const designation = cleanStr(req.body?.designation) || 'Assistant Professor';
    const department = cleanStr(req.body?.department) || 'Information Technology';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2 || !EMAIL_REGEX.test(email) || phone.length < 7) {
      res.status(400).json({ error: 'Valid full name, email ID, and phone number are required.' });
      return;
    }
    if (password && password.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    const dup = db.prepare('SELECT id FROM faculty WHERE email = ? AND id != ?').get(email, id);
    if (dup) {
      res.status(409).json({ error: `Faculty email ID "${email}" is already assigned to another member.` });
      return;
    }

    try {
      if (password) {
        const passwordHash = hashPassword(password);
        db.prepare(
          `UPDATE faculty
           SET full_name = ?, email = ?, phone = ?, designation = ?, department = ?,
               password_hash = ?, updated_at = datetime('now')
           WHERE id = ?`
        ).run(fullName, email, phone, designation, department, passwordHash, id);
      } else {
        db.prepare(
          `UPDATE faculty
           SET full_name = ?, email = ?, phone = ?, designation = ?, department = ?,
               updated_at = datetime('now')
           WHERE id = ?`
        ).run(fullName, email, phone, designation, department, id);
      }

      const updated = db
        .prepare('SELECT id, full_name, email, phone, designation, department, created_at FROM faculty WHERE id = ?')
        .get(id) as Record<string, unknown>;

      res.json({
        faculty: {
          id: Number(updated.id),
          fullName: String(updated.full_name),
          email: String(updated.email),
          phone: String(updated.phone),
          designation: String(updated.designation),
          department: String(updated.department),
          createdAt: String(updated.created_at),
        },
      });
    } catch (error) {
      console.error('Update faculty failed:', error);
      res.status(500).json({ error: 'Failed to update faculty member.' });
    }
  });

  app.delete('/api/faculty/:id', requireAuth, requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid faculty ID.' });
      return;
    }

    const info = db.prepare('DELETE FROM faculty WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Faculty member not found.' });
      return;
    }
    res.json({ deletedId: id });
  });

  // Attendance Management (Admin & Faculty)
  app.get('/api/attendance/date/:date', requireAuth, requireRole('admin', 'faculty'), (req, res) => {
    const date = cleanStr(req.params.date);
    if (!isValidDateString(date)) {
      res.status(400).json({ error: 'Invalid date format. Expected YYYY-MM-DD.' });
      return;
    }
    const roster = getDailyRoster(date);
    const alreadyMarked = roster.some((r) => r.attendanceId !== null);
    res.json({ date, alreadyMarked, roster });
  });

  app.post(
    '/api/attendance/daily',
    requireAuth,
    requireRole('admin', 'faculty'),
    (req: AuthenticatedRequest, res) => {
      const date = cleanStr(req.body?.date);
      const allowOverwrite = Boolean(req.body?.allowOverwrite);
      const rawEntries = Array.isArray(req.body?.entries) ? req.body.entries : [];

      if (!isValidDateString(date)) {
        res.status(400).json({ error: 'Invalid attendance date. Expected YYYY-MM-DD.' });
        return;
      }
      if (rawEntries.length === 0) {
        res.status(400).json({ error: 'No student attendance entries were provided.' });
        return;
      }

      const seenStudents = new Set<number>();
      const entries: { studentId: number; status: AttendanceStatus; remarks: string }[] = [];

      for (const item of rawEntries) {
        const studentId = Number(item?.studentId);
        const status = item?.status;
        const remarks = cleanStr(item?.remarks).slice(0, 200);
        if (!Number.isInteger(studentId) || studentId <= 0) {
          res.status(400).json({ error: 'Invalid student ID in attendance submission.' });
          return;
        }
        if (status !== 'Present' && status !== 'Absent') {
          res.status(400).json({ error: 'Attendance status must be either Present or Absent.' });
          return;
        }
        if (seenStudents.has(studentId)) {
          res.status(409).json({ error: 'Duplicate student entries detected for the same date.' });
          return;
        }
        seenStudents.add(studentId);
        entries.push({ studentId, status, remarks });
      }

      const auth = req.auth!;
      const markerRole = auth.role === 'admin' ? 'admin' : 'faculty';

      try {
        db.exec('BEGIN IMMEDIATE');

        if (!allowOverwrite) {
          const existingCountRow = db
            .prepare('SELECT COUNT(*) AS cnt FROM attendance WHERE attendance_date = ?')
            .get(date) as { cnt: number };
          if (Number(existingCountRow.cnt) > 0) {
            // Check if any submitted student already has an entry on this date
            const checkStmt = db.prepare(
              'SELECT id FROM attendance WHERE student_id = ? AND attendance_date = ?'
            );
            for (const entry of entries) {
              if (checkStmt.get(entry.studentId, date)) {
                db.exec('ROLLBACK');
                res.status(409).json({
                  error: `Attendance for ${date} is already recorded. Enable edit mode to update existing records.`,
                });
                return;
              }
            }
          }
        }

        const studentExistsStmt = db.prepare('SELECT id FROM students WHERE id = ?');
        const upsertStmt = db.prepare(`
          INSERT INTO attendance (
            student_id, attendance_date, status, marked_by_role, marked_by_id, marked_by_name, remarks
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(student_id, attendance_date) DO UPDATE SET
            status = excluded.status,
            marked_by_role = excluded.marked_by_role,
            marked_by_id = excluded.marked_by_id,
            marked_by_name = excluded.marked_by_name,
            remarks = excluded.remarks,
            updated_at = datetime('now')
        `);

        for (const entry of entries) {
          if (!studentExistsStmt.get(entry.studentId)) {
            db.exec('ROLLBACK');
            res.status(404).json({ error: `Student ID ${entry.studentId} does not exist.` });
            return;
          }
          upsertStmt.run(
            entry.studentId,
            date,
            entry.status,
            markerRole,
            auth.sub,
            auth.fullName,
            entry.remarks
          );
        }

        db.exec('COMMIT');
        res.json({
          date,
          savedCount: entries.length,
          roster: getDailyRoster(date),
        });
      } catch (error) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // ignore
        }
        console.error('Save daily attendance failed:', error);
        res.status(500).json({ error: 'Failed to save attendance records.' });
      }
    }
  );

  app.put(
    '/api/attendance/:id',
    requireAuth,
    requireRole('admin', 'faculty'),
    (req: AuthenticatedRequest, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid attendance record ID.' });
        return;
      }

      const status = req.body?.status;
      const remarks = cleanStr(req.body?.remarks).slice(0, 200);
      if (status !== 'Present' && status !== 'Absent') {
        res.status(400).json({ error: 'Status must be Present or Absent.' });
        return;
      }

      const auth = req.auth!;
      const markerRole = auth.role === 'admin' ? 'admin' : 'faculty';

      const info = db
        .prepare(
          `UPDATE attendance
           SET status = ?, remarks = ?, marked_by_role = ?, marked_by_id = ?, marked_by_name = ?,
               updated_at = datetime('now')
           WHERE id = ?`
        )
        .run(status, remarks, markerRole, auth.sub, auth.fullName, id);

      if (info.changes === 0) {
        res.status(404).json({ error: 'Attendance record not found.' });
        return;
      }

      res.json({ updatedId: id });
    }
  );

  app.delete('/api/attendance/:id', requireAuth, requireRole('admin'), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid attendance record ID.' });
      return;
    }

    const info = db.prepare('DELETE FROM attendance WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Attendance record not found.' });
      return;
    }
    res.json({ deletedId: id });
  });

  app.get('/api/attendance/records', requireAuth, requireRole('admin', 'faculty'), (req, res) => {
    const date = cleanStr(req.query.date);
    const status = cleanStr(req.query.status);
    const today = todayISO();

    const entries = getAttendanceEntries({
      date: date && isValidDateString(date) ? date : undefined,
      status: status === 'Present' || status === 'Absent' ? status : undefined,
    });

    res.json({
      summary: getDashboardSummary(today),
      students: getStudentWithStatsList(),
      entries,
      dailyTrend: getDailyTrend(),
      settings: getClassSettings(),
    });
  });

  app.get('/api/dashboard/summary', requireAuth, requireRole('admin', 'faculty'), (_req, res) => {
    res.json({
      summary: getDashboardSummary(todayISO()),
      students: getStudentWithStatsList(),
      settings: getClassSettings(),
    });
  });

  app.get('/api/reports/overview', requireAuth, requireRole('admin', 'faculty'), (_req, res) => {
    const today = todayISO();
    res.json({
      summary: getDashboardSummary(today),
      students: getStudentWithStatsList(),
      dailyTrend: getDailyTrend(),
      entries: getAttendanceEntries(),
      settings: getClassSettings(),
    });
  });

  // Student-only personal dashboard (STRICTLY VIEW-ONLY, scoped to req.auth.sub)
  app.get('/api/student/me', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
    const data = getStudentSelfDashboard(req.auth!.sub);
    if (!data) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }
    res.json(data);
  });

  // Catch-all for unknown /api routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
