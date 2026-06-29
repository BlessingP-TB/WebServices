import express from 'express'
import cors from 'cors'
import multer from 'multer'
import { findUserForLogin, getDatabaseSnapshot, initDatabase, createUser, generatePasswordResetToken, resetUserPassword, verifyEmailToken, listUsers, updateUserById, deleteUserById, createCourse, updateCourseById, deleteCourseById, createVenue, updateVenueById, deleteVenueById, getVenueById, createFaculty, updateFacultyById, deleteFacultyById, listFaculties, createAcademicCourse, updateAcademicCourseById, deleteAcademicCourseById, listAcademicCoursesByFaculty, listAllAcademicCourses, getPool, createAllocation } from './db.js'
import { initialDb } from './data.js'
import { scheduleTimetable } from './lib/universityScheduler.js'
import { initEmailService, sendEmail, emailTemplates } from './email.js'
import { extractRegistrationData } from './services/RegistrationService.js'
import fs from 'fs'
import path from 'path'
import { randomUUID } from 'node:crypto'

const app = express()
const port = process.env.PORT || 3001
const host = process.env.HOST || '0.0.0.0'
const backendUrl = process.env.BACKEND_URL || `http://localhost:${port}`
const upload = multer({ storage: multer.memoryStorage() })
let databaseBootstrapError = null

app.use(cors())
app.use(express.json())

// Simple request logging to aid debugging of 404s and routing issues
app.use((req, _res, next) => {
  console.log(`${new Date().toISOString()} => ${req.method} ${req.originalUrl}`)
  next()
})

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'labsync-backend' })
})

const normalizeText = (value) => String(value ?? '').trim()

const buildTimetableNotificationBody = (courses, sessionsByCourse, title) => {
  const safeCourses = Array.isArray(courses) ? courses.filter(Boolean) : []
  const modulesText = safeCourses.map((course) => `${course.code} - ${course.name}`).join('; ')
  const sessionLines = []

  for (const course of safeCourses) {
    const sessions = sessionsByCourse.get(course.id) || []
    if (sessions.length === 0) {
      sessionLines.push(`- ${course.code}: No scheduled sessions yet.`)
      continue
    }

    for (const session of sessions) {
      sessionLines.push(`- ${course.code}: ${session.date} ${session.startTime}-${session.endTime} @ ${session.venueName || 'TBA'}`)
    }
  }

  const maxLines = 25
  const clippedLines = sessionLines.slice(0, maxLines)
  const extraCount = Math.max(0, sessionLines.length - maxLines)
  const message = [
    modulesText ? `The timetable for your module(s) has been published: ${modulesText}` : 'The timetable for your module(s) has been published.',
    '',
    'Scheduled sessions:',
    ...clippedLines,
    extraCount > 0 ? `...and ${extraCount} more session(s).` : '',
  ].filter(Boolean).join('\n')

  return { title, message, modulesText, sessionCount: sessionLines.length }
}

const insertNotificationRow = async (activePool, { fromUserId, toRole, toUserId, title, message }) => {
  const id = randomUUID().replace(/-/g, '').slice(0, 32)
  const createdAt = new Date().toISOString().slice(0, 19).replace('T', ' ')

  await activePool.execute(
    'INSERT INTO notifications (id, from_user_id, to_role, to_user_id, title, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, fromUserId, toRole, toUserId, title, message, createdAt]
  )

  return { id, createdAt }
}

const buildLecturerCourseMap = (courses) => {
  const byLecturer = new Map()

  for (const course of courses || []) {
    const lecturerId = normalizeText(course?.lecturerId)
    if (!lecturerId) continue

    const list = byLecturer.get(lecturerId) || []
    list.push(course)
    byLecturer.set(lecturerId, list)
  }

  return byLecturer
}

const createLecturerTimetableNotifications = async (activePool, { actorId = 'system', courses = [], sessionsByCourse = new Map() }) => {
  const lecturerCourses = buildLecturerCourseMap(courses)
  const lecturerIds = [...lecturerCourses.keys()]

  if (lecturerIds.length === 0) {
    return []
  }

  const placeholders = lecturerIds.map(() => '?').join(',')
  const [lecturers] = await activePool.query(
    `SELECT id, name, email FROM users WHERE role = 'Lecturer' AND id IN (${placeholders})`,
    lecturerIds
  )

  const created = []
  for (const lecturer of lecturers || []) {
    const assignedCourses = lecturerCourses.get(lecturer.id) || []
    if (assignedCourses.length === 0) {
      continue
    }

    const { title, message } = buildTimetableNotificationBody(
      assignedCourses,
      sessionsByCourse,
      'Personal timetable published for your assigned modules'
    )

    await insertNotificationRow(activePool, {
      fromUserId: actorId,
      toRole: 'Lecturer',
      toUserId: lecturer.id,
      title,
      message,
    })

    created.push({
      userId: lecturer.id,
      userName: lecturer.name,
      modules: assignedCourses,
    })
  }

  return created
}

app.get('/api/db', async (_req, res, next) => {
  try {
    const db = await getDatabaseSnapshot()
    res.json(db)
  } catch (error) {
    const degradedReason = databaseBootstrapError?.message || error.message
    return res.json({
      ...initialDb,
      degraded: true,
      degradedReason,
    })
  }
})

app.post('/api/admin/courses', async (req, res, next) => {
  try {
    const result = await createCourse(req.body ?? {})
    if (!result.success) {
      return res.status(400).json({ error: result.error })
    }

    res.status(201).json({ success: true, course: result.course })
  } catch (error) {
    next(error)
  }
})

app.put('/api/admin/courses/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) {
      return res.status(400).json({ error: 'Module id is required' })
    }

    const result = await updateCourseById(id, req.body ?? {})
    if (!result.success) {
      return res.status(400).json({ error: result.error })
    }

    res.json({ success: true, course: result.course })
  } catch (error) {
    next(error)
  }
})

app.delete('/api/admin/courses/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) {
      return res.status(400).json({ error: 'Module id is required' })
    }

    const result = await deleteCourseById(id)
    if (!result.success) {
      return res.status(400).json({ error: result.error })
    }

    res.json({ success: true })
  } catch (error) {
    next(error)
  }
})

// Venues management
app.post('/api/admin/venues', async (req, res, next) => {
  try {
    const { name, capacity, type, hasComputers } = req.body ?? {}

    if (!name || !capacity || !type) {
      return res.status(400).json({ error: 'Missing required fields: name, capacity, type' })
    }

    const result = await createVenue({ name, capacity, type, hasComputers })
    if (!result.success) {
      return res.status(400).json({ error: result.error })
    }

    res.status(201).json({ success: true, venue: result.venue })
  } catch (error) {
    next(error)
  }
})

app.put('/api/admin/venues/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Venue id is required' })

    const result = await updateVenueById(id, req.body ?? {})
    if (!result.success) return res.status(400).json({ error: result.error })

    res.json({ success: true, venue: result.venue })
  } catch (error) {
    next(error)
  }
})

app.delete('/api/admin/venues/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Venue id is required' })

    const result = await deleteVenueById(id)
    if (!result.success) return res.status(400).json({ error: result.error })

    res.json({ success: true })
  } catch (error) {
    next(error)
  }
})

// Fetch single venue
app.get('/api/admin/venues/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Venue id is required' })

    const venue = await getVenueById(id)
    if (!venue) return res.status(404).json({ error: 'Venue not found' })

    res.json({ success: true, venue })
  } catch (error) {
    next(error)
  }
})

