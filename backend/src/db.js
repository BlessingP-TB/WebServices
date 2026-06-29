import dotenv from 'dotenv'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'
import { initialDb } from './data.js'

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) })

const connectionOptions = {
  host: process.env.MYSQL_HOST || 'localhost',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
}

const isAccessDeniedError = (error) => error?.code === 'ER_ACCESS_DENIED_ERROR' || error?.errno === 1045

const createPool = (options = {}) => mysql.createPool({
  ...connectionOptions,
  ...options,
  waitForConnections: true,
  connectionLimit: options.connectionLimit || 10,
  namedPlaceholders: true,
  dateStrings: options.dateStrings ?? true,
  multipleStatements: options.multipleStatements ?? false,
})

async function createValidatedPool(options = {}) {
  const { allowPasswordFallback = false, ...poolOptions } = options
  const hostCandidates = [connectionOptions.host]
  if (connectionOptions.host === 'localhost') {
    hostCandidates.push('127.0.0.1')
  } else if (connectionOptions.host === '127.0.0.1') {
    hostCandidates.push('localhost')
  }

  const passwordCandidates = [connectionOptions.password]

  if (allowPasswordFallback && connectionOptions.password) {
    passwordCandidates.push('')
  }

  let lastError = null

  for (const host of hostCandidates) {
    for (const password of passwordCandidates) {
      const pool = createPool({
        ...poolOptions,
        host,
        password,
      })

      try {
        const connection = await pool.getConnection()
        connection.release()

        if (host !== connectionOptions.host || password !== connectionOptions.password) {
          console.warn(`MySQL connected using fallback settings (${host}, ${password ? 'password' : 'no password'}). Update backend/.env to match your local MySQL account if you want to remove the fallback.`)
        }

        return pool
      } catch (error) {
        lastError = error
        await pool.end().catch(() => {})

        if (!isAccessDeniedError(error)) {
          throw error
        }
      }
    }
  }

  throw lastError
}

let pool = null

const toSqlDate = (iso) => iso?.slice(0, 10) ?? null
const toSqlTime = (time) => time ?? null

