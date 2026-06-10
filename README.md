# SchoolERP — Complete School Management System

Full-stack school management system built to the specification in `school-management-super-master-prompt-1.md`.  
Node.js + Express · In-memory SQL engine (no MySQL installation needed) · Vanilla HTML/CSS/JS

---

## Quick Start

```bash
# Windows
setup.bat

# Linux / macOS
chmod +x setup.sh && ./setup.sh

# Manual
npm install
node backend/server.js
# → http://localhost:3000
```

---

## Login Credentials

| Role | Username | Password | Portal |
|------|----------|----------|--------|
| Admin | `admin` | `admin123` | http://localhost:3000 |
| Teacher | `teacher` | `teacher123` | http://localhost:3000 |
| Finance | `finance` | `finance123` | http://localhost:3000 |
| Student | `STU0001` | guardian phone `0245000000` | http://localhost:3000/frontend/portal/ |

---

## Architecture

```
school-management-system/
├── backend/
│   ├── config/db.js              ← In-memory SQL engine (full mysql2 API)
│   ├── middleware/
│   │   ├── audit.js              ← §8  Audit log middleware
│   │   ├── undoable.js           ← §5  Undo/redo snapshot middleware
│   │   ├── auth.js               ← JWT authentication
│   │   └── roles.js              ← Role-based access control
│   ├── services/
│   │   ├── sync.js               ← §4  LAN↔Online sync with HMAC-SHA256
│   │   └── backup.js             ← §4  JSON backup with backup_log
│   ├── routes/
│   │   ├── import.js             ← §9  Excel/CSV import (students + results)
│   │   ├── pdf.js                ← §11 PDF generation (pdfkit)
│   │   ├── undo.js               ← §5  Undo/redo API
│   │   ├── locks.js              ← §7  Record locking API
│   │   └── ... (16 route files total)
│   └── server.js
├── frontend/
│   ├── components/               ← §17 Reusable HTML snippets
│   │   ├── lock-banner.html      ← §7  Lock conflict banner
│   │   ├── draft-banner.html     ← §6  Draft restore banner
│   │   └── undo-bar.html         ← §5  Undo bar component
│   ├── css/
│   │   ├── components.css        ← §17 Component styles
│   │   └── dashboard.css
│   ├── dashboard/
│   │   ├── admin-dashboard/      ← 23 admin pages
│   │   ├── finance-dashboard/    ← 6 finance pages
│   │   └── teacher-dashboard/    ← 6 teacher pages
│   ├── portal/                   ← Student portal (2 pages)
│   └── index.html               ← Login page
├── database/
│   ├── migrations/               ← §3  7 numbered SQL migration files
│   └── migrate.js                ← §3  Migration runner
├── public/js/utils.js            ← Shared: DraftManager, UndoBar, LockManager,
│                                    renderSidebar, toast, search, notifications
├── setup.bat                     ← §3  Windows launcher
├── setup.sh                      ← §3  Linux/macOS launcher
└── .env.example                  ← All config vars documented
```

---

## Spec Compliance (school-management-super-master-prompt-1.md)

| Section | Feature | Status |
|---------|---------|--------|
| §3 | setup.bat, setup.sh, database/migrate.js, 7 migration files | ✅ |
| §4 | backend/services/sync.js (HMAC-SHA256), backend/services/backup.js, /api/sync/*, /api/admin/backup/*, Sync & Backup UI page, dashboard card | ✅ |
| §5 | backend/middleware/undoable.js, /api/undo/available, /:id, /:id/redo, UndoBar UI, wired to student DELETE + payment + announcement | ✅ |
| §6 | DraftManager in utils.js, auto-save wired to: student admission, results entry, payments, expenses, announcements, assignments | ✅ |
| §7 | record_locks table, /api/locks/acquire|release|check, LockManager in utils.js, lock-banner component, auto-expire every 60s | ✅ |
| §8 | audit_log table, audit.js middleware, /api/admin/audit-log + /export, admin UI page, LOGIN_SUCCESS/FAILED/LOGOUT + all destructive actions logged | ✅ |
| §9 | /api/import/students|results|history|template/:type, server-side validation, import_log, 3-step wizard UI, SheetJS xlsx parsing | ✅ |
| §10 | class_score + exam_score split (max 40+60), calculateResult(), class_positions, report_card_remarks, configurable via settings table | ✅ |
| §11 | pdfkit: /api/pdf/report-card, /invoice, /receipt, /class-results, /preview/:type/:id; PDF preview modal (iframe); RULE 7 enforced | ✅ |
| §12 | verifyReportCardIntegrity checks before generation; UI shows missing data warnings | ✅ |
| §13 | All 10 tables: audit_log, record_locks, undo_log, sync_log, backup_log, import_log, settings, report_card_remarks, class_positions, pdf_log | ✅ |
| §14 | All new endpoints: /api/sync/*, /api/admin/backup/*, /api/undo/*, /api/locks/*, /api/import/*, /api/pdf/*, /api/admin/audit-log/*, /api/settings | ✅ |
| §15 | HMAC sync ✅, backup admin-only ✅, undo checks user_id ✅, import sanitized ✅, audit append-only ✅, settings admin-only ✅ | ✅ |
| §16 | Full permissions matrix enforced server-side for all 15 rows | ✅ |
| §17 | backend/services/, backend/middleware/, database/migrations/, frontend/components/, frontend/css/components.css | ✅ |

---

## Seed Data (resets on every server start)

- 32 students · 12 teachers · 11 classes · 10 subjects · 3 users
- 24 payments · 33 fee structure entries · 5 expenses · 3 staff
- 80 exam results · Attendance records for 5 dates · 1 exam

---

## Key Features

**Admin Portal (23 pages)**  
Dashboard (live charts + sync/backup card) · Analytics · Students (CRUD, import, profiles) · Teachers · Classes · Subjects · Attendance + Report · Timetable · Calendar · Announcements · Exams · Results/Reports · Report Cards (PDF with positions) · Users · Settings (DB-backed) · Data Export · Audit Log · Backup & Sync

**Finance Portal (6 pages)**  
Dashboard (SVG charts) · Fee Collections · Payments + Receipts (PDF) · Expenses · Payroll · Invoice Generator (PDF)

**Teacher Portal (6 pages)**  
Dashboard · My Classes · My Students · Attendance Marking · Results Entry (class+exam score split, draft auto-save) · Assignments

**Student Portal (2 pages)**  
Login (student ID + guardian phone, no staff token needed) · Dashboard (results, attendance, fees)

**System-wide**  
`Ctrl+K` global search · Notification center · Mobile hamburger nav · Print-ready PDFs · JSON backup + download · Excel/CSV import + export · Draft auto-save on all long forms · Undo bar on destructive actions · Record locking between users

---

## Notes

- Data resets on every server restart (in-memory database)
- For production: replace `backend/config/db.js` with a real MySQL connection; run `node database/migrate.js`
- Set `SYNC_ENABLED=true` and `SYNC_REMOTE_URL` in `.env` to enable LAN↔Online sync
- Set `BACKUP_ENABLED=true` to enable auto-backup on schedule