// ──── FACULTY ENDPOINTS ────

app.post('/api/admin/faculties', async (req, res, next) => {
  try {
    const { abbreviation, name } = req.body ?? {}
    if (!abbreviation || !name) return res.status(400).json({ error: 'Faculty abbreviation and name are required' })

    const result = await createFaculty({ abbreviation, name })
    if (!result.success) return res.status(400).json({ error: result.error })

    res.json({ success: true, faculty: result.faculty })
  } catch (error) {
    next(error)
  }
})

app.get('/api/admin/faculties', async (req, res, next) => {
  try {
    const faculties = await listFaculties()
    res.json({ success: true, faculties })
  } catch (error) {
    next(error)
  }
})

app.put('/api/admin/faculties/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Faculty id is required' })

    const result = await updateFacultyById(id, req.body ?? {})
    if (!result.success) return res.status(400).json({ error: result.error })

    res.json({ success: true, faculty: result.faculty })
  } catch (error) {
    next(error)
  }
})

app.delete('/api/admin/faculties/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Faculty id is required' })

    const result = await deleteFacultyById(id)
    if (!result.success) return res.status(400).json({ error: result.error })

    res.json({ success: true })
  } catch (error) {
    next(error)
  }
})

app.get('/api/faculties', async (_req, res, next) => {
  try {
    const faculties = await listFaculties()
    res.json({ success: true, faculties })
  } catch (error) {
    next(error)
  }
})

app.get('/api/faculties/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Faculty id is required' })

    const db = await getDatabaseSnapshot()
    const faculty = (db.faculties || []).find((entry) => entry.id === id)
    if (!faculty) return res.status(404).json({ error: 'Faculty not found' })

    res.json({ success: true, faculty })
  } catch (error) {
    next(error)
  }
})

app.post('/api/faculties', async (req, res, next) => {
  try {
    const { abbreviation, name } = req.body ?? {}
    if (!abbreviation || !name) return res.status(400).json({ error: 'Faculty abbreviation and name are required' })

    const result = await createFaculty({ abbreviation, name })
    if (!result.success) return res.status(400).json({ error: result.error })

    res.status(201).json({ success: true, faculty: result.faculty })
  } catch (error) {
    next(error)
  }
})

app.put('/api/faculties/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Faculty id is required' })

    const result = await updateFacultyById(id, req.body ?? {})
    if (!result.success) return res.status(400).json({ error: result.error })

    res.json({ success: true, faculty: result.faculty })
  } catch (error) {
    next(error)
  }
})

app.delete('/api/faculties/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Faculty id is required' })

    const result = await deleteFacultyById(id)
    if (!result.success) return res.status(400).json({ error: result.error })

    res.json({ success: true })
  } catch (error) {
    next(error)
  }
})

// ──── ACADEMIC COURSE ENDPOINTS ────

app.post('/api/admin/academic-courses', async (req, res, next) => {
  try {
    const { facultyId, name, durationYears } = req.body ?? {}
    if (!facultyId || !name || !durationYears) {
      return res.status(400).json({ error: 'Faculty ID, course name, and duration are required' })
    }

    const result = await createAcademicCourse({ facultyId, name, durationYears })
    if (!result.success) return res.status(400).json({ error: result.error })

    res.json({ success: true, course: result.course })
  } catch (error) {
    next(error)
  }
})

app.get('/api/admin/academic-courses', async (req, res, next) => {
  try {
    const courses = await listAllAcademicCourses()
    res.json({ success: true, courses })
  } catch (error) {
    next(error)
  }
})

app.get('/api/admin/academic-courses/by-faculty/:facultyId', async (req, res, next) => {
  try {
    const { facultyId } = req.params
    if (!facultyId) return res.status(400).json({ error: 'Faculty ID is required' })

    const courses = await listAcademicCoursesByFaculty(facultyId)
    res.json({ success: true, courses })
  } catch (error) {
    next(error)
  }
})

app.put('/api/admin/academic-courses/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Course id is required' })

    const result = await updateAcademicCourseById(id, req.body ?? {})
    if (!result.success) return res.status(400).json({ error: result.error })

    res.json({ success: true, course: result.course })
  } catch (error) {
    next(error)
  }
})

app.delete('/api/admin/academic-courses/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Course id is required' })

    const result = await deleteAcademicCourseById(id)
    if (!result.success) return res.status(400).json({ error: result.error })

    res.json({ success: true })
  } catch (error) {
    next(error)
  }
})

app.get('/api/courses', async (_req, res, next) => {
  try {
    const db = await getDatabaseSnapshot()
    res.json({ success: true, courses: db.courses || [] })
  } catch (error) {
    next(error)
  }
})

app.get('/api/courses/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Course id is required' })

    const db = await getDatabaseSnapshot()
    const course = (db.courses || []).find((entry) => entry.id === id)
    if (!course) return res.status(404).json({ error: 'Course not found' })

    res.json({ success: true, course })
  } catch (error) {
    next(error)
  }
})

app.post('/api/courses', async (req, res, next) => {
  try {
    const result = await createCourse(req.body ?? {})
    if (!result.success) return res.status(400).json({ error: result.error })

    res.status(201).json({ success: true, course: result.course })
  } catch (error) {
    next(error)
  }
})

app.put('/api/courses/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Course id is required' })

    const result = await updateCourseById(id, req.body ?? {})
    if (!result.success) return res.status(400).json({ error: result.error })

    res.json({ success: true, course: result.course })
  } catch (error) {
    next(error)
  }
})

app.delete('/api/courses/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) return res.status(400).json({ error: 'Course id is required' })

    const result = await deleteCourseById(id)
    if (!result.success) return res.status(400).json({ error: result.error })

    res.json({ success: true })
  } catch (error) {
    next(error)
  }
})

// ──── TIMETABLE GENERATION ────
app.post('/api/admin/generate-timetable', async (req, res, next) => {
  try {
    // allow optional overrides in body: days, slots
    const overrides = req.body || {}
    const db = await getDatabaseSnapshot()

    const courses = Array.isArray(db.courses) ? db.courses : []
    const venues = Array.isArray(db.venues) ? db.venues : []
    // lecturers: staff users
    const lecturers = Array.isArray(db.users) ? db.users.filter((u) => ['Admin', 'Scheduler', 'Lecturer'].includes(u.role)) : []
    const baseAllocations = Array.isArray(db.allocations) ? db.allocations : []

    const config = {
      courses,
      venues,
      lecturers,
      baseAllocations,
      days: overrides.days || undefined,
      slots: overrides.slots || undefined,
      selectedFaculty: overrides.selectedFaculty || undefined,
      selectedYearOfStudy: overrides.selectedYearOfStudy || undefined,
      selectedSemesterType: overrides.selectedSemesterType || undefined,
      traceMode: Boolean(overrides.traceMode),
    }

    // Run scheduler (synchronous CPU-bound call)
    const result = scheduleTimetable(config)

    res.json({ success: true, result })
  } catch (error) {
    next(error)
  }
})