const safeJsonParse = (value, fallback) => {
  if (value === null || value === undefined || value === '') {
    return fallback
  }

  if (typeof value === 'object') {
    return value
  }

  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

const normalizeCourseTypes = (types, requiresLabFallback = false) => {
  if (!types || typeof types !== 'object') {
    return {
      practical: Boolean(requiresLabFallback),
      theory: !Boolean(requiresLabFallback),
    }
  }

  return {
    practical: Boolean(types.practical),
    theory: Boolean(types.theory),
  }
}

const normalizeCourseGroups = (groups) => {
  if (!Array.isArray(groups)) {
    return []
  }

  return groups.map((group, index) => ({
    groupName: String(group?.groupName || `Group ${index + 1}`).trim() || `Group ${index + 1}`,
    students: Number.parseInt(group?.students, 10) || 0,
    lecturerId: group?.lecturerId ? String(group.lecturerId).trim() : null,
  }))
}

const ACADEMIC_COURSE_CATALOG = [
  { id: 'ict-cs-mainstream', name: 'Computer Science (Mainstream)', facultyId: 'ict', durationYears: 3 },
  { id: 'ict-cs-foundation', name: 'Computer Science (Foundation)', facultyId: 'ict', durationYears: 4 },
  { id: 'ms-bims-admin', name: 'Business and Information Management Services (Administration)', facultyId: 'ms', durationYears: 3 },
  { id: 'ms-management-entrepreneurship', name: 'Management and Entrepreneurship', facultyId: 'ms', durationYears: 3 },
  { id: 'ms-hr', name: 'People Management and Development (HR)', facultyId: 'ms', durationYears: 3 },
  { id: 'eng-hc-electrical', name: 'Higher Certificate in Electrical Engineering', facultyId: 'eng', durationYears: 1 },
  { id: 'eng-diploma-electrical', name: 'Diploma in Electrical Engineering', facultyId: 'eng', durationYears: 3 },
  { id: 'eng-bachelor-electrical', name: 'Bachelor in Electrical Engineering', facultyId: 'eng', durationYears: 3 },
]

const FACULTY_CATALOG = [
  { id: 'ict', code: 'ICT', name: 'Information and Communication Technology (ICT)' },
  { id: 'ms', code: 'MS', name: 'Management Science' },
  { id: 'eng', code: 'ENG', name: 'Engineering' },
]

const YEAR_OF_STUDY_VALUES = new Set(['F', '1', '2', '3'])
const SEMESTER_TYPE_VALUES = new Set(['S1', 'S2', 'YEAR'])

const validYearsForDuration = (durationYears) => {
  if (durationYears === 1) return new Set(['1'])
  if (durationYears === 4) return new Set(['F', '1', '2', '3'])
  return new Set(['1', '2', '3'])
}

const normalizeYearOfStudy = (value) => {
  const normalized = String(value || '').trim().toUpperCase()
  return normalized === 'YEAR 1' ? '1' : normalized === 'YEAR 2' ? '2' : normalized === 'YEAR 3' ? '3' : normalized
}

async function getPool() {
  if (!pool) {
    pool = await createValidatedPool({
      database: process.env.MYSQL_DATABASE || 'labconnect',
      allowPasswordFallback: true,
    })
  }
  return pool
}

export { getPool }

async function bootstrapSchema() {
  const schemaUrl = new URL('../mysql-schema.sql', import.meta.url)
  const schemaSql = await readFile(schemaUrl, 'utf8')
  const adminPool = await createValidatedPool({
    connectionLimit: 5,
    multipleStatements: true,
    allowPasswordFallback: true,
  })

  try {
    await adminPool.query(schemaSql)
  } catch (error) {
    // Ignore duplicate key errors from existing indexes
    if (error.code !== 'ER_DUP_KEYNAME') {
      throw error
    }
    console.log('Database schema already exists, skipping index creation.')
  } finally {
    await adminPool.end()
  }
}

async function seedDatabase() {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    // Clear existing demo accounts from previous runs (all u1-u6 IDs)
    await connection.execute(
      'DELETE FROM notification_reads WHERE notification_id IN (SELECT id FROM notifications WHERE from_user_id IN (?, ?, ?, ?, ?, ?) AND (to_user_id IN (?, ?, ?, ?, ?, ?) OR to_user_id IS NULL))',
      ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u1', 'u2', 'u3', 'u4', 'u5', 'u6']
    )
    await connection.execute(
      'DELETE FROM notifications WHERE from_user_id IN (?, ?, ?, ?, ?, ?) AND (to_user_id IN (?, ?, ?, ?, ?, ?) OR to_user_id IS NULL)',
      ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u1', 'u2', 'u3', 'u4', 'u5', 'u6']
    )
    await connection.execute('DELETE FROM allocations WHERE lecturer_id IN (?, ?, ?, ?, ?, ?) OR created_by IN (?, ?, ?, ?, ?, ?)', ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u1', 'u2', 'u3', 'u4', 'u5', 'u6'])
    await connection.execute('DELETE FROM course_students WHERE user_id IN (?, ?, ?, ?, ?, ?)', ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'])
    await connection.execute('DELETE FROM users WHERE id IN (?, ?, ?, ?, ?, ?)', ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'])

    for (const venue of initialDb.venues) {
      await connection.execute(
        'INSERT IGNORE INTO venues (id, name, capacity, type, has_computers) VALUES (?, ?, ?, ?, ?)',
        [venue.id, venue.name, venue.capacity, venue.type, venue.hasComputers ? 1 : 0]
      )
    }
    console.log(`✓ Seeded ${initialDb.venues.length} venues`)

    for (const user of initialDb.users) {
      await connection.execute(
        'INSERT INTO users (id, name, email, role, password, is_verified, email_notif, in_app_notif, compact_mode) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          user.id,
          user.name,
          user.email,
          user.role,
          user.password,
          1,
          user.settings?.emailNotif ? 1 : 0,
          user.settings?.inAppNotif ? 1 : 0,
          user.settings?.compact ? 1 : 0,
        ]
      )
    }
    console.log(`✓ Seeded ${initialDb.users.length} staff users (1 Admin, 1 Scheduler, 2 Lecturers)`)
    console.log(`✓ Students must sign up via frontend with @tut4life.ac.za email`)

    for (const course of initialDb.courses) {
      // If a course is marked as second semester (S2), only seed it after July
      try {
        const courseSemester = String(course.semesterType || '').trim().toUpperCase()
        const nowMonth = new Date().getMonth() + 1
        if (courseSemester === 'S2' && nowMonth < 7) {
          console.log(`Skipping seeding of ${course.code || course.id} because it's S2 and before July.`)
          continue
        }
      } catch (e) {
        // ignore and continue with seeding if date check fails
      }
      const types = normalizeCourseTypes({ practical: Boolean(course.requiresLab), theory: !course.requiresLab }, course.requiresLab)
      await connection.execute(
        'INSERT IGNORE INTO courses (id, code, name, group_size, num_groups, weekly_hours, requires_lab, section, lecturer_id, faculty_name, faculty_id, academic_course_id, year_of_study, semester_type, module_types, groups_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [course.id, course.code, course.name, course.groupSize, 0, course.weeklyHours || 1, course.requiresLab ? 1 : 0, course.section || null, course.lecturerId || null, course.facultyId || null, course.facultyId || null, course.academicCourseId || null, course.yearOfStudy || null, course.semesterType || null, JSON.stringify(types), JSON.stringify([])]
      )
    }

    const [courseCatalogRows] = await connection.query('SELECT id, code, faculty_id AS facultyId, year_of_study AS yearOfStudy FROM courses')
    const courseById = new Map(courseCatalogRows.map((course) => [String(course.id || '').trim().toUpperCase(), course]))
    const courseByCode = new Map(courseCatalogRows.map((course) => [String(course.code || '').trim().toUpperCase(), course]))

    for (const user of initialDb.users) {
      if (user.role === 'Student') {
        const resolvedCourses = []
        for (const token of user.courses || []) {
          const normalizedToken = String(token || '').trim().toUpperCase()
          const course = courseById.get(normalizedToken) || courseByCode.get(normalizedToken)
          if (course && !resolvedCourses.some((entry) => entry.id === course.id)) {
            resolvedCourses.push(course)
          }
        }

        for (const course of resolvedCourses) {
          await connection.execute(
            'INSERT IGNORE INTO course_students (course_id, user_id) VALUES (?, ?)',
            [course.id, user.id]
          )
        }

        const facultyId = resolvedCourses[0]?.facultyId || null
        const yearOfStudy = resolvedCourses[0]?.yearOfStudy || null
        const moduleCodesJson = JSON.stringify(resolvedCourses.map((course) => course.code))

        await connection.execute(
          `INSERT INTO student_profiles (user_id, faculty_id, year_of_study, module_codes, verified, verified_at)
           VALUES (?, ?, ?, ?, 1, NOW())
           ON DUPLICATE KEY UPDATE faculty_id = VALUES(faculty_id), year_of_study = VALUES(year_of_study), module_codes = VALUES(module_codes), verified = 1, verified_at = NOW()`,
          [user.id, facultyId, yearOfStudy, moduleCodesJson]
        )
        continue
      }

      for (const courseId of user.courses || []) {
        await connection.execute(
          'INSERT IGNORE INTO course_students (course_id, user_id) VALUES (?, ?)',
          [courseId, user.id]
        )
      }
    }

    for (const allocation of initialDb.allocations) {
      await connection.execute(
        'INSERT IGNORE INTO allocations (id, course_id, venue_id, lecturer_id, allocation_date, start_time, end_time, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          allocation.id,
          allocation.courseId,
          allocation.venueId,
          allocation.lecturerId,
          toSqlDate(allocation.date),
          toSqlTime(allocation.startTime),
          toSqlTime(allocation.endTime),
          allocation.createdBy || null,
          allocation.createdAt || new Date().toISOString(),
        ]
      )
    }

    for (const notification of initialDb.notifications) {
      await connection.execute(
        'INSERT IGNORE INTO notifications (id, from_user_id, to_role, to_user_id, title, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          notification.id,
          notification.fromUserId,
          notification.toRole || null,
          notification.toUserId || null,
          notification.title,
          notification.message,
          notification.createdAt || new Date().toISOString(),
        ]
      )

      for (const userId of notification.readBy || []) {
        await connection.execute(
          'INSERT IGNORE INTO notification_reads (notification_id, user_id) VALUES (?, ?)',
          [notification.id, userId]
        )
      }
    }

    // Backfill student profiles from linked courses so faculty/year routing stays correct
    const [linkedRows] = await connection.query(
      `SELECT u.id AS userId, c.code, c.faculty_id AS facultyId, c.year_of_study AS yearOfStudy
       FROM users u
       JOIN course_students cs ON cs.user_id = u.id
       JOIN courses c ON c.id = cs.course_id
       WHERE u.role = 'Student'
       ORDER BY u.id, c.code`
    )

    const groupedProfiles = new Map()
    for (const row of linkedRows) {
      const current = groupedProfiles.get(row.userId) || { moduleCodes: [], facultyId: null, yearOfStudy: null }
      if (!current.facultyId && row.facultyId) current.facultyId = row.facultyId
      if (!current.yearOfStudy && row.yearOfStudy) current.yearOfStudy = row.yearOfStudy
      if (row.code) current.moduleCodes.push(row.code)
      groupedProfiles.set(row.userId, current)
    }

    for (const [userId, profile] of groupedProfiles.entries()) {
      await connection.execute(
        `INSERT INTO student_profiles (user_id, faculty_id, year_of_study, module_codes, verified, verified_at)
         VALUES (?, ?, ?, ?, 1, NOW())
         ON DUPLICATE KEY UPDATE
           faculty_id = VALUES(faculty_id),
           year_of_study = VALUES(year_of_study),
           module_codes = VALUES(module_codes),
           verified = 1,
           verified_at = NOW()`,
        [userId, profile.facultyId, profile.yearOfStudy, JSON.stringify([...new Set(profile.moduleCodes)])]
      )
    }

    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}

async function ensureUserColumns() {
  const activePool = await getPool()
  const alterStatements = [
    'ALTER TABLE users ADD COLUMN is_verified TINYINT(1) NOT NULL DEFAULT 0',
    'ALTER TABLE users ADD COLUMN verification_token VARCHAR(255) NULL',
    'ALTER TABLE users ADD COLUMN verification_token_expires DATETIME NULL',
    'ALTER TABLE users ADD COLUMN reset_token VARCHAR(255) NULL',
    'ALTER TABLE users ADD COLUMN reset_token_expires DATETIME NULL',
  ]

  for (const sql of alterStatements) {
    try {
      await activePool.query(sql)
    } catch (error) {
      if (error.code !== 'ER_DUP_FIELDNAME') {
        throw error
      }
    }
  }
}

async function ensureNotificationColumns() {  const activePool = await getPool()
  const alterStatements = [
    'ALTER TABLE courses ADD COLUMN faculty_name VARCHAR(255) DEFAULT NULL',
  ]

  for (const sql of alterStatements) {
    try {
      await activePool.query(sql)
    } catch (error) {
      if (error.code !== 'ER_DUP_FIELDNAME') {
        throw error
      }
    }
  }
}

async function ensureCourseColumnsOld() {  const activePool = await getPool()
  const alterStatements = [
    "ALTER TABLE notifications ADD COLUMN category ENUM('General', 'Allocation', 'Request', 'Reminder', 'System') NOT NULL DEFAULT 'General'",
    "ALTER TABLE notifications ADD COLUMN priority ENUM('low', 'normal', 'high') NOT NULL DEFAULT 'normal'",
    'ALTER TABLE notifications ADD COLUMN is_archived TINYINT(1) NOT NULL DEFAULT 0',
    'ALTER TABLE notifications ADD COLUMN expires_at DATETIME NULL',
  ]

  for (const sql of alterStatements) {
    try {
      await activePool.query(sql)
    } catch (error) {
      if (error.code !== 'ER_DUP_FIELDNAME') {
        throw error
      }
    }
  }

  const createIndexStatements = [
    'CREATE INDEX idx_notifications_to_role ON notifications(to_role)',
    'CREATE INDEX idx_notifications_to_user_id ON notifications(to_user_id)',
    'CREATE INDEX idx_notifications_created_at ON notifications(created_at)',
    'CREATE INDEX idx_notifications_is_archived ON notifications(is_archived)',
  ]

  for (const sql of createIndexStatements) {
    try {
      await activePool.query(sql)
    } catch (error) {
      if (error.code !== 'ER_DUP_KEYNAME') {
        throw error
      }
    }
  }
}

async function ensureCourseColumns() {
  const activePool = await getPool()
  const alterStatements = [
    'ALTER TABLE courses ADD COLUMN num_groups INT NOT NULL DEFAULT 0',
    'ALTER TABLE courses ADD COLUMN module_types JSON NULL',
    'ALTER TABLE courses ADD COLUMN groups_json JSON NULL',
    'ALTER TABLE courses ADD COLUMN faculty_name VARCHAR(255) DEFAULT NULL',
    'ALTER TABLE courses ADD COLUMN faculty_id VARCHAR(32) DEFAULT NULL',
    'ALTER TABLE courses ADD COLUMN academic_course_id VARCHAR(32) DEFAULT NULL',
    "ALTER TABLE courses ADD COLUMN year_of_study ENUM('F', '1', '2', '3') DEFAULT NULL",
    "ALTER TABLE courses ADD COLUMN semester_type ENUM('S1', 'S2', 'YEAR') DEFAULT NULL",
    'ALTER TABLE courses ADD COLUMN weekly_hours INT NOT NULL DEFAULT 1',
  ]

  for (const sql of alterStatements) {
    try {
      await activePool.query(sql)
    } catch (error) {
      if (error.code !== 'ER_DUP_FIELDNAME') {
        throw error
      }
    }
  }
}

async function ensureStudentProfiles() {
  const activePool = await getPool()
  try {
    await activePool.query(
      `CREATE TABLE IF NOT EXISTS student_profiles (
        user_id VARCHAR(32) PRIMARY KEY,
        faculty_id VARCHAR(32) DEFAULT NULL,
        year_of_study ENUM('F','1','2','3') DEFAULT NULL,
        module_codes JSON DEFAULT NULL,
        proof_file VARCHAR(255) DEFAULT NULL,
        raw_text LONGTEXT DEFAULT NULL,
        verified TINYINT(1) NOT NULL DEFAULT 0,
        verified_at DATETIME NULL,
        proof_uploaded_at DATETIME NULL,
        qualification VARCHAR(255) DEFAULT NULL,
        campus VARCHAR(255) DEFAULT NULL,
        registration_period VARCHAR(255) DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_student_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB`
    )
  } catch (error) {
    if (error.code !== 'ER_TABLE_EXISTS_ERROR') {
      throw error
    }
  }

  // Add missing columns to existing tables
  const alterStatements = [
    'ALTER TABLE student_profiles ADD COLUMN proof_uploaded_at DATETIME NULL',
    'ALTER TABLE student_profiles ADD COLUMN qualification VARCHAR(255) DEFAULT NULL',
    'ALTER TABLE student_profiles ADD COLUMN campus VARCHAR(255) DEFAULT NULL',
    'ALTER TABLE student_profiles ADD COLUMN registration_period VARCHAR(255) DEFAULT NULL',
  ]

  for (const sql of alterStatements) {
    try {
      await activePool.query(sql)
    } catch (error) {
      if (error.code !== 'ER_DUP_FIELDNAME') {
        throw error
      }
    }
  }
}

async function ensureAcademicCourseStructure() {
  const activePool = await getPool()

  await activePool.query(
    `CREATE TABLE IF NOT EXISTS academic_courses (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      faculty_id VARCHAR(32) NOT NULL,
      duration_years INT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT chk_academic_courses_duration CHECK (duration_years > 0)
    ) ENGINE=InnoDB`
  )

  for (const item of ACADEMIC_COURSE_CATALOG) {
    await activePool.execute(
      'INSERT INTO academic_courses (id, name, faculty_id, duration_years) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name), faculty_id = VALUES(faculty_id), duration_years = VALUES(duration_years)',
      [item.id, item.name, item.facultyId, item.durationYears]
    )
  }

  const indexStatements = [
    'CREATE INDEX idx_courses_academic_course_id ON courses(academic_course_id)',
    'CREATE INDEX idx_courses_faculty_id ON courses(faculty_id)',
  ]

  for (const sql of indexStatements) {
    try {
      await activePool.query(sql)
    } catch (error) {
      if (error.code !== 'ER_DUP_KEYNAME') {
        throw error
      }
    }
  }

  try {
    await activePool.query(
      'ALTER TABLE courses ADD CONSTRAINT fk_courses_academic_course FOREIGN KEY (academic_course_id) REFERENCES academic_courses(id) ON DELETE SET NULL ON UPDATE CASCADE'
    )
  } catch (error) {
    if (error.code !== 'ER_FK_DUP_NAME') {
      throw error
    }
  }
}

async function ensureFacultyStructure() {
  const activePool = await getPool()

  await activePool.query(
    `CREATE TABLE IF NOT EXISTS faculties (
      id VARCHAR(32) PRIMARY KEY,
      code VARCHAR(32) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL UNIQUE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`
  )

  for (const faculty of FACULTY_CATALOG) {
    await activePool.execute(
      'INSERT INTO faculties (id, code, name, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW()) ON DUPLICATE KEY UPDATE code = VALUES(code), name = VALUES(name), updated_at = NOW()',
      [faculty.id, faculty.code, faculty.name]
    )
  }
}

async function loadDbSnapshot() {
  const activePool = await getPool()

  const [faculties] = await activePool.query('SELECT id, name, code, DATE_FORMAT(created_at, "%Y-%m-%d %H:%i:%s") AS createdAt, DATE_FORMAT(updated_at, "%Y-%m-%d %H:%i:%s") AS updatedAt FROM faculties ORDER BY name')
  const [venues] = await activePool.query('SELECT id, name, capacity, type, has_computers AS hasComputers FROM venues ORDER BY name')
  const [users] = await activePool.query('SELECT id, name, email, role, password, email_notif AS emailNotif, in_app_notif AS inAppNotif, compact_mode AS compact FROM users ORDER BY name')
  const [courses] = await activePool.query('SELECT id, code, name, group_size AS groupSize, num_groups AS numGroups, requires_lab AS requiresLab, section, lecturer_id AS lecturerId, faculty_name AS facultyName, faculty_id AS facultyId, academic_course_id AS academicCourseId, year_of_study AS yearOfStudy, semester_type AS semesterType, weekly_hours AS weeklyHours, module_types AS moduleTypes, groups_json AS groupsJson, DATE_FORMAT(created_at, "%Y-%m-%d %H:%i:%s") AS createdAt, DATE_FORMAT(updated_at, "%Y-%m-%d %H:%i:%s") AS updatedAt FROM courses ORDER BY code')
  const [profiles] = await activePool.query('SELECT user_id AS userId, faculty_id AS facultyId, year_of_study AS yearOfStudy, module_codes AS moduleCodes, proof_file AS proofFile, raw_text AS rawText, verified, DATE_FORMAT(verified_at, "%Y-%m-%d %H:%i:%s") AS verifiedAt, DATE_FORMAT(proof_uploaded_at, "%Y-%m-%d %H:%i:%s") AS proofUploadedAt, qualification, campus, registration_period AS registrationPeriod FROM student_profiles')
  const [academicCourses] = await activePool.query('SELECT id, name, faculty_id AS facultyId, duration_years AS durationYears, DATE_FORMAT(created_at, "%Y-%m-%d %H:%i:%s") AS createdAt, DATE_FORMAT(updated_at, "%Y-%m-%d %H:%i:%s") AS updatedAt FROM academic_courses ORDER BY faculty_id, name')
  const [courseStudents] = await activePool.query('SELECT course_id AS courseId, user_id AS userId FROM course_students')
  const [allocations] = await activePool.query('SELECT id, course_id AS courseId, venue_id AS venueId, lecturer_id AS lecturerId, DATE_FORMAT(allocation_date, "%Y-%m-%d") AS date, TIME_FORMAT(start_time, "%H:%i") AS startTime, TIME_FORMAT(end_time, "%H:%i") AS endTime, created_by AS createdBy, created_at AS createdAt FROM allocations ORDER BY allocation_date, start_time')
  const [notifications] = await activePool.query('SELECT id, from_user_id AS fromUserId, to_role AS toRole, to_user_id AS toUserId, title, message, created_at AS createdAt FROM notifications ORDER BY created_at DESC')
  const [notificationReads] = await activePool.query('SELECT notification_id AS notificationId, user_id AS userId FROM notification_reads')
  const [logs] = await activePool.query('SELECT id, actor_user_id AS actorUserId, action, entity_type AS entityType, entity_id AS entityId, details, created_at AS createdAt FROM logs ORDER BY created_at DESC')

  const coursesByUser = new Map()
  for (const entry of courseStudents) {
    const list = coursesByUser.get(entry.userId) || []
    list.push(entry.courseId)
    coursesByUser.set(entry.userId, list)
  }

  const readsByNotification = new Map()
  for (const entry of notificationReads) {
    const list = readsByNotification.get(entry.notificationId) || []
    list.push(entry.userId)
    readsByNotification.set(entry.notificationId, list)
  }

  return {
    faculties: faculties.map((faculty) => ({
      id: faculty.id,
      abbreviation: faculty.code || '',
      name: faculty.name,
      createdAt: faculty.createdAt,
      updatedAt: faculty.updatedAt || faculty.createdAt,
    })),
    venues: venues.map((venue) => ({ ...venue, hasComputers: Boolean(venue.hasComputers) })),
    users: users.map((user) => ({
      ...user,
      emailNotif: Boolean(user.emailNotif),
      inAppNotif: Boolean(user.inAppNotif),
      compact: Boolean(user.compact),
      settings: {
        emailNotif: Boolean(user.emailNotif),
        inAppNotif: Boolean(user.inAppNotif),
        compact: Boolean(user.compact),
      },
      courses: coursesByUser.get(user.id) || [],
      profile: (function () {
        const p = profiles.find((r) => r.userId === user.id)
        if (!p) return null
        let moduleCodes = p.moduleCodes
        try {
          moduleCodes = JSON.parse(moduleCodes || '[]')
        } catch (e) {
          moduleCodes = moduleCodes || []
        }
        return {
          facultyId: p.facultyId || null,
          yearOfStudy: p.yearOfStudy || null,
          moduleCodes,
          proofFile: p.proofFile || null,
          rawText: p.rawText || null,
          verified: Boolean(p.verified),
          verifiedAt: p.verifiedAt || null,
          proofUploadedAt: p.proofUploadedAt || null,
          qualification: p.qualification || null,
          campus: p.campus || null,
          registrationPeriod: p.registrationPeriod || null,
        }
      })(),
    })),
    courses: courses.map((course) => ({
      ...course,
      groupSize: Number(course.groupSize) || 0,
      numGroups: Number(course.numGroups) || 0,
      weeklyHours: Number(course.weeklyHours) || 1,
      requiresLab: Boolean(course.requiresLab),
      types: normalizeCourseTypes(safeJsonParse(course.moduleTypes, null), Boolean(course.requiresLab)),
      groups: normalizeCourseGroups(safeJsonParse(course.groupsJson, [])),
      lecturerId: course.lecturerId || null,
      faculty: course.facultyId || course.facultyName || null,
      facultyId: course.facultyId || null,
      facultyName: course.facultyName || null,
      academicCourseId: course.academicCourseId || null,
      yearOfStudy: course.yearOfStudy || null,
      semesterType: course.semesterType || null,
      createdAt: course.createdAt || null,
      updatedAt: course.updatedAt || course.createdAt || null,
    })),
    academicCourses: academicCourses.map((item) => ({
      ...item,
      durationYears: Number(item.durationYears) || 0,
      createdAt: item.createdAt || null,
      updatedAt: item.updatedAt || item.createdAt || null,
    })),
    allocations: allocations.map((allocation) => ({
      ...allocation,
      readBy: [],
    })),
    notifications: notifications.map((notification) => ({
      ...notification,
      readBy: readsByNotification.get(notification.id) || [],
    })),
    logs,
  }
}

export async function initDatabase() {
  await bootstrapSchema()
  await ensureUserColumns()
  await ensureNotificationColumns()
  await ensureCourseColumns()
  await ensureFacultyStructure()
  await ensureStudentProfiles()
  await ensureAcademicCourseStructure()
  await seedDatabase()
}

export async function getDatabaseSnapshot() {
  return loadDbSnapshot()
}

export async function findUserForLogin({ email, password, role }) {
  const activePool = await getPool()

  const params = [email, password]
  let sql = 'SELECT id, name, email, role, password, is_verified, email_notif AS emailNotif, in_app_notif AS inAppNotif, compact_mode AS compact FROM users WHERE email = ? AND password = ?'
  if (role) {
    sql += ' AND role = ?'
    params.push(role)
  }
  sql += ' LIMIT 1'

  const [rows] = await activePool.execute(sql, params)

  const user = rows[0]
  if (!user) {
    return null
  }

  // Students must verify email before login
  if (user.role === 'Student' && !user.is_verified) {
    throw new Error('Email not verified. Please check your email for verification link.')
  }

  const [courseRows] = await activePool.execute(
    'SELECT course_id AS courseId FROM course_students WHERE user_id = ?',
    [user.id]
  )

  const [profileRows] = await activePool.execute(
    `SELECT faculty_id AS facultyId, year_of_study AS yearOfStudy, module_codes AS moduleCodes, proof_file AS proofFile,
            raw_text AS rawText, verified, DATE_FORMAT(verified_at, "%Y-%m-%d %H:%i:%s") AS verifiedAt,
            DATE_FORMAT(proof_uploaded_at, "%Y-%m-%d %H:%i:%s") AS proofUploadedAt, qualification, campus,
            registration_period AS registrationPeriod
     FROM student_profiles
     WHERE user_id = ?
     LIMIT 1`,
    [user.id]
  )

  let profile = null
  const profileRow = profileRows[0]
  if (profileRow) {
    let moduleCodes = profileRow.moduleCodes
    try {
      moduleCodes = JSON.parse(moduleCodes || '[]')
    } catch (error) {
      moduleCodes = moduleCodes || []
    }
    profile = {
      facultyId: profileRow.facultyId || null,
      yearOfStudy: profileRow.yearOfStudy || null,
      moduleCodes,
      proofFile: profileRow.proofFile || null,
      rawText: profileRow.rawText || null,
      verified: Boolean(profileRow.verified),
      verifiedAt: profileRow.verifiedAt || null,
      proofUploadedAt: profileRow.proofUploadedAt || null,
      qualification: profileRow.qualification || null,
      campus: profileRow.campus || null,
      registrationPeriod: profileRow.registrationPeriod || null,
    }
  }

  return {
    ...user,
    profile,
    proofFileName: profile?.proofFile || null,
    proofUploadedAt: profile?.proofUploadedAt || null,
    emailNotif: Boolean(user.emailNotif),
    inAppNotif: Boolean(user.inAppNotif),
    compact: Boolean(user.compact),
    settings: {
      emailNotif: Boolean(user.emailNotif),
      inAppNotif: Boolean(user.inAppNotif),
      compact: Boolean(user.compact),
    },
    courses: courseRows.map((entry) => entry.courseId),
  }
}

export async function createAllocation(allocationData) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    const { id, courseId, venueId, lecturerId, allocationDate, startTime, endTime, createdBy } = allocationData

    await connection.execute(
      'INSERT INTO allocations (id, course_id, venue_id, lecturer_id, allocation_date, start_time, end_time, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, courseId, venueId, lecturerId, allocationDate, startTime, endTime, createdBy]
    )

    await connection.commit()

    // Fetch related data for email
    const [courseRows] = await activePool.query(
      'SELECT c.name, c.code, u.email, u.name FROM courses c JOIN users u ON c.lecturer_id = u.id WHERE c.id = ?',
      [courseId]
    )
    const course = courseRows[0]

    const [venueRows] = await activePool.query('SELECT name, capacity FROM venues WHERE id = ?', [venueId])
    const venue = venueRows[0]

    return {
      success: true,
      allocation: { id, courseId, venueId, lecturerId, allocationDate, startTime, endTime },
      emailData: course ? {
        lecturerEmail: course.email,
        lecturerName: course.name,
        courseName: course.name,
        courseCode: course.code,
        venueName: venue?.name,
        venueCapacity: venue?.capacity,
        allocationDate,
        startTime,
        endTime,
      } : null,
    }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    await connection.release()
  }
}

