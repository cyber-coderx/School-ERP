/**
 * Teacher Scope Middleware (Section 9 — Hard Rule)
 * Resolves a teacher's full list of assigned class IDs from:
 *   1. Classes where teacher is the class teacher (classes.teacher_id = teacherId)
 *   2. Classes from teacher_subjects assignments
 * Attaches req.assignedClassIds to request. Admins/Finance skip scoping (all classes).
 */
const db = require('../config/db');

async function resolveTeacherClasses(req, res, next) {
  // Admins and finance users skip teacher scoping
  if (req.user.role !== 'teacher') {
    req.assignedClassIds = null; // null = no restriction
    return next();
  }

  const teacherId = req.user.teacher_id;
  if (!teacherId) {
    req.assignedClassIds = [];
    return next();
  }

  try {
    const [direct] = await db.promise().query(
      'SELECT id AS class_id FROM classes WHERE class_teacher_id = ?', [teacherId]
    );
    const [viaSubjects] = await db.promise().query(
      'SELECT DISTINCT class_id FROM teacher_subjects WHERE teacher_id = ?', [teacherId]
    );

    req.assignedClassIds = [
      ...new Set([
        ...direct.map(r => r.class_id),
        ...viaSubjects.map(r => r.class_id)
      ])
    ];
    next();
  } catch(e) {
    console.error('resolveTeacherClasses error:', e.message);
    req.assignedClassIds = [];
    next();
  }
}

/**
 * Check if a specific class is in the teacher's assigned list.
 * Pass to a route as middleware to enforce per-class scoping.
 */
function requireClassAccess(classIdParam = 'classId') {
  return (req, res, next) => {
    if (req.assignedClassIds === null) return next(); // admin/finance bypass
    const classId = Number(req.params[classIdParam]);
    if (!req.assignedClassIds.includes(classId)) {
      return res.status(403).json({ error: 'Access denied: not your class' });
    }
    next();
  };
}

module.exports = resolveTeacherClasses;
module.exports.requireClassAccess = requireClassAccess;