// Save generated allocations into the database
app.post('/api/admin/save-timetable', async (req, res, next) => {
  try {
    const { allocations = [], actorId = 'system' } = req.body ?? {}
    if (!Array.isArray(allocations)) return res.status(400).json({ error: 'allocations must be an array' })

    const created = []
    for (const a of allocations) {
      const allocationData = {
        id: a.id || `a-${Date.now()}-${Math.random().toString(16).slice(2,8)}`,
        courseId: a.courseId || a.course_id || a.course || null,
        venueId: a.venueId || a.venue_id || a.venue || null,
        lecturerId: a.lecturerId || a.lecturer_id || null,
        allocationDate: a.date || a.allocationDate || a.allocation_date || null,
        startTime: a.startTime || a.start_time || null,
        endTime: a.endTime || a.end_time || null,
        createdBy: actorId,
      }

      const result = await createAllocation(allocationData)
      created.push(result.allocation)
    }

    res.json({ success: true, createdCount: created.length, created })
  } catch (error) {
    next(error)
  }
})

// Publish timetable notifications using supplied session list (avoids querying allocations table)
app.post('/api/admin/publish-timetable-allocations', async (req, res, next) => {
  try {
    const { moduleCodes = [], sessions = [], actorId = 'system' } = req.body ?? {}

    if ((!moduleCodes || moduleCodes.length === 0) && (!sessions || sessions.length === 0)) {
      return res.status(400).json({ error: 'moduleCodes or sessions is required' })
    }

    const activePool = await getPool()

    // Resolve course ids for provided module codes (codes or ids)
    const codesUpper = (moduleCodes || []).map((c) => String(c || '').toUpperCase()).filter(Boolean)
    const params = codesUpper.length > 0 ? codesUpper : []
    let courses = []
    if (params.length > 0) {
      const placeholders = params.map(() => '?').join(',')
      const [rows] = await activePool.query(`SELECT id, code, name, faculty_id AS facultyId, year_of_study AS yearOfStudy, semester_type AS semesterType FROM courses WHERE UPPER(code) IN (${placeholders})`, params)
      courses = rows
    } else {
      // fallback to deduce courses from sessions' courseCode or courseId
      const ids = [...new Set(sessions.map((s) => s.courseId).filter(Boolean))]
      if (ids.length > 0) {
        const placeholders = ids.map(() => '?').join(',')
        const [rows] = await activePool.query(`SELECT id, code, name, faculty_id AS facultyId, year_of_study AS yearOfStudy, semester_type AS semesterType FROM courses WHERE id IN (${placeholders})`, ids)
        courses = rows
      }
    }

    if (!courses || courses.length === 0) {
      return res.json({ success: true, publishedCount: 0, details: [] })
    }

    const courseMap = new Map(courses.map((c) => [c.id, c]))

    // Find recipients via enrollments
    const courseIds = courses.map((c) => c.id)
    let enrolledStudentQuery = 'SELECT DISTINCT u.id, u.name, u.email FROM users u JOIN course_students cs ON u.id = cs.user_id WHERE u.role = ? AND cs.course_id IN ('
    enrolledStudentQuery += courseIds.map(() => '?').join(',') + ')'
    const [enrolledStudents] = await activePool.query(enrolledStudentQuery, ['Student', ...courseIds])

    // Find students via verified POR profiles
    const [profileRows] = await activePool.query(
      `SELECT sp.user_id AS userId, sp.faculty_id AS facultyId, sp.year_of_study AS yearOfStudy, sp.module_codes AS moduleCodes,
              u.name, u.email
       FROM student_profiles sp
       JOIN users u ON u.id = sp.user_id
       WHERE u.role = 'Student'`
    )

    const recipientsByUser = new Map()
    for (const s of enrolledStudents || []) {
      recipientsByUser.set(s.id, { id: s.id, name: s.name, email: s.email, courseIds: new Set([...(s.courseIds || []), ...courseIds]) })
    }

    for (const profile of profileRows || []) {
      let parsedCodes = []
      try {
        parsedCodes = Array.isArray(profile.moduleCodes) ? profile.moduleCodes : JSON.parse(profile.moduleCodes || '[]')
      } catch (error) {
        parsedCodes = profile.moduleCodes || []
      }
      const parsedSet = new Set(parsedCodes.map((entry) => String(entry || '').toUpperCase()))
      const matchedFromCodes = courses.filter((course) => parsedSet.has(String(course.code || '').toUpperCase())).map((c) => c.id)
      const matchedCourseIds = [...new Set([...matchedFromCodes])]
      if (matchedCourseIds.length === 0) continue
      if (!recipientsByUser.has(profile.userId)) {
        recipientsByUser.set(profile.userId, { id: profile.userId, name: profile.name, email: profile.email, courseIds: new Set() })
      }
      const recipient = recipientsByUser.get(profile.userId)
      for (const cid of matchedCourseIds) recipient.courseIds.add(cid)
    }

    const recipients = [...recipientsByUser.values()].filter((r) => r.courseIds.size > 0)
    if (recipients.length === 0) return res.json({ success: true, publishedCount: 0, details: [] })

    const sessionsByCourse = new Map()
    for (const s of sessions || []) {
      const list = sessionsByCourse.get(s.courseId) || []
      list.push(s)
      sessionsByCourse.set(s.courseId, list)
    }

    const created = []
    for (const recipient of recipients) {
      const enrolled = [...recipient.courseIds].map((cid) => courseMap.get(cid)).filter(Boolean)
      if (enrolled.length === 0) continue
      const { title, message } = buildTimetableNotificationBody(enrolled, sessionsByCourse, 'Timetable published for your registered modules')
      await insertNotificationRow(activePool, {
        fromUserId: actorId,
        toRole: 'Student',
        toUserId: recipient.id,
        title,
        message,
      })
      created.push({ userId: recipient.id, userName: recipient.name, modules: enrolled })
    }

    const lecturerCreated = await createLecturerTimetableNotifications(activePool, {
      actorId,
      courses,
      sessionsByCourse,
    })

    res.json({ success: true, publishedCount: created.length, lecturerPublishedCount: lecturerCreated.length, details: created, lecturerDetails: lecturerCreated })
  } catch (error) {
    next(error)
  }
})