export async function createNotification(notificationData) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    const { id, fromUserId, toRole, toUserId, title, message } = notificationData

    await connection.execute(
      'INSERT INTO notifications (id, from_user_id, to_role, to_user_id, title, message) VALUES (?, ?, ?, ?, ?, ?)',
      [id, fromUserId, toRole || null, toUserId || null, title, message]
    )

    await connection.commit()

    // Fetch recipient data for email
    let emailRecipients = []

    if (toUserId) {
      const [userRows] = await activePool.query(
        'SELECT email, name, email_notif AS emailNotif FROM users WHERE id = ?',
        [toUserId]
      )
      if (userRows[0]) {
        emailRecipients.push(userRows[0])
      }
    } else if (toRole) {
      const [roleRows] = await activePool.query(
        'SELECT email, name, email_notif AS emailNotif FROM users WHERE role = ?',
        [toRole]
      )
      emailRecipients = roleRows
    }

    return {
      success: true,
      notification: { id, fromUserId, toRole, toUserId, title, message },
      emailRecipients: emailRecipients.filter((r) => r.emailNotif),
    }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    await connection.release()
  }
}

export async function createCourse(courseData) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    const code = String(courseData.code || '').trim().toUpperCase()
    const name = String(courseData.name || '').trim()
    const groupSize = Number.parseInt(courseData.groupSize, 10)
    const numGroups = Number.parseInt(courseData.numGroups, 10) || 0
    const weeklyHours = Math.max(1, Number.parseInt(courseData.weeklyHours, 10) || 1)
    const section = courseData.section ? String(courseData.section).trim().toUpperCase() : null
    const facultyId = courseData.faculty ? String(courseData.faculty).trim() : null
    const facultyName = facultyId
    const academicCourseId = courseData.academicCourseId ? String(courseData.academicCourseId).trim() : null
    const yearOfStudy = normalizeYearOfStudy(courseData.yearOfStudy)
    const semesterType = String(courseData.semesterType || '').trim().toUpperCase()
    const groups = normalizeCourseGroups(courseData.groups)
    const types = normalizeCourseTypes(courseData.types, courseData.requiresLab)
    const lecturerId = courseData.lecturerId ? String(courseData.lecturerId).trim() : (groups.find((group) => group.lecturerId)?.lecturerId || null)

    if (!code || !name || !Number.isFinite(groupSize) || groupSize <= 0 || !facultyId || !academicCourseId || !yearOfStudy || !semesterType) {
      await connection.rollback()
      return { success: false, error: 'Missing required module fields (faculty, course, year of study, and semester are mandatory)' }
    }

    if (!YEAR_OF_STUDY_VALUES.has(yearOfStudy)) {
      await connection.rollback()
      return { success: false, error: 'Invalid year of study value' }
    }

    if (!SEMESTER_TYPE_VALUES.has(semesterType)) {
      await connection.rollback()
      return { success: false, error: 'Invalid semester type value' }
    }

    // Prevent creating second-semester modules before July
    try {
      const nowMonth = new Date().getMonth() + 1
      if (semesterType === 'S2' && nowMonth < 7) {
        await connection.rollback()
        return { success: false, error: 'Second-semester modules can only be created after July.' }
      }
    } catch (e) {
      // ignore date-check errors
    }

    const [existing] = await connection.execute('SELECT id FROM courses WHERE code = ? LIMIT 1', [code])
    if (existing.length > 0) {
      await connection.rollback()
      return { success: false, error: 'Module code already exists' }
    }

    const [academicRows] = await connection.execute(
      'SELECT id, faculty_id AS facultyId, duration_years AS durationYears FROM academic_courses WHERE id = ? LIMIT 1',
      [academicCourseId]
    )
    const academicCourse = academicRows[0]
    if (!academicCourse) {
      await connection.rollback()
      return { success: false, error: 'Selected course does not exist' }
    }
    if (academicCourse.facultyId !== facultyId) {
      await connection.rollback()
      return { success: false, error: 'Selected course does not belong to selected faculty' }
    }
    if (!validYearsForDuration(Number(academicCourse.durationYears)).has(yearOfStudy)) {
      await connection.rollback()
      return { success: false, error: 'Year of study is not valid for selected course duration' }
    }

    const id = courseData.id || randomUUID().substring(0, 32)

    await connection.execute(
      'INSERT INTO courses (id, code, name, group_size, num_groups, weekly_hours, requires_lab, section, lecturer_id, faculty_name, faculty_id, academic_course_id, year_of_study, semester_type, module_types, groups_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, code, name, groupSize, numGroups, weeklyHours, types.practical ? 1 : 0, section, lecturerId, facultyName, facultyId, academicCourseId, yearOfStudy, semesterType, JSON.stringify(types), JSON.stringify(groups)]
    )

    await connection.commit()

    return {
      success: true,
      course: {
        id,
        code,
        name,
        groupSize,
        numGroups,
        weeklyHours,
        requiresLab: Boolean(types.practical),
        section,
        faculty: facultyId,
        facultyId,
        lecturerId,
        facultyName,
        academicCourseId,
        yearOfStudy,
        semesterType,
        types,
        groups,
      }
    }
  } catch (error) {
    await connection.rollback()
    return { success: false, error: error.message }
  } finally {
    await connection.release()
  }
}

export async function updateCourseById(courseId, updates) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    const [rows] = await connection.execute('SELECT id FROM courses WHERE id = ? LIMIT 1', [courseId])
    if (rows.length === 0) {
      return { success: false, error: 'Module not found' }
    }

    const code = String(updates.code || '').trim().toUpperCase()
    const name = String(updates.name || '').trim()
    const groupSize = Number.parseInt(updates.groupSize, 10)
    const numGroups = Number.parseInt(updates.numGroups, 10) || 0
    const weeklyHours = Math.max(1, Number.parseInt(updates.weeklyHours, 10) || 1)
    const section = updates.section ? String(updates.section).trim().toUpperCase() : null
    const facultyId = updates.faculty ? String(updates.faculty).trim() : null
    const facultyName = facultyId
    const academicCourseId = updates.academicCourseId ? String(updates.academicCourseId).trim() : null
    const yearOfStudy = normalizeYearOfStudy(updates.yearOfStudy)
    const semesterType = String(updates.semesterType || '').trim().toUpperCase()
    const groups = normalizeCourseGroups(updates.groups)
    const types = normalizeCourseTypes(updates.types, updates.requiresLab)
    const lecturerId = updates.lecturerId ? String(updates.lecturerId).trim() : (groups.find((group) => group.lecturerId)?.lecturerId || null)

    if (!code || !name || !Number.isFinite(groupSize) || groupSize <= 0 || !facultyId || !academicCourseId || !yearOfStudy || !semesterType) {
      await connection.rollback()
      return { success: false, error: 'Missing required module fields (faculty, course, year of study, and semester are mandatory)' }
    }

    if (!YEAR_OF_STUDY_VALUES.has(yearOfStudy)) {
      await connection.rollback()
      return { success: false, error: 'Invalid year of study value' }
    }

    if (!SEMESTER_TYPE_VALUES.has(semesterType)) {
      await connection.rollback()
      return { success: false, error: 'Invalid semester type value' }
    }

    // Prevent updating a module to second-semester before July
    try {
      const nowMonth = new Date().getMonth() + 1
      if (semesterType === 'S2' && nowMonth < 7) {
        await connection.rollback()
        return { success: false, error: 'Module cannot be set to second semester before July.' }
      }
    } catch (e) {
      // ignore
    }

    const [duplicateRows] = await connection.execute('SELECT id FROM courses WHERE code = ? AND id <> ? LIMIT 1', [code, courseId])
    if (duplicateRows.length > 0) {
      await connection.rollback()
      return { success: false, error: 'Module code already exists' }
    }

    const [academicRows] = await connection.execute(
      'SELECT id, faculty_id AS facultyId, duration_years AS durationYears FROM academic_courses WHERE id = ? LIMIT 1',
      [academicCourseId]
    )
    const academicCourse = academicRows[0]
    if (!academicCourse) {
      await connection.rollback()
      return { success: false, error: 'Selected course does not exist' }
    }
    if (academicCourse.facultyId !== facultyId) {
      await connection.rollback()
      return { success: false, error: 'Selected course does not belong to selected faculty' }
    }
    if (!validYearsForDuration(Number(academicCourse.durationYears)).has(yearOfStudy)) {
      await connection.rollback()
      return { success: false, error: 'Year of study is not valid for selected course duration' }
    }

    await connection.execute(
      'UPDATE courses SET code = ?, name = ?, group_size = ?, num_groups = ?, weekly_hours = ?, requires_lab = ?, section = ?, lecturer_id = ?, faculty_name = ?, faculty_id = ?, academic_course_id = ?, year_of_study = ?, semester_type = ?, module_types = ?, groups_json = ? WHERE id = ?',
      [code, name, groupSize, numGroups, weeklyHours, types.practical ? 1 : 0, section, lecturerId, facultyName, facultyId, academicCourseId, yearOfStudy, semesterType, JSON.stringify(types), JSON.stringify(groups), courseId]
    )

    await connection.commit()

    return {
      success: true,
      course: {
        id: courseId,
        code,
        name,
        groupSize,
        numGroups,
        weeklyHours,
        requiresLab: Boolean(types.practical),
        section,
        faculty: facultyId,
        facultyId,
        lecturerId,
        facultyName,
        academicCourseId,
        yearOfStudy,
        semesterType,
        types,
        groups,
      },
    }
  } catch (error) {
    await connection.rollback()
    return { success: false, error: error.message }
  } finally {
    await connection.release()
  }
}