app.post('/api/lecturer/notifications', async (req, res, next) => {
  try {
    const { lecturerId = '', recipientType = 'students', recipientUserId = '', courseId = '', title = '', message = '', actorId = '' } = req.body ?? {}
    const normalizedLecturerId = normalizeText(lecturerId)
    const normalizedRecipientType = normalizeText(recipientType).toLowerCase()
    const normalizedRecipientUserId = normalizeText(recipientUserId)
    const normalizedCourseId = normalizeText(courseId)
    const normalizedTitle = normalizeText(title)
    const normalizedMessage = normalizeText(message)
    const senderId = normalizeText(actorId) || normalizedLecturerId

    if (!normalizedLecturerId) {
      return res.status(400).json({ error: 'lecturerId is required' })
    }

    if (!normalizedTitle || !normalizedMessage) {
      return res.status(400).json({ error: 'title and message are required' })
    }

    if (!['students', 'lecturers', 'lecturer'].includes(normalizedRecipientType)) {
      return res.status(400).json({ error: 'recipientType must be students, lecturers, or lecturer' })
    }

    if (normalizedRecipientType === 'students' && !normalizedCourseId) {
      return res.status(400).json({ error: 'courseId is required for student notifications' })
    }

    if (normalizedRecipientType === 'lecturer' && !normalizedRecipientUserId) {
      return res.status(400).json({ error: 'recipientUserId is required for individual lecturer notifications' })
    }

    if (normalizedTitle.length > 200) {
      return res.status(400).json({ error: 'title is too long' })
    }

    if (normalizedMessage.length > 4000) {
      return res.status(400).json({ error: 'message is too long' })
    }

    const activePool = await getPool()
    const [lecturerRows] = await activePool.query(
      'SELECT id, name, role FROM users WHERE id = ? LIMIT 1',
      [normalizedLecturerId]
    )

    const lecturer = lecturerRows[0]
    if (!lecturer || lecturer.role !== 'Lecturer') {
      return res.status(403).json({ error: 'Only lecturers can send module notifications' })
    }

    if (normalizedRecipientType === 'lecturer') {
      const [recipientRows] = await activePool.query(
        'SELECT id, name, role FROM users WHERE id = ? LIMIT 1',
        [normalizedRecipientUserId]
      )

      const recipient = recipientRows[0]
      if (!recipient || recipient.role !== 'Lecturer') {
        return res.status(404).json({ error: 'Lecturer recipient not found' })
      }

      if (recipient.id === normalizedLecturerId) {
        return res.status(400).json({ error: 'You cannot message yourself' })
      }

      await insertNotificationRow(activePool, {
        fromUserId: senderId,
        toRole: 'Lecturer',
        toUserId: recipient.id,
        title: normalizedTitle,
        message: normalizedMessage,
      })

      return res.json({
        success: true,
        recipientCount: 1,
        recipients: [{ userId: recipient.id, userName: recipient.name }],
        recipientType: 'lecturer',
      })
    }

    if (normalizedRecipientType === 'lecturers') {
      const [lecturerRecipients] = await activePool.query(
        `SELECT id, name, email
         FROM users
         WHERE role = 'Lecturer' AND id <> ?
         ORDER BY name`,
        [normalizedLecturerId]
      )

      if (!lecturerRecipients || lecturerRecipients.length === 0) {
        return res.status(404).json({ error: 'No other lecturers are available to notify' })
      }

      const recipients = []
      for (const recipient of lecturerRecipients) {
        await insertNotificationRow(activePool, {
          fromUserId: senderId,
          toRole: 'Lecturer',
          toUserId: recipient.id,
          title: normalizedTitle,
          message: normalizedMessage,
        })
        recipients.push({ userId: recipient.id, userName: recipient.name })
      }

      return res.json({ success: true, recipientCount: recipients.length, recipients, recipientType: 'lecturers' })
    }

    const [courseRows] = await activePool.query(
      'SELECT id, code, name, lecturer_id AS lecturerId FROM courses WHERE id = ? LIMIT 1',
      [normalizedCourseId]
    )

    const course = courseRows[0]
    if (!course) {
      return res.status(404).json({ error: 'Module not found' })
    }

    if (normalizeText(course.lecturerId) !== normalizedLecturerId) {
      return res.status(403).json({ error: 'You are not assigned to this module' })
    }

    const [studentRows] = await activePool.query(
      `SELECT DISTINCT u.id, u.name, u.email
       FROM users u
       JOIN course_students cs ON u.id = cs.user_id
       WHERE u.role = 'Student' AND cs.course_id = ?`,
      [normalizedCourseId]
    )

    if (!studentRows || studentRows.length === 0) {
      return res.status(404).json({ error: 'No students are registered for this module' })
    }

    const recipients = []
    const composedMessage = `${normalizedMessage}\n\n[Module: ${course.code} - ${course.name}]`

    for (const student of studentRows) {
      await insertNotificationRow(activePool, {
        fromUserId: senderId,
        toRole: 'Student',
        toUserId: student.id,
        title: normalizedTitle,
        message: composedMessage,
      })
      recipients.push({ userId: student.id, userName: student.name, moduleId: course.id, moduleCode: course.code })
    }

    res.json({ success: true, recipientCount: recipients.length, recipients, recipientType: 'students' })
  } catch (error) {
    next(error)
  }
})

app.get('/api/lecturers/:lecturerId/timetable', async (req, res, next) => {
  try {
    const lecturerId = normalizeText(req.params.lecturerId)
    if (!lecturerId) {
      return res.status(400).json({ error: 'lecturerId is required' })
    }

    const activePool = await getPool()
    const [lecturerRows] = await activePool.query(
      'SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1',
      [lecturerId]
    )

    const lecturer = lecturerRows[0]
    if (!lecturer || lecturer.role !== 'Lecturer') {
      return res.status(404).json({ error: 'Lecturer not found' })
    }

    const [courses] = await activePool.query(
      'SELECT id, code, name, lecturer_id AS lecturerId, faculty_id AS facultyId, year_of_study AS yearOfStudy, semester_type AS semesterType FROM courses WHERE lecturer_id = ? ORDER BY code',
      [lecturerId]
    )

    if (!courses || courses.length === 0) {
      return res.json({ success: true, lecturer, courses: [], allocations: [] })
    }

    const courseIds = courses.map((course) => course.id)
    const placeholders = courseIds.map(() => '?').join(',')
    const [allocations] = await activePool.query(
      `SELECT a.id, a.course_id AS courseId, a.venue_id AS venueId, a.lecturer_id AS lecturerId,
              DATE_FORMAT(a.allocation_date, '%Y-%m-%d') AS date,
              TIME_FORMAT(a.start_time, '%H:%i') AS startTime,
              TIME_FORMAT(a.end_time, '%H:%i') AS endTime,
              v.name AS venueName
       FROM allocations a
       LEFT JOIN venues v ON v.id = a.venue_id
       WHERE a.course_id IN (${placeholders})
       ORDER BY a.allocation_date, a.start_time`,
      courseIds
    )

    res.json({ success: true, lecturer, courses, allocations })
  } catch (error) {
    next(error)
  }
})

app.post('/api/login', async (req, res, next) => {
  const { email, password, role } = req.body ?? {}
  try {
    const user = await findUserForLogin({ email, password, role })
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' })
    }
    res.json({ user })
  } catch (error) {
    if (error.message && error.message.includes('Email not verified')) {
      return res.status(403).json({ error: error.message })
    }
    next(error)
  }
})

app.get('/api/admin/users', async (_req, res, next) => {
  try {
    const users = await listUsers()
    res.json({ success: true, users })
  } catch (error) {
    next(error)
  }
})

app.post('/api/admin/users', async (req, res, next) => {
  try {
    const { name, email, role, password, courses } = req.body ?? {}

    if (!name || !email || !role || !password) {
      return res.status(400).json({ error: 'Missing required fields: name, email, role, password' })
    }

    if (!['Admin', 'Scheduler', 'Lecturer'].includes(role)) {
      return res.status(400).json({ error: 'Admin can only create staff users (Admin, Scheduler, Lecturer).' })
    }

    if (!email.toLowerCase().endsWith('@tut.ac.za')) {
      return res.status(400).json({ error: 'Staff accounts must use @tut.ac.za domain' })
    }

    const result = await createUser({ name, email: email.toLowerCase(), role, password, courses })
    if (!result.success) {
      return res.status(400).json({ error: result.error })
    }

    res.status(201).json({ success: true, user: result.user })
  } catch (error) {
    next(error)
  }
})