export async function deleteCourseById(courseId) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    const [rows] = await connection.execute('SELECT id FROM courses WHERE id = ? LIMIT 1', [courseId])
    if (rows.length === 0) {
      return { success: false, error: 'Module not found' }
    }

    await connection.execute('DELETE FROM courses WHERE id = ?', [courseId])
    await connection.commit()

    return { success: true }
  } catch (error) {
    await connection.rollback()
    return { success: false, error: error.message }
  } finally {
    await connection.release()
  }
}

function mapVenueTypeToDb(typeLabel) {
  const t = String(typeLabel || '').toLowerCase()
  if (t.includes('computer') || t.includes('lab')) return 'lab'
  if (t.includes('lecture')) return 'lecture'
  return 'seminar'
}

function mapDbTypeToLabel(dbType) {
  if (dbType === 'lab') return 'Computer LAB'
  if (dbType === 'lecture') return 'Lecture Hall'
  return 'Computer LAB'
}

export async function createVenue(venueData) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()
  try {
    await connection.beginTransaction()

    const name = String(venueData.name || '').trim()
    const capacity = Number.parseInt(venueData.capacity, 10)
    const typeLabel = String(venueData.type || '').trim()
    const dbType = mapVenueTypeToDb(typeLabel)
    const hasComputers = venueData.hasComputers !== undefined ? Boolean(venueData.hasComputers) : Boolean(venueData.hasProjector || venueData.hasSmartScreen)

    if (!name || !Number.isFinite(capacity) || capacity <= 0) {
      await connection.rollback()
      return { success: false, error: 'Missing or invalid venue fields (name, capacity are required)' }
    }

    const id = venueData.id || randomUUID().substring(0, 32)

    await connection.execute(
      'INSERT INTO venues (id, name, capacity, type, has_computers) VALUES (?, ?, ?, ?, ?)',
      [id, name, capacity, dbType, hasComputers ? 1 : 0]
    )

    await connection.commit()

    return { success: true, venue: { id, name, capacity, type: mapDbTypeToLabel(dbType), hasComputers: Boolean(hasComputers) } }
  } catch (error) {
    await connection.rollback()
    return { success: false, error: error.message }
  } finally {
    await connection.release()
  }
}

export async function updateVenueById(venueId, updates) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()
  try {
    await connection.beginTransaction()

    const [rows] = await connection.execute('SELECT id FROM venues WHERE id = ? LIMIT 1', [venueId])
    if (rows.length === 0) {
      await connection.rollback()
      return { success: false, error: 'Venue not found' }
    }

    const name = typeof updates.name === 'string' ? String(updates.name).trim() : null
    const capacity = updates.capacity !== undefined ? Number.parseInt(updates.capacity, 10) : null
    const typeLabel = typeof updates.type === 'string' ? String(updates.type).trim() : null
    const dbType = typeLabel ? mapVenueTypeToDb(typeLabel) : null
    const hasComputers = updates.hasComputers !== undefined ? Boolean(updates.hasComputers) : (updates.hasProjector !== undefined ? Boolean(updates.hasProjector) : undefined)

    const fields = []
    const vals = []
    if (name) { fields.push('name = ?'); vals.push(name) }
    if (Number.isFinite(capacity)) { fields.push('capacity = ?'); vals.push(capacity) }
    if (dbType) { fields.push('type = ?'); vals.push(dbType) }
    if (typeof hasComputers === 'boolean') { fields.push('has_computers = ?'); vals.push(hasComputers ? 1 : 0) }

    if (fields.length === 0) {
      await connection.rollback()
      return { success: false, error: 'No valid fields to update' }
    }

    vals.push(venueId)
    await connection.execute(`UPDATE venues SET ${fields.join(', ')} WHERE id = ?`, vals)

    await connection.commit()

    // return updated representation
    const [updatedRows] = await activePool.execute('SELECT id, name, capacity, type, has_computers AS hasComputers FROM venues WHERE id = ? LIMIT 1', [venueId])
    const v = updatedRows[0]
    return { success: true, venue: { id: v.id, name: v.name, capacity: Number(v.capacity), type: mapDbTypeToLabel(v.type), hasComputers: Boolean(v.hasComputers) } }
  } catch (error) {
    await connection.rollback()
    return { success: false, error: error.message }
  } finally {
    await connection.release()
  }
}

export async function deleteVenueById(venueId) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()
  try {
    await connection.beginTransaction()

    const [rows] = await connection.execute('SELECT id FROM venues WHERE id = ? LIMIT 1', [venueId])
    if (rows.length === 0) {
      await connection.rollback()
      return { success: false, error: 'Venue not found' }
    }

    // Cascade delete: remove all allocations for this venue first
    await connection.execute('DELETE FROM allocations WHERE venue_id = ?', [venueId])

    // Then delete the venue
    await connection.execute('DELETE FROM venues WHERE id = ?', [venueId])
    await connection.commit()
    return { success: true }
  } catch (error) {
    await connection.rollback()
    return { success: false, error: error.message }
  } finally {
    await connection.release()
  }
}

export async function getVenueById(venueId) {
  const activePool = await getPool()
  const [rows] = await activePool.query('SELECT id, name, capacity, type, has_computers AS hasComputers FROM venues WHERE id = ? LIMIT 1', [venueId])
  if (!rows || rows.length === 0) return null
  const v = rows[0]
  return { id: v.id, name: v.name, capacity: Number(v.capacity), type: mapDbTypeToLabel(v.type), hasComputers: Boolean(v.hasComputers) }
}

export async function createUser({ name, email, role, password, courses = [] }) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    // Check if user already exists
    const [existingUsers] = await connection.execute(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [email]
    )

    if (existingUsers.length > 0) {
      return {
        success: false,
        error: 'Email already registered',
      }
    }

    const userId = randomUUID().substring(0, 32)
  const verificationToken = randomUUID()
  const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const isVerified = role !== 'Student' ? 1 : 0

    await connection.execute(
      'INSERT INTO users (id, name, email, role, password, is_verified, verification_token, verification_token_expires) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [userId, name, email, role, password, isVerified, verificationToken, verificationExpires]
    )

    if (role === 'Lecturer') {
      await connection.execute('DELETE FROM courses WHERE lecturer_id = ?', [userId])
      await connection.execute('DELETE FROM course_students WHERE user_id = ?', [userId])

      const selectedCourses = Array.isArray(courses)
        ? [...new Set(courses.map((courseId) => String(courseId).trim()).filter(Boolean))]
        : []

      for (const courseId of selectedCourses) {
        await connection.execute('UPDATE courses SET lecturer_id = ? WHERE id = ?', [userId, courseId])
        await connection.execute('INSERT IGNORE INTO course_students (course_id, user_id) VALUES (?, ?)', [courseId, userId])
      }
    }

    await connection.commit()

    return {
      success: true,
      userId,
      verificationToken: role === 'Student' ? verificationToken : null,
      user: {
        id: userId,
        name,
        email,
        role,
      },
    }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    await connection.release()
  }
}