app.put('/api/admin/users/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    const { name, email, role, password, isVerified, courses } = req.body ?? {}

    if (!id) {
      return res.status(400).json({ error: 'User id is required' })
    }

    if (role && !['Admin', 'Scheduler', 'Lecturer', 'Student'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role value' })
    }

    const nextRole = role || null
    const nextEmail = typeof email === 'string' ? email.toLowerCase() : null

    if (nextRole && nextEmail) {
      const validDomain = nextRole === 'Student' ? '@tut4life.ac.za' : '@tut.ac.za'
      if (!nextEmail.endsWith(validDomain)) {
        return res.status(400).json({ error: `Email domain must match role. Expected ${validDomain}` })
      }
    }

    const result = await updateUserById(id, { name, email: nextEmail, role, password, isVerified, courses })
    if (!result.success) {
      return res.status(400).json({ error: result.error })
    }

    res.json({ success: true })
  } catch (error) {
    next(error)
  }
})

app.delete('/api/admin/users/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (!id) {
      return res.status(400).json({ error: 'User id is required' })
    }

    const result = await deleteUserById(id)
    if (!result.success) {
      return res.status(400).json({ error: result.error })
    }

    res.json({ success: true })
  } catch (error) {
    next(error)
  }
})

app.post('/api/verify-email', async (req, res, next) => {
  try {
    const { token } = req.body ?? {}
    if (!token) {
      return res.status(400).json({ error: 'Verification token is required' })
    }

    const result = await verifyEmailToken(token)
    if (!result.ok) {
      return res.status(400).json({ error: result.error })
    }

    res.json({ ok: true, message: result.message, email: result.email })
  } catch (error) {
    next(error)
  }
})

app.get('/api/verify-email', async (req, res, next) => {
  try {
    const token = String(req.query?.token || '').trim()

    if (!token) {
      return res.status(400).send(`
        <html>
          <body style="font-family: Arial, sans-serif; padding: 2rem; max-width: 720px; margin: 0 auto;">
            <h1>Verification link is missing a token</h1>
            <p>Please use the verification code from your email inside the app.</p>
          </body>
        </html>
      `)
    }

    const result = await verifyEmailToken(token)
    const loginUrl = process.env.FRONTEND_URL || 'http://localhost:5173'

    if (!result.ok) {
      return res.status(400).send(`
        <html>
          <body style="font-family: Arial, sans-serif; padding: 2rem; max-width: 720px; margin: 0 auto;">
            <h1>Verification failed</h1>
            <p>${result.error}</p>
            <p>You can return to the app and paste the verification code again.</p>
          </body>
        </html>
      `)
    }

    return res.status(200).send(`
      <html>
        <body style="font-family: Arial, sans-serif; padding: 2rem; max-width: 720px; margin: 0 auto;">
          <h1>Email verified</h1>
          <p>${result.message}</p>
          <p><a href="${loginUrl}" style="color: #2563eb;">Continue to the login page</a></p>
        </body>
      </html>
    `)
  } catch (error) {
    next(error)
  }
})

app.post('/api/signup', async (req, res, next) => {
  try {
    const { name, email, password } = req.body ?? {}
    const normalizedEmail = email?.trim().toLowerCase()

    if (!name || !normalizedEmail || !password) {
      return res.status(400).json({ error: 'Missing required fields: name, email, password' })
    }

    // Only students can sign up
    if (!normalizedEmail.endsWith('@tut4life.ac.za')) {
      return res.status(400).json({ error: 'Only @tut4life.ac.za emails are allowed for student signup' })
    }

    const result = await createUser({ name, email: normalizedEmail, role: 'Student', password })

    if (!result.success) {
      return res.status(400).json({ error: result.error })
    }

    // Send welcome email
    const emailContent = emailTemplates.signupWelcome({
      name,
      email: normalizedEmail,
      password,
      role: 'Student',
      verifyUrl: `${backendUrl}/api/verify-email?token=${result.verificationToken}`,
      verificationToken: result.verificationToken,
    })

    const sent = await sendEmail({
      to: normalizedEmail,
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
    })

    if (!sent) {
      return res.status(502).json({ error: 'Failed to send verification email. Please check the address and try again.' })
    }

    res.status(201).json({ success: true, user: result.user, message: 'Account created! Check your email for verification link.' })
  } catch (error) {
    next(error)
  }
})

app.post('/api/admin/create-staff', async (req, res, next) => {
  try {
    const { name, email, role, password } = req.body ?? {}
    const normalizedEmail = email?.trim().toLowerCase()

    if (!name || !normalizedEmail || !role || !password) {
      return res.status(400).json({ error: 'Missing required fields: name, email, role, password' })
    }

    // Only Admin, Scheduler, or Lecturer can be created via this endpoint
    if (!['Admin', 'Scheduler', 'Lecturer'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role. Must be Admin, Scheduler, or Lecturer' })
    }

    // Staff email must use @tut.ac.za domain
    if (!normalizedEmail.endsWith('@tut.ac.za')) {
      return res.status(400).json({ error: 'Staff accounts must use @tut.ac.za domain' })
    }

    const result = await createUser({ name, email: normalizedEmail, role, password })

    if (!result.success) {
      return res.status(400).json({ error: result.error })
    }

    // Send welcome email
    const emailContent = emailTemplates.signupWelcome({
      name,
      email: normalizedEmail,
      password,
      role,
      loginUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
    })

    const sent = await sendEmail({
      to: normalizedEmail,
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
    })

    if (!sent) {
      return res.status(502).json({ error: 'Failed to send welcome email. Please check the address and try again.' })
    }

    res.status(201).json({ success: true, user: result.user, message: `${role} account created successfully. Welcome email sent.` })
  } catch (error) {
    next(error)
  }
})

app.post('/api/student/verify-por', upload.single('proof'), async (req, res, next) => {
  try {
    const currentStudent = req.body?.currentStudent ? JSON.parse(req.body.currentStudent) : null
    const currentStudentNumber = String(currentStudent?.studentNumber || currentStudent?.email?.split('@')?.[0] || '').trim()

    if (!req.file) return res.status(400).json({ error: 'Proof of Registration file is required' })
    if (!currentStudentNumber) return res.status(400).json({ error: 'currentStudent with email or studentNumber is required' })

    const extracted = await extractRegistrationData(req.file.buffer)
    const extractedStudentNumber = extracted.studentNumber

    if (!extractedStudentNumber) return res.status(400).json({ error: 'Student number could not be extracted from the uploaded proof.', extracted })
    if (String(extractedStudentNumber).trim() !== currentStudentNumber) return res.status(400).json({ error: 'Student Number on document does not match account details.', extracted })

    // persist uploaded file to disk so it can be referenced later and avoid re-upload
    const uploadsDir = path.resolve(process.cwd(), 'backend', 'uploads')
    try { fs.mkdirSync(uploadsDir, { recursive: true }) } catch (e) {}
    const timestamp = Date.now()
    const safeName = (req.file?.originalname || 'proof').replace(/[^a-zA-Z0-9._-]/g, '_')
    const savedFileName = `${extractedStudentNumber || currentStudentNumber}-${timestamp}-${safeName}`
    const savedPath = path.join(uploadsDir, savedFileName)
    try { fs.writeFileSync(savedPath, req.file.buffer) } catch (e) { /* ignore write errors */ }

    const activePool = await getPool()
    const studentUserId = String(currentStudent?.id || '').trim()
    if (!studentUserId) return res.status(400).json({ error: 'Student account id is required to link proof of registration modules.', extracted })

    const moduleCodes = Array.isArray(extracted.moduleCodes) ? extracted.moduleCodes : []
    const normalizedTokens = [...new Set(moduleCodes.map((code) => String(code).trim().toUpperCase()).filter(Boolean))]
    const matchedCourses = []

    if (normalizedTokens.length > 0) {
      const [courseRows] = await activePool.query(
        `SELECT id, code, faculty_id AS facultyId, year_of_study AS yearOfStudy
         FROM courses
         WHERE UPPER(code) IN (${normalizedTokens.map(() => '?').join(',')})
            OR UPPER(id) IN (${normalizedTokens.map(() => '?').join(',')})`,
        [...normalizedTokens, ...normalizedTokens]
      )

      const courseByCode = new Map(courseRows.map((course) => [String(course.code || '').trim().toUpperCase(), course]))
      const courseById = new Map(courseRows.map((course) => [String(course.id || '').trim().toUpperCase(), course]))

      for (const token of normalizedTokens) {
        const course = courseByCode.get(token) || courseById.get(token)
        if (!course) continue
        matchedCourses.push(course)
        await activePool.execute('INSERT IGNORE INTO course_students (course_id, user_id) VALUES (?, ?)', [course.id, studentUserId])
      }
    }

    const uniqueMatchedCourses = [...new Map(matchedCourses.map((course) => [course.id, course])).values()]
    const facultyId = uniqueMatchedCourses[0]?.facultyId || null
    const yearOfStudy = uniqueMatchedCourses[0]?.yearOfStudy || null
    const canonicalModuleCodes = uniqueMatchedCourses.length > 0 ? uniqueMatchedCourses.map((course) => course.code) : normalizedTokens

    if (uniqueMatchedCourses.length > 0) {
      await activePool.execute('DELETE FROM course_students WHERE user_id = ?', [studentUserId])
      for (const course of uniqueMatchedCourses) {
        await activePool.execute('INSERT INTO course_students (course_id, user_id) VALUES (?, ?)', [course.id, studentUserId])
      }
    }

    try {
      const nowISO = new Date().toISOString()
      const nowSql = nowISO.slice(0, 19).replace('T', ' ')
      await activePool.execute(
        `INSERT INTO student_profiles (user_id, faculty_id, year_of_study, module_codes, proof_file, raw_text, verified, verified_at, proof_uploaded_at, qualification, campus, registration_period) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE 
           faculty_id = VALUES(faculty_id), 
           year_of_study = VALUES(year_of_study), 
           module_codes = VALUES(module_codes), 
           proof_file = COALESCE(proof_file, VALUES(proof_file)), 
           raw_text = COALESCE(raw_text, VALUES(raw_text)), 
           verified = VALUES(verified), 
           verified_at = VALUES(verified_at),
           proof_uploaded_at = COALESCE(proof_uploaded_at, VALUES(proof_uploaded_at)),
           qualification = COALESCE(qualification, VALUES(qualification)),
           campus = COALESCE(campus, VALUES(campus)),
           registration_period = COALESCE(registration_period, VALUES(registration_period))`,
          [studentUserId, facultyId, yearOfStudy, JSON.stringify(canonicalModuleCodes), savedFileName, extracted.rawText || null, 1, nowSql, nowSql, extracted.qualification || null, extracted.campus || null, extracted.registrationPeriod || null]
      )

      // Also update the users table to mark email as verified
      await activePool.execute('UPDATE users SET is_verified = 1 WHERE id = ?', [studentUserId])
    } catch (e) {
      console.error('Failed to persist student profile after PoR verification:', e)
      return res.status(500).json({
        error: 'Proof verified but profile details could not be saved. Please try upload again.',
      })
    }

    return res.json({
      success: true,
      verified: true,
      status: 'VERIFIED',
      fileName: savedFileName,
      extracted,
      linkedModules: canonicalModuleCodes,
      profile: {
        facultyId,
        yearOfStudy,
        moduleCodes: canonicalModuleCodes,
        proofFile: savedFileName,
        proofUploadedAt: new Date().toISOString(),
        qualification: extracted.qualification || null,
        campus: extracted.campus || null,
        registrationPeriod: extracted.registrationPeriod || null,
      },
      student: {
        ...currentStudent,
        studentNumber: currentStudentNumber,
        status: 'VERIFIED',
        proofFileName: savedFileName,
      },
    })
  } catch (error) {
    next(error)
  }
})

app.post('/api/forgot-password', async (req, res, next) => {
  try {
    const { email } = req.body ?? {}
    const normalizedEmail = email?.trim().toLowerCase()

    if (!normalizedEmail) {
      return res.status(400).json({ error: 'Email is required' })
    }

    const result = await generatePasswordResetToken(normalizedEmail)

    if (!result.success) {
      return res.status(400).json({ error: result.error })
    }

    // Send password reset email
    const emailContent = emailTemplates.passwordReset({
      name: result.user.name,
      resetLink: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${result.resetToken}`,
    })

    const sent = await sendEmail({
      to: normalizedEmail,
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
    })

    if (!sent) {
      return res.status(502).json({ error: 'Failed to send password reset email. Please try again.' })
    }

    res.json({ success: true, message: 'Password reset email sent' })
  } catch (error) {
    next(error)
  }
})

app.post('/api/reset-password', async (req, res, next) => {
  try {
    const { token, newPassword } = req.body ?? {}

    if (!token || !newPassword) {
      return res.status(400).json({ error: 'Token and new password are required' })
    }

    const result = await resetUserPassword(token, newPassword)

    if (!result.success) {
      return res.status(400).json({ error: result.error })
    }

    res.json({ success: true, message: 'Password reset successfully' })
  } catch (error) {
    next(error)
  }
})

app.post('/api/admin/publish-timetable', async (req, res, next) => {
  try {
    const { moduleCodes = [], yearSuffixes = [], semesterType = '', actorId = 'system' } = req.body ?? {}

    if ((!moduleCodes || moduleCodes.length === 0) && (!yearSuffixes || yearSuffixes.length === 0)) {
      return res.status(400).json({ error: 'moduleCodes or yearSuffixes is required' })
    }

    const activePool = await getPool()

    const YEAR_TO_SUFFIX = {
      F: 'F05D',
      '1': '115D',
      '2': '216D',
      '3': '316D',
    }
    
    // Build WHERE clause to find courses matching module codes or year suffixes
    const codes = (moduleCodes || []).map((c) => String(c).toUpperCase())
    const suffixes = (yearSuffixes || []).map((s) => String(s).toUpperCase()).filter(Boolean)

    const uniqueSuffixes = [...new Set(suffixes)]
    const uniqueCodes = [...new Set(codes)]

    // Query courses matching codes or suffixes
    let courseQuery = 'SELECT id, code, name, faculty_id AS facultyId, year_of_study AS yearOfStudy, semester_type AS semesterType FROM courses WHERE 1=1'
    const queryParams = []

    if (uniqueCodes.length > 0 || uniqueSuffixes.length > 0) {
      const conditions = []
      
      if (uniqueCodes.length > 0) {
        conditions.push(`code IN (${uniqueCodes.map(() => '?').join(',')})`)
        queryParams.push(...uniqueCodes)
      }

      if (uniqueSuffixes.length > 0) {
        conditions.push(`(${uniqueSuffixes.map(() => 'code LIKE ?').join(' OR ')})`)
        queryParams.push(...uniqueSuffixes.map((s) => `%${s}%`))
      }

      if (conditions.length > 0) {
        courseQuery += ' AND (' + conditions.join(' OR ') + ')'
      }
      
      // Add semesterType filter if provided (AND with code/suffix matching)
      if (semesterType) {
        courseQuery += ' AND semester_type = ?'
        queryParams.push(String(semesterType).toUpperCase())
      }
    }

    const [courses] = await activePool.query(courseQuery, queryParams)
    const [allCourseRows] = await activePool.query(
      'SELECT id, code, faculty_id AS facultyId, year_of_study AS yearOfStudy, semester_type AS semesterType FROM courses'
    )

    if (!courses || courses.length === 0) {
      return res.json({ success: true, publishedCount: 0, details: [] })
    }

    const courseIds = courses.map((c) => c.id)
    const courseMap = new Map(courses.map((c) => [c.id, c]))

    // Find students via direct enrollments in course_students
    let enrolledStudentQuery = 'SELECT DISTINCT u.id, u.name, u.email FROM users u JOIN course_students cs ON u.id = cs.user_id WHERE u.role = ? AND cs.course_id IN ('
    enrolledStudentQuery += courseIds.map(() => '?').join(',') + ')'
    const [enrolledStudents] = await activePool.query(enrolledStudentQuery, ['Student', ...courseIds])

    // Find students via verified POR profiles (faculty/year and module codes)
    const [profileRows] = await activePool.query(
      `SELECT sp.user_id AS userId, sp.faculty_id AS facultyId, sp.year_of_study AS yearOfStudy, sp.module_codes AS moduleCodes,
              u.name, u.email
       FROM student_profiles sp
       JOIN users u ON u.id = sp.user_id
       WHERE u.role = 'Student' AND sp.verified = 1`
    )

    const recipientsByUser = new Map()
    const normalize = (v) => String(v || '').trim().toUpperCase()
    const allCoursesById = new Map(allCourseRows.map((course) => [normalize(course.id), course]))
    const allCoursesByCode = new Map(allCourseRows.map((course) => [normalize(course.code), course]))

    // Seed recipients with existing course enrollment links
    for (const student of enrolledStudents || []) {
      if (!recipientsByUser.has(student.id)) {
        recipientsByUser.set(student.id, {
          id: student.id,
          name: student.name,
          email: student.email,
          courseIds: new Set(),
        })
      }
    }

    const [enrollmentRows] = await activePool.query(
      `SELECT user_id AS userId, course_id AS courseId
       FROM course_students
       WHERE course_id IN (${courseIds.map(() => '?').join(',')})`,
      courseIds
    )

    for (const row of enrollmentRows || []) {
      const current = recipientsByUser.get(row.userId)
      if (current) {
        current.courseIds.add(row.courseId)
      }
    }

    // Expand recipients using POR profile module codes and/or faculty/year
    for (const profile of profileRows || []) {
      let parsedCodes = []
      try {
        parsedCodes = Array.isArray(profile.moduleCodes) ? profile.moduleCodes : JSON.parse(profile.moduleCodes || '[]')
      } catch (error) {
        parsedCodes = []
      }

      const parsedSet = new Set(parsedCodes.map((entry) => normalize(entry)))
      const resolvedProfileCourses = []
      for (const token of parsedSet) {
        const resolvedCourse = allCoursesByCode.get(token) || allCoursesById.get(token)
        if (resolvedCourse && !resolvedProfileCourses.some((course) => course.id === resolvedCourse.id)) {
          resolvedProfileCourses.push(resolvedCourse)
        }
      }

      const profileFacultyId = profile.facultyId || resolvedProfileCourses[0]?.facultyId || null
      const profileYearOfStudy = profile.yearOfStudy || resolvedProfileCourses[0]?.yearOfStudy || null

      const matchedFromCodes = courses
        .filter((course) => parsedSet.has(normalize(course.code)) || parsedSet.has(normalize(course.id)))
        .map((course) => course.id)

      let matchedFromFacultyYear = []
      if (matchedFromCodes.length === 0 && profileFacultyId && profileYearOfStudy) {
        const expectedSuffix = YEAR_TO_SUFFIX[String(profileYearOfStudy || '').toUpperCase()] || null
        if (!expectedSuffix) {
          continue
        }

        const allowedSuffixes = uniqueSuffixes.length > 0 ? uniqueSuffixes : [expectedSuffix]
        matchedFromFacultyYear = courses
          .filter(
            (course) =>
              normalize(course.facultyId) === normalize(profileFacultyId) &&
              allowedSuffixes.some((suffix) => String(course.code || '').toUpperCase().includes(suffix))
          )
          .map((course) => course.id)
      }

      const matchedCourseIds = [...new Set([...matchedFromCodes, ...matchedFromFacultyYear])]
      if (matchedCourseIds.length === 0) continue

      if (!recipientsByUser.has(profile.userId)) {
        recipientsByUser.set(profile.userId, {
          id: profile.userId,
          name: profile.name,
          email: profile.email,
          courseIds: new Set(),
        })
      }

      const recipient = recipientsByUser.get(profile.userId)
      for (const courseId of matchedCourseIds) {
        recipient.courseIds.add(courseId)
        // Keep enrollment table in sync for future timetable/notification visibility.
        await activePool.execute(
          'INSERT IGNORE INTO course_students (course_id, user_id) VALUES (?, ?)',
          [courseId, profile.userId]
        )
      }
    }

    const recipients = [...recipientsByUser.values()].filter((entry) => entry.courseIds.size > 0)
    if (recipients.length === 0) {
      return res.json({ success: true, publishedCount: 0, details: [] })
    }

    // Query allocations without referencing group_id to support older DB schemas
    const selectCols = [
      'a.course_id AS courseId',
      "DATE_FORMAT(a.allocation_date, '%Y-%m-%d') AS date",
      "TIME_FORMAT(a.start_time, '%H:%i') AS startTime",
      "TIME_FORMAT(a.end_time, '%H:%i') AS endTime",
      'v.name AS venueName',
    ]
    const [rows] = await activePool.query(
      `SELECT ${selectCols.join(',\n              ')}\n       FROM allocations a\n       LEFT JOIN venues v ON v.id = a.venue_id\n       WHERE a.course_id IN (${courseIds.map(() => '?').join(',')})\n       ORDER BY a.allocation_date, a.start_time`,
      courseIds
    )
    const timetableRows = (rows || []).map((r) => ({ ...r, groupId: null }))

    const sessionsByCourse = new Map()
    for (const row of timetableRows || []) {
      const list = sessionsByCourse.get(row.courseId) || []
      list.push(row)
      sessionsByCourse.set(row.courseId, list)
    }

    // Validate: ensure no group attends the same module multiple times in one day unless contiguous
    const conflicts = []
    const toMin = (t) => {
      const [h, m] = String(t || '00:00').split(':').map(Number)
      return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
    }
    const groupModuleDay = new Map()
    for (const a of timetableRows || []) {
      const gid = a.groupId || 'UNASSIGNED'
      const key = `${a.courseId}::${gid}::${a.date}`
      if (!groupModuleDay.has(key)) groupModuleDay.set(key, [])
      groupModuleDay.get(key).push(a)
    }
    for (const [key, list] of groupModuleDay) {
      if (list.length <= 1) continue
      // sort by start time and check contiguity
      const sorted = list.slice().sort((x, y) => toMin(x.startTime) - toMin(y.startTime))
      let contiguous = true
      for (let i = 1; i < sorted.length; i++) {
        if (toMin(sorted[i - 1].endTime) !== toMin(sorted[i].startTime)) { contiguous = false; break }
      }
      if (!contiguous) {
        conflicts.push({ key, items: sorted.map((s) => ({ date: s.date, startTime: s.startTime, endTime: s.endTime, groupId: s.groupId })) })
      }
    }
    if (conflicts.length > 0) {
      return res.status(400).json({ success: false, error: 'Invalid allocations: same module repeated for a group on the same day (non-contiguous)', conflicts })
    }

    // Create a per-student notification containing timetable session details.
    const created = []
    for (const recipient of recipients) {
      const enrolledCourses = [...recipient.courseIds]
        .map((courseId) => courseMap.get(courseId))
        .filter(Boolean)

      if (enrolledCourses.length === 0) continue

      const modulesText = enrolledCourses.map((c) => `${c.code} - ${c.name}`).join('; ')
      const sessionLines = []
      for (const course of enrolledCourses) {
        const sessions = sessionsByCourse.get(course.id) || []
        if (sessions.length === 0) {
          sessionLines.push(`- ${course.code}: No scheduled sessions yet.`)
          continue
        }
        for (const session of sessions) {
          sessionLines.push(
            `- ${course.code}: ${session.date} ${session.startTime}-${session.endTime} @ ${session.venueName || 'TBA'}`
          )
        }
      }

      const maxLines = 25
      const clippedLines = sessionLines.slice(0, maxLines)
      const extraCount = Math.max(0, sessionLines.length - maxLines)

      const title = 'Timetable published for your registered modules'
      const message = [
        `The timetable for your module(s) has been published: ${modulesText}`,
        '',
        'Scheduled sessions:',
        ...clippedLines,
        extraCount > 0 ? `...and ${extraCount} more session(s).` : '',
      ]
        .filter(Boolean)
        .join('\n')

      const id = randomUUID().replace(/-/g, '').slice(0, 32)
      const createdAt = new Date().toISOString().slice(0, 19).replace('T', ' ')

      await activePool.execute(
        'INSERT INTO notifications (id, from_user_id, to_role, to_user_id, title, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, actorId, 'Student', recipient.id, title, message, createdAt]
      )

      created.push({ userId: recipient.id, userName: recipient.name, modules: enrolledCourses })
    }

    res.json({ success: true, publishedCount: created.length, details: created })
  } catch (error) {
    next(error)
  }
})

app.delete('/api/admin/timetable', async (req, res, next) => {
  try {
    const { facultyId = '', yearOfStudy = '', semesterType = '' } = req.body ?? {}
    const normalizedFacultyId = String(facultyId || '').trim()
    const normalizedYearOfStudy = String(yearOfStudy || '').trim().toUpperCase()
    const normalizedSemesterType = String(semesterType || '').trim().toUpperCase()

    if (!normalizedFacultyId) {
      return res.status(400).json({ error: 'facultyId is required' })
    }

    const activePool = await getPool()

    const whereParts = ['faculty_id = ?']
    const params = [normalizedFacultyId]

    if (normalizedYearOfStudy) {
      whereParts.push('year_of_study = ?')
      params.push(normalizedYearOfStudy)
    }

    if (normalizedSemesterType) {
      whereParts.push('semester_type = ?')
      params.push(normalizedSemesterType)
    }

    const [matchingCourses] = await activePool.query(
      `SELECT id FROM courses WHERE ${whereParts.join(' AND ')}`,
      params
    )

    const courseIds = (matchingCourses || []).map((course) => course.id)
    if (courseIds.length === 0) {
      return res.json({ success: true, deletedCount: 0, courseCount: 0 })
    }

    const deletePlaceholders = courseIds.map(() => '?').join(',')
    const [result] = await activePool.query(
      `DELETE FROM allocations WHERE course_id IN (${deletePlaceholders})`,
      courseIds
    )

    res.json({
      success: true,
      deletedCount: result?.affectedRows ?? 0,
      courseCount: courseIds.length,
    })
  } catch (error) {
    next(error)
  }
})

// ── ROOM REQUESTS API ──
// Note: Room requests are stored in-memory via getDatabaseSnapshot and setDb
// These endpoints provide the interface for the frontend to interact with room requests
app.get('/api/room-requests', async (_req, res, next) => {
  try {
    const db = await getDatabaseSnapshot()
    res.json({ roomRequests: db.roomRequests || [] })
  } catch (error) {
    next(error)
  }
})

app.post('/api/room-requests', async (req, res, next) => {
  try {
    const { requester, module, roomType, date, time, students, reason, routedTo, receiverLecturer, assignedRooms, assignedRoom, schedulerMsg, receiverMsg, suggestedTime } = req.body ?? {}
    
    if (!requester || !module || !roomType || !date || !time || !students || !reason) {
      return res.status(400).json({ error: 'Missing required room request fields' })
    }

    // This is handled by frontend state management
    // Backend just validates and echoes back
    const newRequest = {
      id: `rr${Date.now()}`,
      requester,
      module,
      roomType,
      date,
      time,
      students: parseInt(students),
      reason,
      routedTo,
      receiverLecturer,
      status: 'Pending',
      assignedRoom: assignedRoom || '',
      assignedRooms: Array.isArray(assignedRooms) ? assignedRooms : [],
      schedulerMsg: schedulerMsg || '',
      receiverMsg: receiverMsg || '',
      suggestedTime: suggestedTime || '',
      forwardedToScheduler: false,
      sentDate: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    }

    res.status(201).json({ success: true, request: newRequest })
  } catch (error) {
    next(error)
  }
})

app.put('/api/room-requests/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    const { status, assignedRoom, assignedRooms, schedulerMsg, receiverMsg, suggestedTime, forwardedToScheduler } = req.body ?? {}

    if (!id) {
      return res.status(400).json({ error: 'Room request ID is required' })
    }

    // Update is handled by frontend state management
    const update = {}
    if (status) update.status = status
    if (assignedRoom !== undefined) update.assignedRoom = assignedRoom
    if (assignedRooms !== undefined) update.assignedRooms = Array.isArray(assignedRooms) ? assignedRooms : []
    if (schedulerMsg !== undefined) update.schedulerMsg = schedulerMsg
    if (receiverMsg !== undefined) update.receiverMsg = receiverMsg
    if (suggestedTime !== undefined) update.suggestedTime = suggestedTime
    if (forwardedToScheduler !== undefined) update.forwardedToScheduler = forwardedToScheduler

    res.json({ success: true, id, update })
  } catch (error) {
    next(error)
  }
})

app.delete('/api/room-requests/:id', async (req, res, next) => {
  try {
    const { id } = req.params

    if (!id) {
      return res.status(400).json({ error: 'Room request ID is required' })
    }

    res.json({ success: true, deleted: id })
  } catch (error) {
    next(error)
  }
})

app.use((error, _req, res, _next) => {
  console.error(error)
  res.status(500).json({ error: 'Request failed', detail: error.message })
})

try {
  await initDatabase()
} catch (error) {
  databaseBootstrapError = error
  console.warn('Database bootstrap failed; serving the app with the bundled demo snapshot instead.')
  console.warn(error.message)
}
initEmailService()

app.listen(port, host, () => {
  console.log(`LabSync backend listening on http://${host}:${port}`)
})