export async function listUsers() {
  const activePool = await getPool()
  const [users] = await activePool.query(
    'SELECT id, name, email, role, password, is_verified AS isVerified, email_notif AS emailNotif, in_app_notif AS inAppNotif, compact_mode AS compact FROM users ORDER BY name'
  )

  const [courseRows] = await activePool.query('SELECT user_id AS userId, course_id AS courseId FROM course_students')
  const coursesByUser = new Map()
  for (const row of courseRows) {
    const list = coursesByUser.get(row.userId) || []
    list.push(row.courseId)
    coursesByUser.set(row.userId, list)
  }

  return users.map((user) => ({
    ...user,
    isVerified: Boolean(user.isVerified),
    emailNotif: Boolean(user.emailNotif),
    inAppNotif: Boolean(user.inAppNotif),
    compact: Boolean(user.compact),
    settings: {
      emailNotif: Boolean(user.emailNotif),
      inAppNotif: Boolean(user.inAppNotif),
      compact: Boolean(user.compact),
    },
    courses: coursesByUser.get(user.id) || [],
  }))
}

export async function updateUserById(userId, updates) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    const [rows] = await connection.execute('SELECT id, role FROM users WHERE id = ? LIMIT 1', [userId])
    if (rows.length === 0) {
      return { success: false, error: 'User not found' }
    }

    const currentRole = rows[0].role

    const fields = []
    const values = []

    if (typeof updates.name === 'string' && updates.name.trim()) {
      fields.push('name = ?')
      values.push(updates.name.trim())
    }

    if (typeof updates.email === 'string' && updates.email.trim()) {
      fields.push('email = ?')
      values.push(updates.email.trim().toLowerCase())
    }

    if (typeof updates.role === 'string' && updates.role.trim()) {
      fields.push('role = ?')
      values.push(updates.role)
    }

    if (typeof updates.password === 'string' && updates.password.trim()) {
      fields.push('password = ?')
      values.push(updates.password)
    }

    if (typeof updates.isVerified === 'boolean') {
      fields.push('is_verified = ?')
      values.push(updates.isVerified ? 1 : 0)
    }

    if (fields.length === 0 && updates.courses === undefined) {
      await connection.rollback()
      return { success: false, error: 'No valid fields to update' }
    }

    if (fields.length > 0) {
      values.push(userId)
      await connection.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values)
    }

    const nextRole = typeof updates.role === 'string' && updates.role.trim() ? updates.role : currentRole

    if (nextRole === 'Lecturer' && updates.courses !== undefined) {
      const selectedCourses = Array.isArray(updates.courses)
        ? [...new Set(updates.courses.map((courseId) => String(courseId).trim()).filter(Boolean))]
        : []

      await connection.execute('UPDATE courses SET lecturer_id = NULL WHERE lecturer_id = ?', [userId])
      await connection.execute('DELETE FROM course_students WHERE user_id = ?', [userId])

      for (const courseId of selectedCourses) {
        await connection.execute('UPDATE courses SET lecturer_id = ? WHERE id = ?', [userId, courseId])
        await connection.execute('INSERT IGNORE INTO course_students (course_id, user_id) VALUES (?, ?)', [courseId, userId])
      }
    }

    if (nextRole !== 'Lecturer' && currentRole === 'Lecturer') {
      await connection.execute('UPDATE courses SET lecturer_id = NULL WHERE lecturer_id = ?', [userId])
      await connection.execute('DELETE FROM course_students WHERE user_id = ?', [userId])
    }

    await connection.commit()
    return { success: true }
  } catch (error) {
    await connection.rollback()
    return { success: false, error: error.message }
  } finally {
    await connection.release()
  }
}

export async function deleteUserById(userId) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    const [rows] = await connection.execute('SELECT id, role FROM users WHERE id = ? LIMIT 1', [userId])
    if (rows.length === 0) {
      return { success: false, error: 'User not found' }
    }

    await connection.execute('UPDATE courses SET lecturer_id = NULL WHERE lecturer_id = ?', [userId])
    await connection.execute('DELETE FROM course_students WHERE user_id = ?', [userId])
    await connection.execute('DELETE FROM notification_reads WHERE user_id = ?', [userId])
    await connection.execute('DELETE FROM notifications WHERE from_user_id = ? OR to_user_id = ?', [userId, userId])
    await connection.execute('DELETE FROM allocations WHERE lecturer_id = ? OR created_by = ?', [userId, userId])
    await connection.execute('DELETE FROM logs WHERE actor_user_id = ?', [userId]).catch(() => {})
    await connection.execute('DELETE FROM users WHERE id = ?', [userId])

    await connection.commit()
    return { success: true }
  } catch (error) {
    await connection.rollback()
    return { success: false, error: error.message }
  } finally {
    await connection.release()
  }
}

export async function verifyEmailToken(token) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    const [rows] = await connection.execute(
      'SELECT id, email FROM users WHERE verification_token = ? AND verification_token_expires > NOW() LIMIT 1',
      [token]
    )

    if (rows.length === 0) {
      return { ok: false, error: 'Invalid or expired verification link' }
    }

    const user = rows[0]
    await connection.execute(
      'UPDATE users SET is_verified = 1, verification_token = NULL, verification_token_expires = NULL WHERE id = ?',
      [user.id]
    )

    return { ok: true, email: user.email, message: 'Email verified! You can now log in.' }
  } catch (error) {
    return { ok: false, error: error.message }
  } finally {
    await connection.release()
  }
}

export async function generatePasswordResetToken(email) {

  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    // Check if user exists
    const [users] = await connection.execute(
      'SELECT id, name FROM users WHERE email = ? LIMIT 1',
      [email]
    )

    if (users.length === 0) {
      return {
        success: false,
        error: 'User not found',
      }
    }

    const user = users[0]
    const resetToken = randomUUID().substring(0, 32)
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours

    // Store reset token
    await connection.execute(
      'UPDATE users SET reset_token = ?, reset_token_expires = ? WHERE id = ?',
      [resetToken, expiresAt, user.id]
    ).catch(() => {
      // Columns might not exist yet
    })

    await connection.commit()

    return {
      success: true,
      user,
      resetToken,
    }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    await connection.release()
  }
}

export async function resetUserPassword(resetToken, newPassword) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    // Find user with valid reset token
    const [users] = await connection.execute(
      'SELECT id, reset_token_expires FROM users WHERE reset_token = ? LIMIT 1',
      [resetToken]
    ).catch(async () => {
      throw new Error('Password reset functionality not configured')
    })

    if (users.length === 0) {
      return {
        success: false,
        error: 'Invalid or expired reset token',
      }
    }

    const user = users[0]

    // Check if token is expired
    if (new Date() > new Date(user.reset_token_expires)) {
      return {
        success: false,
        error: 'Reset token has expired',
      }
    }

    // Update password and clear reset token
    await connection.execute(
      'UPDATE users SET password = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ?',
      [newPassword, user.id]
    )

    await connection.commit()

    return {
      success: true,
      message: 'Password reset successfully',
    }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    await connection.release()
  }
}

// ──── FACULTY MANAGEMENT ────

export async function createFaculty({ abbreviation, name }) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    const abbr = String(abbreviation || '').trim().toUpperCase()
    const facultyName = String(name || '').trim()

    if (!abbr || !facultyName) {
      await connection.rollback()
      return { success: false, error: 'Faculty abbreviation and name are required' }
    }

    // Check unique abbreviation
    const [existingAbbr] = await connection.execute('SELECT id FROM faculties WHERE code = ? LIMIT 1', [abbr])
    if (existingAbbr.length > 0) {
      await connection.rollback()
      return { success: false, error: 'Faculty abbreviation already exists' }
    }

    // Check unique name
    const [existingName] = await connection.execute('SELECT id FROM faculties WHERE name = ? LIMIT 1', [facultyName])
    if (existingName.length > 0) {
      await connection.rollback()
      return { success: false, error: 'Faculty name already exists' }
    }

    const id = randomUUID().substring(0, 32)
    await connection.execute(
      'INSERT INTO faculties (id, code, name, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())',
      [id, abbr, facultyName]
    )

    await connection.commit()

    return {
      success: true,
      faculty: {
        id,
        abbreviation: abbr,
        name: facultyName,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    await connection.release()
  }
}

export async function updateFacultyById(facultyId, { abbreviation, name }) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    const abbr = abbreviation ? String(abbreviation).trim().toUpperCase() : null
    const facultyName = name ? String(name).trim() : null

    // Check if faculty exists
    const [existing] = await connection.execute('SELECT id, code, name FROM faculties WHERE id = ? LIMIT 1', [facultyId])
    if (existing.length === 0) {
      await connection.rollback()
      return { success: false, error: 'Faculty not found' }
    }

    const current = existing[0]

    // Validate and check unique constraints
    if (abbr && abbr !== current.code) {
      const [abbrCheck] = await connection.execute('SELECT id FROM faculties WHERE code = ? AND id != ? LIMIT 1', [abbr, facultyId])
      if (abbrCheck.length > 0) {
        await connection.rollback()
        return { success: false, error: 'Faculty abbreviation already exists' }
      }
    }

    if (facultyName && facultyName !== current.name) {
      const [nameCheck] = await connection.execute('SELECT id FROM faculties WHERE name = ? AND id != ? LIMIT 1', [facultyName, facultyId])
      if (nameCheck.length > 0) {
        await connection.rollback()
        return { success: false, error: 'Faculty name already exists' }
      }
    }

    const updateAbbr = abbr || current.code
    const updateName = facultyName || current.name

    await connection.execute(
      'UPDATE faculties SET code = ?, name = ?, updated_at = NOW() WHERE id = ?',
      [updateAbbr, updateName, facultyId]
    )

    await connection.commit()

    return {
      success: true,
      faculty: {
        id: facultyId,
        abbreviation: updateAbbr,
        name: updateName,
        updatedAt: new Date().toISOString(),
      },
    }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    await connection.release()
  }
}

export async function deleteFacultyById(facultyId) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    // Check if faculty exists
    const [existing] = await connection.execute('SELECT id FROM faculties WHERE id = ? LIMIT 1', [facultyId])
    if (existing.length === 0) {
      await connection.rollback()
      return { success: false, error: 'Faculty not found' }
    }

    // Check if faculty has courses
    const [courses] = await connection.execute('SELECT COUNT(*) as count FROM courses WHERE faculty_id = ?', [facultyId])
    if (courses[0].count > 0) {
      await connection.rollback()
      return { success: false, error: 'Cannot delete faculty with associated courses' }
    }

    await connection.execute('DELETE FROM faculties WHERE id = ?', [facultyId])
    await connection.commit()

    return { success: true }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    await connection.release()
  }
}

export async function listFaculties() {
  const activePool = await getPool()
  const [faculties] = await activePool.query('SELECT id, code AS abbreviation, name, DATE_FORMAT(created_at, "%Y-%m-%d %H:%i:%s") AS createdAt, DATE_FORMAT(updated_at, "%Y-%m-%d %H:%i:%s") AS updatedAt FROM faculties ORDER BY name')
  return faculties
}

// ──── ACADEMIC COURSE MANAGEMENT ────

export async function createAcademicCourse({ facultyId, name, durationYears }) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    const courseName = String(name || '').trim()
    const years = Number.parseInt(durationYears, 10)

    if (!facultyId || !courseName || !Number.isFinite(years) || years <= 0) {
      await connection.rollback()
      return { success: false, error: 'Faculty, course name, and duration are required' }
    }

    // Check if faculty exists
    const [faculty] = await connection.execute('SELECT id FROM faculties WHERE id = ? LIMIT 1', [facultyId])
    if (faculty.length === 0) {
      await connection.rollback()
      return { success: false, error: 'Faculty not found' }
    }

    // Check unique name within faculty
    const [existing] = await connection.execute(
      'SELECT id FROM academic_courses WHERE faculty_id = ? AND name = ? LIMIT 1',
      [facultyId, courseName]
    )
    if (existing.length > 0) {
      await connection.rollback()
      return { success: false, error: 'Course name already exists for this faculty' }
    }

    const id = randomUUID().substring(0, 32)
    await connection.execute(
      'INSERT INTO academic_courses (id, faculty_id, name, duration_years, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())',
      [id, facultyId, courseName, years]
    )

    await connection.commit()

    return {
      success: true,
      course: {
        id,
        facultyId,
        name: courseName,
        durationYears: years,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    await connection.release()
  }
}

export async function updateAcademicCourseById(courseId, { name, durationYears }) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    const courseName = name ? String(name).trim() : null
    const years = durationYears ? Number.parseInt(durationYears, 10) : null

    // Check if course exists
    const [existing] = await connection.execute('SELECT id, faculty_id, name, duration_years FROM academic_courses WHERE id = ? LIMIT 1', [courseId])
    if (existing.length === 0) {
      await connection.rollback()
      return { success: false, error: 'Course not found' }
    }

    const current = existing[0]
    const updateName = courseName || current.name
    const updateYears = years || current.duration_years

    if (courseName && courseName !== current.name) {
      const [check] = await connection.execute(
        'SELECT id FROM academic_courses WHERE faculty_id = ? AND name = ? AND id != ? LIMIT 1',
        [current.faculty_id, courseName, courseId]
      )
      if (check.length > 0) {
        await connection.rollback()
        return { success: false, error: 'Course name already exists for this faculty' }
      }
    }

    await connection.execute(
      'UPDATE academic_courses SET name = ?, duration_years = ?, updated_at = NOW() WHERE id = ?',
      [updateName, updateYears, courseId]
    )

    await connection.commit()

    return {
      success: true,
      course: {
        id: courseId,
        facultyId: current.faculty_id,
        name: updateName,
        durationYears: updateYears,
        updatedAt: new Date().toISOString(),
      },
    }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    await connection.release()
  }
}

export async function deleteAcademicCourseById(courseId) {
  const activePool = await getPool()
  const connection = await activePool.getConnection()

  try {
    await connection.beginTransaction()

    // Check if course exists
    const [existing] = await connection.execute('SELECT id FROM academic_courses WHERE id = ? LIMIT 1', [courseId])
    if (existing.length === 0) {
      await connection.rollback()
      return { success: false, error: 'Course not found' }
    }

    // Check if course has modules
    const [modules] = await connection.execute('SELECT COUNT(*) as count FROM courses WHERE academic_course_id = ?', [courseId])
    if (modules[0].count > 0) {
      await connection.rollback()
      return { success: false, error: 'Cannot delete course with associated modules' }
    }

    await connection.execute('DELETE FROM academic_courses WHERE id = ?', [courseId])
    await connection.commit()

    return { success: true }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    await connection.release()
  }
}

export async function listAcademicCoursesByFaculty(facultyId) {
  const activePool = await getPool()
  const [courses] = await activePool.query(
    'SELECT id, faculty_id AS facultyId, name, duration_years AS durationYears, DATE_FORMAT(created_at, "%Y-%m-%d %H:%i:%s") AS createdAt, DATE_FORMAT(updated_at, "%Y-%m-%d %H:%i:%s") AS updatedAt FROM academic_courses WHERE faculty_id = ? ORDER BY name',
    [facultyId]
  )
  return courses
}

export async function listAllAcademicCourses() {
  const activePool = await getPool()
  const [courses] = await activePool.query(
    'SELECT id, faculty_id AS facultyId, name, duration_years AS durationYears, DATE_FORMAT(created_at, "%Y-%m-%d %H:%i:%s") AS createdAt, DATE_FORMAT(updated_at, "%Y-%m-%d %H:%i:%s") AS updatedAt FROM academic_courses ORDER BY name'
  )
  return courses
}
