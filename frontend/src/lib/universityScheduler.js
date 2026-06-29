const DEFAULT_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const DEFAULT_SLOTS = [
  { label: '08:00', end: '09:00' },
  { label: '09:00', end: '10:00' },
  { label: '10:00', end: '11:00' },
  { label: '11:00', end: '12:00' },
  { label: '12:00', end: '13:00' },
  { label: '13:00', end: '14:00' },
  { label: '14:00', end: '15:00' },
  { label: '15:00', end: '16:00' },
  { label: '16:00', end: '17:00' },
]

const THEORY_TYPES = new Set(['Lecture Hall', 'Classroom'])
const PRACTICAL_TYPES = new Set(['Computer Lab', 'Science Lab', 'Specialized Room', 'Lab'])

const normalizeText = (value) => String(value || '').trim().toLowerCase()
const normalizeList = (value) => (Array.isArray(value) ? value : [value]).flat().map((entry) => String(entry || '').trim()).filter(Boolean)
const toNumber = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}
const toMin = (value) => {
  const parts = String(value || '00:00').split(':')
  if (parts.length !== 2) return Number.NaN
  const hours = Number(parts[0])
  const minutes = Number(parts[1])
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return Number.NaN
  return hours * 60 + minutes
}
const overlaps = (aStart, aEnd, bStart, bEnd) => {
  const a0 = toMin(aStart)
  const a1 = toMin(aEnd)
  const b0 = toMin(bStart)
  const b1 = toMin(bEnd)
  if (![a0, a1, b0, b1].every(Number.isFinite)) return false
  return a0 < b1 && b0 < a1
}
const randomJitter = () => Math.random() * 6 - 3
const randomInt = (max) => (max > 0 ? Math.floor(Math.random() * max) : 0)
const shuffleArray = (items) => {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1)
    ;[copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]]
  }
  return copy
}
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const uniq = (items) => [...new Set(items)]

function normalizeFaculty(value) {
  return normalizeText(value)
}

function getCourseFaculty(course) {
  return course?.facultyId || course?.faculty || course?.facultyName || ''
}

function getVenueType(venue) {
  const rawType = normalizeText(venue?.type)
  if (!rawType) {
    if (venue?.hasComputers) return 'Computer Lab'
    if (venue?.hasScienceEquipment) return 'Science Lab'
    return 'Classroom'
  }
  if (rawType.includes('lecture')) return 'Lecture Hall'
  if (rawType.includes('computer')) return 'Computer Lab'
  if (rawType.includes('science')) return 'Science Lab'
  if (rawType.includes('lab')) {
    if (venue?.hasComputers) return 'Computer Lab'
    if (venue?.hasScienceEquipment) return 'Science Lab'
    return 'Specialized Room'
  }
  if (rawType.includes('class')) return 'Classroom'
  return venue?.hasComputers ? 'Computer Lab' : 'Specialized Room'
}

function getVenueBuilding(venue) {
  return venue?.building || venue?.block || venue?.location || venue?.campus || ''
}

function getVenueEquipment(venue) {
  return {
    computers: Boolean(venue?.hasComputers || venue?.computers),
    projector: Boolean(venue?.hasProjector || venue?.projector),
    smartScreen: Boolean(venue?.hasSmartScreen || venue?.smartScreen),
    scienceLab: Boolean(venue?.hasScienceEquipment || venue?.scienceLab || normalizeText(venue?.type).includes('science')),
  }
}

function normalizeRanges(values) {
  return normalizeList(values)
    .map((entry) => String(entry).trim())
    .map((entry) => {
      const match = entry.match(/(\d{1,2}:\d{2}).*?(\d{1,2}:\d{2})/)
      if (match) return { start: match[1], end: match[2] }
      if (entry.includes('-')) {
        const parts = entry.split('-').map((part) => part.trim())
        if (parts.length >= 2) return { start: parts[0], end: parts[1] }
      }
      return null
    })
    .filter(Boolean)
}

function getLecturerPreferences(lecturer) {
  const prefs = lecturer?.preferences || lecturer?.schedulePreferences || lecturer?.availability || {}
  return {
    preferredTimes: normalizeRanges(prefs.preferredTimes || prefs.preferredTimeRanges || prefs.preferredHours),
    unavailableTimes: normalizeRanges(prefs.unavailableTimes || prefs.unavailable),
    breakPeriods: normalizeRanges(prefs.breakPeriods || prefs.breaks),
    preferredBuildings: normalizeList(prefs.preferredBuildings || prefs.buildings),
    maxSessionsPerDay: clamp(toNumber(prefs.maxSessionsPerDay, 4), 1, 10),
  }
}

function getGroupSize(course, group, groupCount) {
  if (group && Number(group.size) > 0) return Number(group.size)
  if (group && Number(group.groupSize) > 0) return Number(group.groupSize)
  if (Number(course?.groupSize) > 0 && groupCount > 1) {
    return Math.max(1, Math.ceil(Number(course.groupSize) / groupCount))
  }
  if (Number(course?.totalStudents) > 0 && groupCount > 1) {
    return Math.max(1, Math.ceil(Number(course.totalStudents) / groupCount))
  }
  return Math.max(1, Number(course?.groupSize || course?.totalStudents || 1))
}

function getModuleGroups(course, lecturers) {
  const assignedGroups = Array.isArray(course?.groups) ? course.groups.filter(Boolean) : []
  const lecturerForCourse = resolveLecturerForCourse(course, lecturers)

  if (assignedGroups.length > 0) {
    return assignedGroups.map((group, index) => ({
      id: group.id || `${course.id}-g${index + 1}`,
      groupName: group.groupName || `Group ${index + 1}`,
      lecturerId: group.lecturerId || lecturerForCourse?.id || null,
      size: getGroupSize(course, group, assignedGroups.length),
    }))
  }

  const fallbackCount = Math.max(1, toNumber(course?.numGroups, 1))
  return Array.from({ length: fallbackCount }, (_, index) => ({
    id: `${course.id}-g${index + 1}`,
    groupName: `Group ${index + 1}`,
    lecturerId: lecturerForCourse?.id || null,
    size: getGroupSize(course, null, fallbackCount),
  }))
}

function resolveLecturerForCourse(course, lecturers) {
  const courseId = normalizeText(course?.id)
  const courseCode = normalizeText(course?.code)
  const byCourse = (lecturers || []).find((lecturer) => {
    const entries = normalizeList(lecturer?.courses).map(normalizeText)
    return entries.includes(courseId) || entries.includes(courseCode)
  })
  if (byCourse) return byCourse
  const byGroup = (lecturers || []).find((lecturer) => (course?.groups || []).some((group) => group.lecturerId === lecturer.id))
  return byGroup || (lecturers || [])[0] || null
}

function courseSessionModes(course) {
  const types = course?.types || {}
  const practical = Boolean(types.practical ?? course?.requiresLab)
  const theory = Boolean(types.theory ?? !course?.requiresLab)
  return { practical, theory }
}

function buildDurationPlan(hours) {
  const totalHours = Math.max(1, toNumber(hours, 1))
  const plan = []
  let remaining = totalHours
  while (remaining > 0) {
    if (remaining === 3) {
      plan.push(2, 1)
      remaining = 0
    } else if (remaining >= 2) {
      plan.push(2)
      remaining -= 2
    } else {
      plan.push(1)
      remaining -= 1
    }
  }
  return plan
}

function validateModuleHours(sessions, allocations) {
  const expectedHoursByModuleGroup = new Map()
  const expectedSessionsByModuleGroup = new Map()
  const actualHoursByModuleGroup = new Map()
  const actualSessionsByModuleGroup = new Map()
  const sessionInfoByModuleGroup = new Map()

  const addToMap = (map, key, value) => {
    map.set(key, (map.get(key) || 0) + value)
  }

  for (const session of sessions) {
    const groupIds = uniq([session.groupId, ...(Array.isArray(session.groupIds) ? session.groupIds : [])].filter(Boolean).map((entry) => String(entry)))
    for (const groupId of groupIds) {
      const key = `${session.courseId}::${groupId}`
      if (!sessionInfoByModuleGroup.has(key)) {
        sessionInfoByModuleGroup.set(key, {
          courseId: session.courseId,
          courseCode: session.courseCode || session.courseId,
          courseName: session.courseName || session.courseCode || session.courseId,
          groupId,
          groupName: Array.isArray(session.groupNames) && session.groupNames.length
            ? session.groupNames.find((name, index) => String(groupIds[index]) === groupId) || session.groupName || groupId
            : session.groupName || groupId,
        })
      }
      addToMap(expectedHoursByModuleGroup, key, Math.max(1, Number(session.durationHours || 1)))
      addToMap(expectedSessionsByModuleGroup, key, 1)
    }
  }

  for (const allocation of allocations.filter((entry) => entry.generatedBy === 'auto')) {
    const groupIds = uniq(getAllocationGroupKeys(allocation))
    for (const groupId of groupIds) {
      const key = `${allocation.courseId}::${groupId}`
      addToMap(actualHoursByModuleGroup, key, Math.max(1, Number(allocation.durationHours || 1)))
      addToMap(actualSessionsByModuleGroup, key, 1)
    }
  }

  const problems = []
  for (const [key, expectedHours] of expectedHoursByModuleGroup.entries()) {
    const expectedSessions = expectedSessionsByModuleGroup.get(key) || 0
    const actualHours = actualHoursByModuleGroup.get(key) || 0
    const actualSessions = actualSessionsByModuleGroup.get(key) || 0
    if (actualHours !== expectedHours || actualSessions !== expectedSessions) {
      const [courseId, groupId] = key.split('::')
      const info = sessionInfoByModuleGroup.get(key) || { courseId, groupId, courseCode: courseId, courseName: courseId, groupName: groupId }
      problems.push({
        courseId,
        courseCode: info.courseCode,
        courseName: info.courseName,
        groupId,
        groupName: info.groupName,
        expectedHours,
        actualHours,
        expectedSessions,
        actualSessions,
      })
    }
  }

  return problems
}

function deriveRequirements(course, sessionType) {
  const text = `${course?.code || ''} ${course?.name || ''}`.toLowerCase()
  const explicit = course?.requirements || {}
  const requiresComputers = Boolean(
    explicit.computers
    || course?.requiresComputers
    || /computer|software|program|oop|aop|dtp|ict|database|web/.test(text)
  )
  const requiresScienceLab = Boolean(
    explicit.scienceLab
    || course?.requiresScienceLab
    || (/science|chem|bio|phy/.test(text) && !requiresComputers)
  )
  const requiresProjector = Boolean(explicit.projector || course?.requiresProjector || sessionType === 'Theory')
  const allowedVenueTypes = sessionType === 'Practical'
    ? (requiresScienceLab ? ['Science Lab', 'Specialized Room'] : requiresComputers ? ['Computer Lab', 'Specialized Room'] : ['Computer Lab', 'Science Lab', 'Specialized Room'])
    : ['Lecture Hall', 'Classroom']

  return {
    requiresComputers,
    requiresScienceLab,
    requiresProjector,
    allowedVenueTypes,
    allowFallback: Boolean(course?.allowsLabFallback),
  }
}

function buildTimeSlotKey(date, slotIndex, blockLength = 1) {
  return `${date}::${slotIndex}::${blockLength}`
}

function normalizeSlotWindow(slots, startIndex, blockLength) {
  const start = slots[startIndex]
  const end = slots[startIndex + blockLength - 1]
  return {
    startTime: start.label,
    endTime: end.end,
  }
}

function getAllocationGroupKeys(allocation) {
  const ids = [allocation?.groupId, ...(Array.isArray(allocation?.groupIds) ? allocation.groupIds : [])]
  return uniq(ids.filter(Boolean).map((entry) => String(entry)))
}

function getAllocationGroupNames(allocation) {
  const names = [allocation?.groupName, ...(Array.isArray(allocation?.groupNames) ? allocation.groupNames : [])]
  return uniq(names.filter(Boolean).map((entry) => String(entry)))
}

function sameKey(a, b) {
  return String(a || '').toLowerCase() === String(b || '').toLowerCase()
}

class UniversityTimetableScheduler {
  constructor(config = {}) {
    this.days = config.days || DEFAULT_DAYS
    this.slots = config.slots || DEFAULT_SLOTS
    this.courses = Array.isArray(config.courses) ? config.courses : []
    this.venues = Array.isArray(config.venues) ? config.venues : []
    this.lecturers = Array.isArray(config.lecturers) ? config.lecturers : []
    this.baseAllocations = Array.isArray(config.baseAllocations) ? config.baseAllocations : []
    this.selectedFaculty = config.selectedFaculty || ''
    this.selectedYearOfStudy = config.selectedYearOfStudy || ''
    this.selectedSemesterType = config.selectedSemesterType || ''
    this.onProgress = typeof config.onProgress === 'function' ? config.onProgress : null
    this.traceMode = Boolean(config.traceMode || config.debugTrace)
    this.traceLimit = Math.max(0, toNumber(config.traceLimit, 2000))

    this.state = {
      allocations: [],
      failedSessions: [],
      warnings: [],
      metrics: null,
      occupied: {
        venue: new Map(),
        lecturer: new Map(),
        group: new Map(),
      },
      allocationsByDate: new Map(),
      allocationsByCourse: new Map(),
      allocationsByLecturer: new Map(),
      allocationsByGroup: new Map(),
      occupancyCountsByDay: new Map(),
      lecturerDayCounts: new Map(),
      groupDayCounts: new Map(),
      groupModuleDayCounts: new Map(),
      venueDayCounts: new Map(),
      priorityMap: new Map(),
      candidateCache: new Map(),
      traceLog: [],
    }
  }

  emitProgress(phase, message) {
    if (this.onProgress) this.onProgress({ phase, message })
  }

  trace(type, payload = {}) {
    if (!this.traceMode) return
    const entry = { type, ...payload }
    if (this.state.traceLog.length < this.traceLimit) {
      this.state.traceLog.push(entry)
    }
  }

  buildSessions() {
    this.emitProgress('session-building', 'Building session blueprints')
    const sessions = []

    for (const course of this.courses) {
      // Create sessions per-group so every group receives the full module hours independently
      const modes = courseSessionModes(course)
      const groups = getModuleGroups(course, this.lecturers)
      const durations = buildDurationPlan(course?.weeklyHours || 1)
      const lecturer = resolveLecturerForCourse(course, this.lecturers)
      const courseSemesterType = String(course?.semesterType || '').trim().toUpperCase()

      // For modules that include practical and theory, ensure at least one practical block
      const sessionBlocks = durations.map((durationHours, idx) => ({ durationHours, sessionType: 'Theory', index: idx }))
      if (modes.practical && !modes.theory) {
        sessionBlocks.forEach((block) => { block.sessionType = 'Practical' })
      } else if (modes.practical && modes.theory && sessionBlocks.length > 0) {
        // prefer one practical block first
        sessionBlocks[0].sessionType = 'Practical'
      }

      for (const group of groups) {
        for (const block of sessionBlocks) {
          const requirements = deriveRequirements(course, block.sessionType)
          const sessionLecturerId = group.lecturerId || lecturer?.id || null
          const session = {
            key: `${course.id}:${group.id}:${block.sessionType}:${block.durationHours}:${block.index}`,
            course,
            courseId: course.id,
            courseCode: course.code,
            courseName: course.name,
            courseSemesterType,
            facultyId: getCourseFaculty(course),
            groupId: group.id,
            groupIds: [group.id],
            groupName: group.groupName,
            groupNames: [group.groupName],
            groupSize: Number(group.size || group.groupSize || 1),
            groupSizeTotal: Number(group.size || group.groupSize || 1),
            lecturerId: sessionLecturerId,
            lecturerPreferences: getLecturerPreferences(this.lecturers.find((entry) => entry.id === sessionLecturerId)) ,
            sessionType: block.sessionType,
            durationHours: block.durationHours,
            priority: {
              practical: block.sessionType === 'Practical' ? 1 : 0,
              duration: block.durationHours,
              groupSize: Number(group.size || group.groupSize || 1),
            },
            requirements,
          }
          sessions.push(session)
        }
      }
    }

    sessions.sort((a, b) => {
      if (a.priority.practical !== b.priority.practical) return b.priority.practical - a.priority.practical
      if (a.priority.duration !== b.priority.duration) return b.priority.duration - a.priority.duration
      if (a.priority.groupSize !== b.priority.groupSize) return b.priority.groupSize - a.priority.groupSize
      return a.courseCode.localeCompare(b.courseCode)
    })

    sessions.forEach((session, index) => {
      this.state.priorityMap.set(session.key, index)
    })

    this.trace('sessions-built', { count: sessions.length })

    return sessions
  }

  buildVenueIndex() {
    this.emitProgress('constraint-filtering', 'Preparing venue indexes')
    return this.venues.map((venue) => ({
      ...venue,
      _type: getVenueType(venue),
      _building: getVenueBuilding(venue),
      _equipment: getVenueEquipment(venue),
    }))
  }

  normalizeVenueFilter(venue, session) {
    if (!venue) return false
    if (session.sessionType === 'Theory') {
      if (!THEORY_TYPES.has(venue._type)) return session.requirements.allowFallback
      return true
    }
    if (session.requirements.allowedVenueTypes.includes(venue._type)) return true
    if (session.requirements.allowFallback && PRACTICAL_TYPES.has(venue._type)) return true
    return false
  }

  venueMeetsEquipmentRequirements(venue, session) {
    if (!venue) return false
    if (session.sessionType === 'Theory') {
      return !session.requirements.requiresComputers || venue._equipment.projector || venue._equipment.smartScreen || venue._type === 'Lecture Hall' || venue._type === 'Classroom'
    }
    if (session.requirements.requiresScienceLab) return venue._equipment.scienceLab || venue._type === 'Science Lab'
    if (session.requirements.requiresComputers) return venue._equipment.computers || venue._type === 'Computer Lab'
    return venue._type !== 'Lecture Hall'
  }

  getBusySet(map, key) {
    const normalizedKey = String(key || '')
    if (!map.has(normalizedKey)) map.set(normalizedKey, new Set())
    return map.get(normalizedKey)
  }

  setAllocationIndexes(allocation, add = true) {
    const slotKeys = this.getAllocationSlotKeys(allocation)
    const venueSet = this.getBusySet(this.state.occupied.venue, allocation.venueId)
    const lecturerSet = allocation.lecturerId ? this.getBusySet(this.state.occupied.lecturer, allocation.lecturerId) : null
    const groupKeys = getAllocationGroupKeys(allocation)
    const groupSets = groupKeys.map((groupId) => this.getBusySet(this.state.occupied.group, groupId))
    const date = allocation.date

    for (const slotKey of slotKeys) {
      if (add) {
        venueSet.add(slotKey)
        if (lecturerSet) lecturerSet.add(slotKey)
        groupSets.forEach((set) => set.add(slotKey))
      } else {
        venueSet.delete(slotKey)
        if (lecturerSet) lecturerSet.delete(slotKey)
        groupSets.forEach((set) => set.delete(slotKey))
      }
    }

    if (add) {
      this.state.allocationsByDate.set(date, [...(this.state.allocationsByDate.get(date) || []), allocation])
      this.state.allocationsByCourse.set(allocation.courseId, [...(this.state.allocationsByCourse.get(allocation.courseId) || []), allocation])
      if (allocation.lecturerId) {
        this.state.allocationsByLecturer.set(allocation.lecturerId, [...(this.state.allocationsByLecturer.get(allocation.lecturerId) || []), allocation])
      }
      for (const groupId of groupKeys) {
        this.state.allocationsByGroup.set(groupId, [...(this.state.allocationsByGroup.get(groupId) || []), allocation])
      }
      this.bumpDayCounts(allocation, 1)
    } else {
      this.state.allocationsByDate.set(date, (this.state.allocationsByDate.get(date) || []).filter((entry) => entry.id !== allocation.id))
      this.state.allocationsByCourse.set(allocation.courseId, (this.state.allocationsByCourse.get(allocation.courseId) || []).filter((entry) => entry.id !== allocation.id))
      if (allocation.lecturerId) {
        this.state.allocationsByLecturer.set(allocation.lecturerId, (this.state.allocationsByLecturer.get(allocation.lecturerId) || []).filter((entry) => entry.id !== allocation.id))
      }
      for (const groupId of groupKeys) {
        this.state.allocationsByGroup.set(groupId, (this.state.allocationsByGroup.get(groupId) || []).filter((entry) => entry.id !== allocation.id))
      }
      this.bumpDayCounts(allocation, -1)
    }
  }

  bumpDayCounts(allocation, delta) {
    const dayKey = `${allocation.date}`
    const dayCount = this.state.occupancyCountsByDay.get(dayKey) || 0
    this.state.occupancyCountsByDay.set(dayKey, Math.max(0, dayCount + delta))

    if (allocation.lecturerId) {
      const lecturerDayKey = `${allocation.lecturerId}::${dayKey}`
      this.state.lecturerDayCounts.set(lecturerDayKey, Math.max(0, (this.state.lecturerDayCounts.get(lecturerDayKey) || 0) + delta))
    }
    for (const groupId of getAllocationGroupKeys(allocation)) {
      const groupDayKey = `${groupId}::${dayKey}`
      this.state.groupDayCounts.set(groupDayKey, Math.max(0, (this.state.groupDayCounts.get(groupDayKey) || 0) + delta))
      const moduleDayKey = `${groupId}::${allocation.courseId}::${dayKey}`
      this.state.groupModuleDayCounts.set(moduleDayKey, Math.max(0, (this.state.groupModuleDayCounts.get(moduleDayKey) || 0) + delta))
    }
    const venueDayKey = `${allocation.venueId}::${dayKey}`
    this.state.venueDayCounts.set(venueDayKey, Math.max(0, (this.state.venueDayCounts.get(venueDayKey) || 0) + delta))
  }

  ingestBaseAllocations() {
    for (const allocation of this.baseAllocations) {
      this.setAllocationIndexes(allocation, true)
    }
  }

  preGenerationAnalysis() {
    const warnings = []
    if (!Array.isArray(this.courses) || this.courses.length === 0) warnings.push('No modules/courses provided')
    if (!Array.isArray(this.venues) || this.venues.length === 0) warnings.push('No venues provided')
    if (!Array.isArray(this.days) || this.days.length === 0) warnings.push('No days defined')
    if (!Array.isArray(this.slots) || this.slots.length === 0) warnings.push('No time slots defined')
    for (const course of this.courses || []) {
      if (!course.weeklyHours) warnings.push(`Course ${course.code || course.id} missing weeklyHours`)
      if (!course.types && !course.requiresLab && !course.requiresLab === false) {
        // not a strict failure; log if no type info
      }
    }
    // Emit collected warnings but do not stop generation
    for (const w of warnings) this.state.warnings.push(w)
    return warnings
  }

  getAllocationSlotKeys(allocation) {
    const startIndex = this.slots.findIndex((slot) => slot.label === allocation.startTime)
    if (startIndex < 0) return []
    const blockLength = Math.max(1, Number(allocation.durationHours || 1))
    const keys = []
    for (let offset = 0; offset < blockLength; offset += 1) {
      keys.push(buildTimeSlotKey(allocation.date, startIndex + offset, blockLength))
    }
    return keys
  }

  isSlotOccupied(map, key, slotKeys) {
    const busy = this.getBusySet(map, key)
    return slotKeys.some((slotKey) => busy.has(slotKey))
  }

  candidateFitsHardConstraints(session, placement, venue) {
    const slotKeys = placement.slotKeys
    const groupKeys = placement.groupKeys
    const capacity = toNumber(venue.capacity, 0)
    const sharedAllocation = this.findSharedTheoryLectureAllocation(session, placement)
    if (capacity > 0 && placement.totalGroupSize > capacity) return false
    if (!this.normalizeVenueFilter(venue, session)) return false
    if (!this.venueMeetsEquipmentRequirements(venue, session)) return false
    if (this.isSlotOccupied(this.state.occupied.venue, venue.id, slotKeys) && !sharedAllocation) return false
    if (session.lecturerId && this.isSlotOccupied(this.state.occupied.lecturer, session.lecturerId, slotKeys) && !sharedAllocation) return false
    for (const groupId of groupKeys) {
      if (this.isSlotOccupied(this.state.occupied.group, groupId, slotKeys)) return false
      const dayKey = `${groupId}::${session.courseId}::${placement.date}`
      const existingCount = (this.state.groupModuleDayCounts.get(dayKey) || 0)
      if (existingCount > 0) return false
    }
    return true
  }

  findSharedTheoryLectureAllocation(session, placement) {
    if (!session || session.sessionType !== 'Theory') return null
    return this.state.allocations.find((allocation) => {
      if (!sameKey(allocation.courseId, session.courseId)) return false
      if (!sameKey(allocation.date, placement.date)) return false
      if (!sameKey(allocation.startTime, placement.startTime)) return false
      if (!sameKey(allocation.endTime, placement.endTime)) return false
      if (!sameKey(allocation.venueId, placement.venue.id)) return false
      if (!sameKey(allocation.sessionType, 'Theory')) return false
      if (allocation.lecturerId && session.lecturerId && !sameKey(allocation.lecturerId, session.lecturerId)) return false
      return true
    }) || null
  }

  explainCandidateRejection(session, placement, venue) {
    const slotKeys = placement.slotKeys
    const groupKeys = placement.groupKeys
    const capacity = toNumber(venue.capacity, 0)
    const sharedAllocation = this.findSharedTheoryLectureAllocation(session, placement)
    if (capacity > 0 && placement.totalGroupSize > capacity) return 'capacity exceeded'
    if (!this.normalizeVenueFilter(venue, session)) return 'invalid venue type'
    if (!this.venueMeetsEquipmentRequirements(venue, session)) return 'equipment mismatch'
    if (this.isSlotOccupied(this.state.occupied.venue, venue.id, slotKeys) && !sharedAllocation) return 'venue conflict'
    if (session.lecturerId && this.isSlotOccupied(this.state.occupied.lecturer, session.lecturerId, slotKeys) && !sharedAllocation) return 'lecturer conflict'
    for (const groupId of groupKeys) {
      if (this.isSlotOccupied(this.state.occupied.group, groupId, slotKeys)) return 'group conflict'
      const dayKey = `${groupId}::${session.courseId}::${placement.date}`
      const existingCount = (this.state.groupModuleDayCounts.get(dayKey) || 0)
      if (existingCount > 0) return 'same module already scheduled today'
    }
    return 'soft constraint or scoring miss'
  }

  // standardized failure reasons classification for reporting
  classifyFailure(session) {
    const reasons = new Set()
    
    // Check venue availability by type
    const venues = this.buildVenueIndex()
    const isPractical = session.sessionType === 'Practical'
    const sessionRequiresLab = isPractical || session.requiresLab
    
    let foundAnyVenue = false
    let foundCapable = false
    let foundCorrectType = false
    let foundCapacity = false
    let practicalVenuesAvailable = 0
    let theoryVenuesAvailable = 0
    
    for (const venue of venues) {
      const venueType = getVenueType(venue)
      const isPracticalVenue = PRACTICAL_TYPES.has(venueType)
      const isTheoryVenue = THEORY_TYPES.has(venueType)
      const capacity = toNumber(venue.capacity, 0)
      
      if (isPracticalVenue) practicalVenuesAvailable++
      if (isTheoryVenue) theoryVenuesAvailable++
      
      if (this.normalizeVenueFilter(venue, session)) {
        foundAnyVenue = true
        if (capacity >= toNumber(session.groupSize, 0)) {
          foundCapacity = true
          if (this.venueMeetsEquipmentRequirements(venue, session)) {
            foundCorrectType = true
            foundCapable = true
          }
        }
      }
    }
    
    if (!foundAnyVenue) {
      if (sessionRequiresLab && practicalVenuesAvailable === 0) {
        reasons.add('no_suitable_laboratory')
      } else if (!sessionRequiresLab && theoryVenuesAvailable === 0) {
        reasons.add('no_suitable_lecture_hall')
      } else {
        reasons.add('no_suitable_venue')
      }
    } else if (foundAnyVenue && !foundCapacity) {
      reasons.add('capacity_issue')
      if (sessionRequiresLab && practicalVenuesAvailable < 3) {
        reasons.add('practical_venue_shortage')
      } else if (!sessionRequiresLab && theoryVenuesAvailable < 3) {
        reasons.add('theory_venue_shortage')
      }
    } else if (foundCapacity && !foundCorrectType) {
      reasons.add('no_suitable_venue')
    }
    
    // lecturer availability
    if (session.lecturerId) {
      const weekDates = this.getWeekDates()
      let free = false
      for (const d of weekDates) {
        for (let si = 0; si < this.slots.length; si++) {
          const sk = buildTimeSlotKey(d, si, Math.max(1, Number(session.durationHours || 1)))
          if (!this.getBusySet(this.state.occupied.lecturer, session.lecturerId).has(sk)) { 
            free = true
            break 
          }
        }
        if (free) break
      }
      if (!free) {
        reasons.add('lecturer_conflict')
      }
    }
    
    // group availability
    const weekDates = this.getWeekDates()
    let groupHasFreeSlot = false
    for (const d of weekDates) {
      for (let si = 0; si < this.slots.length; si++) {
        const sk = buildTimeSlotKey(d, si, Math.max(1, Number(session.durationHours || 1)))
        if (!this.getBusySet(this.state.occupied.group, session.groupId).has(sk)) {
          groupHasFreeSlot = true
          break
        }
      }
      if (groupHasFreeSlot) break
    }
    if (!groupHasFreeSlot) {
      reasons.add('group_conflict')
    }
    
    return Array.from(reasons)
  }

  buildCandidatePlacements(session, options = {}) {
    const cacheKey = `${session.key}::${session.durationHours}`
    const cacheKeyWithOpts = `${cacheKey}::${JSON.stringify(options)}`
    if (this.state.candidateCache.has(cacheKeyWithOpts)) return this.state.candidateCache.get(cacheKeyWithOpts)

    const blockLength = Math.max(1, Math.min(2, Number(session.durationHours || 1)))
    const venuesAll = this.buildVenueIndex()
    const venues = shuffleArray(venuesAll.filter((venue) => {
      // apply venue type compatibility first (hard)
      const typeOk = this.normalizeVenueFilter(venue, session)
      if (!typeOk && !options.allowVenueFallback) return false
      // equipment may be soft-relaxed
      if (options.relaxEquipment) return true
      return this.venueMeetsEquipmentRequirements(venue, session)
    }))
    const candidates = []
    // Produce a spaced day order to help distribute sessions across the week
    const dayIndices = this.days.map((_, i) => i)
    const spaced = []
    let l = 0
    let r = dayIndices.length - 1
    while (l <= r) {
      spaced.push(dayIndices[l])
      if (l !== r) spaced.push(dayIndices[r])
      l += 1
      r -= 1
    }
    const dayOrder = spaced.map((index) => ({ day: this.days[index], index }))
    const slotOrder = shuffleArray(Array.from({ length: this.slots.length - blockLength + 1 }, (_, index) => index))

    const weekDates = this.getWeekDates()
    for (const { index: dayIndex } of dayOrder) {
      const date = weekDates[dayIndex]
      for (const slotIndex of slotOrder) {
        const { startTime, endTime } = normalizeSlotWindow(this.slots, slotIndex, blockLength)
        const slotKeys = []
        for (let offset = 0; offset < blockLength; offset += 1) {
          slotKeys.push(buildTimeSlotKey(date, slotIndex + offset, blockLength))
        }

        for (const venue of venues) {
          const capacity = toNumber(venue.capacity, 0)
          const placement = {
            date,
            dayIndex,
            slotIndex,
            blockLength,
            startTime,
            endTime,
            venue,
            slotKeys,
            totalGroupSize: session.groupSize,
            groupKeys: Array.isArray(session.groupIds) && session.groupIds.length ? session.groupIds : [session.groupId],
          }

          if (!this.candidateFitsHardConstraints(session, placement, venue)) {
            this.trace('candidate-rejected', {
              module: session.courseCode,
              group: session.groupName,
              day: date,
              time: `${startTime}–${endTime}`,
              venue: venue.name,
              reason: this.explainCandidateRejection(session, placement, venue),
              options
            })
            continue
          }
          candidates.push(placement)
        }
      }
    }

    const scoredCandidates = candidates
      .map((placement) => ({
        ...placement,
        score: this.scorePlacement(session, placement, this.state.allocations),
      }))
      .filter((candidate) => Number.isFinite(candidate.score))
      .sort((a, b) => b.score - a.score)
    this.state.candidateCache.set(cacheKeyWithOpts, scoredCandidates)
    return scoredCandidates
  }

  getWeekDates() {
    const today = new Date()
    const day = today.getDay()
    const mondayOffset = day === 0 ? -6 : 1 - day
    const monday = new Date(today)
    monday.setDate(today.getDate() + mondayOffset)
    return this.days.map((_, index) => {
      const date = new Date(monday)
      date.setDate(monday.getDate() + index)
      return date.toISOString().slice(0, 10)
    })
  }

  matchesPreferredTime(session, placement) {
    const prefs = session.lecturerPreferences || {}
    if (!Array.isArray(prefs.preferredTimes) || prefs.preferredTimes.length === 0) return false
    return prefs.preferredTimes.some((range) => overlaps(range.start, range.end, placement.startTime, placement.endTime))
  }

  isInUnavailableTime(session, placement) {
    const prefs = session.lecturerPreferences || {}
    return (prefs.unavailableTimes || []).some((range) => overlaps(range.start, range.end, placement.startTime, placement.endTime))
  }

  isInBreak(session, placement) {
    const prefs = session.lecturerPreferences || {}
    return (prefs.breakPeriods || []).some((range) => overlaps(range.start, range.end, placement.startTime, placement.endTime))
  }

  getNeighborAllocations(session, placement, allocations) {
    const sameDay = allocations.filter((allocation) => allocation.date === placement.date)
    const byGroup = sameDay.filter((allocation) => getAllocationGroupKeys(allocation).some((groupId) => groupId === session.groupId))
    const byLecturer = sameDay.filter((allocation) => allocation.lecturerId && allocation.lecturerId === session.lecturerId)
    return { byGroup, byLecturer, sameDay }
  }

  groupAlreadyHasModuleToday(groupId, moduleId, date) {
    return (this.state.allocationsByGroup.get(groupId) || []).some((allocation) => sameKey(allocation.courseId, moduleId) && sameKey(allocation.date, date))
  }

  isPlacementContiguousWithAllocations(placement, existingAllocations) {
    if (!existingAllocations || existingAllocations.length === 0) return false
    const segments = existingAllocations
      .map((a) => ({ start: toMin(a.startTime), end: toMin(a.endTime) }))
      .filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end))
    segments.push({ start: toMin(placement.startTime), end: toMin(placement.endTime) })
    segments.sort((a, b) => a.start - b.start)
    for (let i = 1; i < segments.length; i += 1) {
      if (segments[i - 1].end !== segments[i].start) return false
    }
    return true
  }

  scorePlacement(session, placement, allocations) {
    if (this.isInUnavailableTime(session, placement) || this.isInBreak(session, placement)) return Number.NEGATIVE_INFINITY

    const prefs = session.lecturerPreferences || {}
    const { byGroup, byLecturer, sameDay } = this.getNeighborAllocations(session, placement, allocations)
    const venueBuilding = getVenueBuilding(placement.venue)
    const preferredBuildings = normalizeList(prefs.preferredBuildings).map(normalizeText)
    const currentDayCount = sameDay.length
    const groupSessionsToday = byGroup.length
    const lecturerSessionsToday = byLecturer.length
    const capacityWaste = Math.max(0, toNumber(placement.venue.capacity, 0) - toNumber(session.groupSize, 0))
    const dayLoad = this.state.occupancyCountsByDay.get(placement.date) || 0
    const groupDayLoad = this.state.groupDayCounts.get(`${session.groupId}::${placement.date}`) || 0
    const moduleDayLoad = this.state.groupModuleDayCounts.get(`${session.groupId}::${session.courseId}::${placement.date}`) || 0

    let score = 0

    if (byGroup.some((entry) => entry.endTime === placement.startTime || entry.startTime === placement.endTime)) score += 60
    if (byLecturer.some((entry) => entry.endTime === placement.startTime || entry.startTime === placement.endTime)) score += 60
    if (this.matchesPreferredTime(session, placement)) score += 40
    if (preferredBuildings.length > 0 && preferredBuildings.includes(normalizeText(venueBuilding))) score += 20
    if (byGroup.some((entry) => normalizeText(getVenueBuilding(entry.venue || {})) === normalizeText(venueBuilding))) score += 20
    if (byLecturer.some((entry) => normalizeText(getVenueBuilding(entry.venue || {})) === normalizeText(venueBuilding))) score += 20

    if (currentDayCount > 2) score -= 12 * (currentDayCount - 2)
    if (groupSessionsToday >= 3) score -= 25
    if (lecturerSessionsToday >= Math.max(1, prefs.maxSessionsPerDay)) score -= 25
    if (dayLoad > 0) score -= Math.min(30, dayLoad * 2.5)
    if (groupDayLoad > 0) score -= Math.min(45, groupDayLoad * 10)
    if (moduleDayLoad > 0) score -= 500

    const gaps = sameDay
      .map((entry) => Math.abs(toMin(entry.startTime) - toMin(placement.startTime)))
      .filter((gap) => Number.isFinite(gap) && gap > 0)
    if (gaps.length > 0) {
      const nearestGap = Math.min(...gaps)
      if (nearestGap > 120) score -= 35
    }

    if (session.sessionType === 'Practical' && byGroup.some((entry) => entry.sessionType === 'Practical' && (entry.endTime === placement.startTime || entry.startTime === placement.endTime))) {
      score -= 20
    }

    score -= capacityWaste * 0.9
    score -= Math.max(0, capacityWaste - 5) * 0.15
    score += randomJitter()

    return score
  }

  placeSession(session) {
    const failureLog = []

    const attemptCandidates = (opts = {}) => {
      const cands = this.buildCandidatePlacements(session, opts) || []
      if (!cands.length) {
        failureLog.push({ attempt: opts, reason: 'no_valid_candidates' })
        return null
      }
      const shuffledBand = shuffleArray(cands)
      for (const candidate of shuffledBand) {
        const already = this.groupAlreadyHasModuleToday(session.groupId, session.courseId, candidate.date)
        if (!already) return candidate
        this.trace('candidate-rejected-same-day', {
          module: session.courseCode,
          group: session.groupName,
          day: candidate.date,
          time: `${candidate.startTime}–${candidate.endTime}`,
          venue: candidate.venue.name,
          reason: 'module already scheduled for this group today'
        })
      }
      failureLog.push({ attempt: opts, reason: 'all_candidates_repeat_same_day' })
      return null
    }

    // Pass 1: normal constraints
    let best = attemptCandidates({})
    // Pass 2: allow relaxing equipment (soft)
    if (!best) best = attemptCandidates({ relaxEquipment: true })
    // Pass 3: allow venue fallback (soft) if configured
    if (!best) best = attemptCandidates({ allowVenueFallback: true })

    if (!best) {
      return this.tryRecoveryStrategies(session) || null
    }

    const matchingExisting = this.state.allocations.find((allocation) => {
      if (!sameKey(allocation.courseId, session.courseId)) return false
      if (!sameKey(allocation.date, best.date)) return false
      if (!sameKey(allocation.startTime, best.startTime)) return false
      if (!sameKey(allocation.endTime, best.endTime)) return false
      if (!sameKey(allocation.venueId, best.venue.id)) return false
      if (!sameKey(allocation.lecturerId, session.lecturerId)) return false
      if (!sameKey(allocation.sessionType, session.sessionType)) return false
      const existingGroupSize = toNumber(allocation.groupSizeTotal || allocation.groupSize || session.groupSize, session.groupSize)
      const combined = existingGroupSize + session.groupSize
      return combined <= toNumber(best.venue.capacity, 0)
    })

    if (matchingExisting) {
      const existingGroupIds = uniq(getAllocationGroupKeys(matchingExisting))
      const newGroupIds = uniq([...existingGroupIds, ...(Array.isArray(session.groupIds) ? session.groupIds : []), session.groupId])
      // Enforce maximum of two groups merged
      if (newGroupIds.length <= 2) {
        const groupNames = uniq([...getAllocationGroupNames(matchingExisting), ...(Array.isArray(session.groupNames) ? session.groupNames : []), session.groupName])
        const updated = {
          ...matchingExisting,
          groupIds: newGroupIds,
          groupNames,
          groupId: matchingExisting.groupId || session.groupId,
          groupName: groupNames.join(' + '),
          groupSizeTotal: toNumber(matchingExisting.groupSizeTotal || matchingExisting.groupSize || 0) + session.groupSize,
        }
        this.setAllocationIndexes(matchingExisting, false)
        this.state.allocations = this.state.allocations.map((allocation) => (allocation.id === matchingExisting.id ? updated : allocation))
        this.setAllocationIndexes(updated, true)
        this.trace('shared-merge', {
          module: session.courseCode,
          group: session.groupName,
          date: best.date,
          time: `${best.startTime}–${best.endTime}`,
          venue: best.venue.name,
        })
        return updated
      }
      // otherwise do not merge (would exceed two groups); continue to create separate allocation
    }

    const allocation = {
      id: `a-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      courseId: session.courseId,
      courseCode: session.courseCode,
      courseName: session.courseName,
      facultyName: session.facultyId,
      yearOfStudy: session.course?.yearOfStudy || '',
      semesterType: session.courseSemesterType || '',
      sessionType: session.sessionType,
      venueId: best.venue.id,
      venueName: best.venue.name,
      lecturerId: session.lecturerId || null,
      date: best.date,
      startTime: best.startTime,
      endTime: best.endTime,
      durationHours: best.blockLength,
      generatedBy: 'auto',
      published: false,
      groupId: session.groupId,
      groupIds: Array.isArray(session.groupIds) && session.groupIds.length ? session.groupIds : [session.groupId],
      groupName: session.groupName,
      groupNames: Array.isArray(session.groupNames) && session.groupNames.length ? session.groupNames : [session.groupName],
      groupSize: session.groupSize,
      groupSizeTotal: session.groupSize,
      building: getVenueBuilding(best.venue),
      priorityScore: this.state.priorityMap.get(session.key) ?? 0,
      lecturerPreferences: session.lecturerPreferences,
    }

    this.state.allocations.push(allocation)
    this.setAllocationIndexes(allocation, true)
    this.trace('allocated', {
      module: session.courseCode,
      group: session.groupName,
      date: allocation.date,
      time: `${allocation.startTime}–${allocation.endTime}`,
      venue: allocation.venueName,
      remainingHours: session.durationHours,
    })
    return allocation
  }

  // If placement fails after all soft relax passes, attempt deeper recovery strategies
  tryRecoveryStrategies(session) {
    const reasons = this.classifyFailure(session)
    this.trace('detailed-failure', { sessionKey: session.key, reasons })

    // 1) Try merge with existing allocations for same course at candidate placements
    const candidates = this.buildCandidatePlacements(session, { relaxEquipment: true, allowVenueFallback: true })
    for (const c of candidates) {
      const existing = this.state.allocations.find((a) => sameKey(a.venueId, c.venue.id) && sameKey(a.date, c.date) && sameKey(a.startTime, c.startTime) && sameKey(a.sessionType, session.sessionType) && sameKey(a.courseId, session.courseId))
      if (existing) {
        const combinedSize = toNumber(existing.groupSizeTotal || existing.groupSize || 0) + toNumber(session.groupSize || 0)
        if (combinedSize <= toNumber(c.venue.capacity, 0) && uniq(getAllocationGroupKeys(existing)).length < 2) {
          // perform merge by updating existing allocation
          const existingGroupIds = uniq(getAllocationGroupKeys(existing))
          const newGroupIds = uniq([...existingGroupIds, ...(Array.isArray(session.groupIds) ? session.groupIds : []), session.groupId])
          if (newGroupIds.length <= 2) {
            const groupNames = uniq([...getAllocationGroupNames(existing), ...(Array.isArray(session.groupNames) ? session.groupNames : []), session.groupName])
            const updated = {
              ...existing,
              groupIds: newGroupIds,
              groupNames,
              groupId: existing.groupId || session.groupId,
              groupName: groupNames.join(' + '),
              groupSizeTotal: toNumber(existing.groupSizeTotal || existing.groupSize || 0) + session.groupSize,
            }
            this.setAllocationIndexes(existing, false)
            this.state.allocations = this.state.allocations.map((allocation) => (allocation.id === existing.id ? updated : allocation))
            this.setAllocationIndexes(updated, true)
            this.trace('recovery-merge', {
              module: session.courseCode,
              group: session.groupName,
              date: c.date,
              time: `${c.startTime}–${c.endTime}`,
              venue: c.venue.name,
            })
            return updated
          }
        }
      }
    }

    // 2) Try splitting the session into smaller blocks
    if (Number(session.durationHours || 1) > 1) {
      const splits = this.getSplitVariations(Number(session.durationHours || 1))
      for (const variation of splits) {
        // attempt to place each sub-session sequentially
        const created = []
        let failed = false
        for (const d of variation) {
          const sub = { ...session, durationHours: d, key: `${session.key}:split:${d}:${Math.random().toString(16).slice(2,6)}` }
          const placed = this.placeSession(sub)
          if (!placed) { failed = true; break }
          created.push(placed)
        }
        if (!failed) return created
        // rollback created
        for (const c of created) { this.setAllocationIndexes(c, false); this.state.allocations = this.state.allocations.filter(a => a.id !== c.id) }
      }
    }

    // 3) Backtrack lower-priority sessions (existing tryRecovery handles this in generate)
    return null
  }

  getSplitVariations(hours) {
    // prefer minimal fragmentation first
    const result = []
    if (hours <= 1) return result
    // try one split: hours-1 + 1
    if (hours - 1 >= 1) result.push([hours - 1, 1])
    // try balanced splits: pairs of 2s then ones
    const twos = Math.floor(hours / 2)
    const rem = hours % 2
    const pairArray = Array.from({ length: twos }, () => 2)
    if (rem) pairArray.push(1)
    if (pairArray.length > 1) result.push(pairArray)
    // fallback to all ones
    if (hours > 1) result.push(Array.from({ length: hours }, () => 1))
    return result
  }

  tryRecovery(session, failedPlacements) {
    const sortedVictims = [...this.state.allocations]
      .filter((allocation) => allocation.generatedBy === 'auto')
      .sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0))

    for (const victim of sortedVictims.slice().reverse()) {
      const victimIndex = this.state.allocations.findIndex((allocation) => allocation.id === victim.id)
      if (victimIndex < 0) continue
      if ((victim.priorityScore || 0) <= (this.state.priorityMap.get(session.key) ?? 0)) continue

      this.setAllocationIndexes(victim, false)
      this.state.allocations.splice(victimIndex, 1)
      this.trace('backtrack', { module: victim.courseCode, group: victim.groupName, reason: 'recover-session' })

      const placed = this.placeSession(session)
      if (placed) {
        const restored = this.placeRecoveredAllocation(victim)
        if (restored) return placed
      }

      this.state.allocations.splice(victimIndex, 0, victim)
      this.setAllocationIndexes(victim, true)
    }

    failedPlacements.push(session)
    this.trace('session-failed', { module: session.courseCode, group: session.groupName })
    return null
  }

  placeRecoveredAllocation(allocation) {
    const groupIds = getAllocationGroupKeys(allocation)
    const groupNames = getAllocationGroupNames(allocation)
    const session = {
      key: `${allocation.courseId}:${groupIds.join('+') || allocation.groupId}:${allocation.sessionType}:${allocation.durationHours}`,
      courseId: allocation.courseId,
      courseCode: allocation.courseCode || allocation.courseId,
      courseName: allocation.courseName || allocation.courseId,
      courseSemesterType: allocation.semesterType,
      facultyId: allocation.facultyName,
      groupId: allocation.groupId,
      groupIds,
      groupName: allocation.groupName,
      groupNames,
      groupSize: toNumber(allocation.groupSizeTotal || allocation.groupSize, 1),
      lecturerId: allocation.lecturerId || null,
      lecturerPreferences: allocation.lecturerPreferences || {},
      sessionType: allocation.sessionType,
      durationHours: allocation.durationHours || 1,
      requirements: deriveRequirements({ code: allocation.courseCode, name: allocation.courseName }, allocation.sessionType),
    }
    const placed = this.placeSession(session)
    if (placed) return placed
    this.state.allocations.push(allocation)
    this.setAllocationIndexes(allocation, true)
    return null
  }

  optimizeAllocations(iterations = 100) {
    // Simple local improvement: try to move allocations to higher-scoring placements
    const autoAllocations = this.state.allocations.filter((a) => a.generatedBy === 'auto')
    let changes = 0
    for (let it = 0; it < iterations; it += 1) {
      let improved = false
      for (const alloc of shuffleArray(autoAllocations)) {
        const session = {
          courseId: alloc.courseId,
          courseCode: alloc.courseCode,
          courseName: alloc.courseName,
          courseSemesterType: alloc.semesterType,
          facultyId: alloc.facultyName,
          groupId: alloc.groupId,
          groupIds: Array.isArray(alloc.groupIds) ? alloc.groupIds : [alloc.groupId],
          groupName: alloc.groupName,
          groupNames: Array.isArray(alloc.groupNames) ? alloc.groupNames : [alloc.groupName],
          groupSize: toNumber(alloc.groupSizeTotal || alloc.groupSize, 1),
          lecturerId: alloc.lecturerId || null,
          lecturerPreferences: alloc.lecturerPreferences || {},
          sessionType: alloc.sessionType,
          durationHours: alloc.durationHours || 1,
          requirements: deriveRequirements({ code: alloc.courseCode, name: alloc.courseName }, alloc.sessionType),
        }

        // Build candidates and compare with current placement
        const candidates = this.buildCandidatePlacements(session)
        if (!candidates || candidates.length === 0) continue
        const currentScore = this.scorePlacement(session, { venue: this.venues.find((v) => v.id === alloc.venueId), startTime: alloc.startTime, endTime: alloc.endTime, date: alloc.date, slotKeys: this.getAllocationSlotKeys(alloc), blockLength: alloc.durationHours, slotIndex: this.slots.findIndex(s => s.label === alloc.startTime) }, this.state.allocations)
        const best = candidates[0]
        if (best && Number.isFinite(best.score) && best.score > (currentScore + 5)) {
          // attempt move
          this.setAllocationIndexes(alloc, false)
          const newAlloc = { ...alloc, venueId: best.venue.id, venueName: best.venue.name, date: best.date, startTime: best.startTime, endTime: best.endTime, durationHours: best.blockLength, building: getVenueBuilding(best.venue) }
          // ensure no hard conflicts
          const slotKeys = best.slotKeys
          if (this.isSlotOccupied(this.state.occupied.venue, best.venue.id, slotKeys)) {
            this.setAllocationIndexes(alloc, true)
            continue
          }
          if (alloc.lecturerId && this.isSlotOccupied(this.state.occupied.lecturer, alloc.lecturerId, slotKeys)) {
            this.setAllocationIndexes(alloc, true)
            continue
          }
          let conflict = false
          for (const gid of getAllocationGroupKeys(newAlloc)) {
            if (this.isSlotOccupied(this.state.occupied.group, gid, slotKeys)) { conflict = true; break }
          }
          if (conflict) { this.setAllocationIndexes(alloc, true); continue }
          // commit
          Object.assign(alloc, newAlloc)
          this.setAllocationIndexes(alloc, true)
          changes += 1
          improved = true
        }
      }
      if (!improved) break
    }
    this.trace('optimization', { changes })
    return changes
  }

  getFailureReasonMessage(reasons, session, allocatedHours) {
    if (!Array.isArray(reasons) || reasons.length === 0) return 'Unknown scheduling conflict'
    
    const reasonSet = new Set(reasons)
    
    // Map failure reasons to human-readable messages
    if (reasonSet.has('no_suitable_venue')) return 'No suitable venue found'
    if (reasonSet.has('no_suitable_laboratory')) return 'No suitable laboratory available'
    if (reasonSet.has('no_suitable_lecture_hall')) return 'No suitable lecture hall available'
    if (reasonSet.has('capacity_issue')) return 'Venue capacity too small'
    if (reasonSet.has('no_available_lecturer')) return 'Lecturer conflict'
    if (reasonSet.has('lecturer_conflict')) return 'Lecturer conflict'
    if (reasonSet.has('group_conflict')) return 'Group conflict'
    if (reasonSet.has('venue_conflict')) return 'Venue conflict'
    
    // For partially allocated sessions
    if (allocatedHours > 0 && session && session.durationHours > allocatedHours) {
      return `Weekly hours not fully satisfied (allocated ${allocatedHours}/${session.durationHours}h)`
    }
    
    if (reasonSet.has('no_available_time_slot')) return 'No available time slot'
    if (reasonSet.has('practical_venue_shortage')) return 'Practical venue shortage'
    if (reasonSet.has('theory_venue_shortage')) return 'Theory venue shortage'
    if (reasonSet.has('session_split_failed')) return 'Session split failed'
    if (reasonSet.has('group_merge_failed')) return 'Group merge failed'
    if (reasonSet.has('constraint_validation_failed')) return 'Constraint validation failed'
    
    return 'Unknown scheduling conflict'
  }

  buildFailedAllocations(failedSessions, sessions, allocations) {
    const failedAllocations = []
    
    for (const failedSession of failedSessions) {
      // Find if any part of this session was allocated
      const relatedAllocations = allocations.filter((alloc) => 
        sameKey(alloc.courseId, failedSession.courseId) && 
        sameKey(alloc.groupId, failedSession.groupId) &&
        sameKey(alloc.sessionType, failedSession.sessionType)
      )
      
      const allocatedHours = relatedAllocations.reduce((sum, alloc) => sum + Number(alloc.durationHours || 1), 0)
      const requiredHours = Number(failedSession.durationHours || 1)
      
      // Get detailed failure reasons
      const reasons = this.classifyFailure(failedSession)
      const reasonMessage = this.getFailureReasonMessage(reasons, failedSession, allocatedHours)
      
      failedAllocations.push({
        moduleCode: failedSession.courseCode,
        moduleName: failedSession.courseName,
        groupName: failedSession.groupName,
        sessionType: failedSession.sessionType,
        requiredHours,
        allocatedHours,
        reason: reasonMessage,
        detailedReasons: reasons,
      })
    }
    
    return failedAllocations
  }

  generate() {
    this.emitProgress('session-building', 'Pre-generation analysis')
    const preWarnings = this.preGenerationAnalysis() || []
    this.emitProgress('session-building', 'Building session blueprints')
    const sessions = this.buildSessions()
    this.ingestBaseAllocations()

    const totalSlots = this.days.length * this.slots.length
    const venueCount = Math.max(1, this.buildVenueIndex().length)
    const concurrentCapacity = totalSlots * venueCount
    const requiredSlots = sessions.reduce((total, session) => total + Math.max(1, Number(session.durationHours || 1)), 0)
    const warnings = [...preWarnings]
    if (requiredSlots > totalSlots) {
      warnings.push(
        venueCount > 1
          ? 'The weekly demand exceeds one room’s weekly grid, but parallel venues are being used.'
          : 'The weekly demand exceeds the weekly slot grid for a single room.'
      )
    }
    if (requiredSlots > concurrentCapacity) {
      warnings.push('Not enough concurrent timetable capacity between Monday and Friday.')
    }
    const recommendations = []
    const shortfall = Math.max(0, requiredSlots - concurrentCapacity)
    if (shortfall > 0) {
      // How many additional rooms (venues) would cover the shortfall?
      const roomsNeeded = Math.ceil(shortfall / totalSlots)
      // How many additional time-slots (total across the week) are needed (assuming venueCount stays the same)
      const additionalTotalSlotsNeeded = Math.ceil(shortfall / venueCount)
      const slotsPerDayNeeded = Math.ceil(additionalTotalSlotsNeeded / Math.max(1, this.days.length))
      recommendations.push({ type: 'rooms', add: roomsNeeded, message: `Add ${roomsNeeded} additional room(s) to cover shortfall of ${shortfall} slot(s) per week.` })
      recommendations.push({ type: 'slots', add: slotsPerDayNeeded, message: `Add ~${slotsPerDayNeeded} extra slot(s) per day (total ${additionalTotalSlotsNeeded} weekly slots) to cover capacity.` })
    }

    const failedSessions = []
    this.emitProgress('heuristic-placement', 'Placing sessions with weighted scoring')
    const orderedSessions = shuffleArray(sessions).sort((a, b) => {
      const aPractical = a.sessionType === 'Practical' ? 1 : 0
      const bPractical = b.sessionType === 'Practical' ? 1 : 0
      if (aPractical !== bPractical) return bPractical - aPractical
      if (a.groupSize !== b.groupSize) return b.groupSize - a.groupSize
      if (a.durationHours !== b.durationHours) return b.durationHours - a.durationHours
      return 0
    })
    for (const session of orderedSessions) {
      const placed = this.placeSession(session)
      if (!placed) failedSessions.push(session)
    }

    this.emitProgress('conflict-recovery', 'Recovering from placement conflicts')
    const recoverable = [...failedSessions].sort((a, b) => (this.state.priorityMap.get(a.key) ?? 0) - (this.state.priorityMap.get(b.key) ?? 0))
    const stillFailed = []
    for (const session of recoverable) {
      const recovered = this.tryRecovery(session, stillFailed)
      if (!recovered) stillFailed.push(session)
    }

    // Attempt a lightweight optimization pass to improve gaps and venue utilization
    this.emitProgress('optimization-pass', 'Running lightweight optimization')
    try {
      this.optimizeAllocations(200)
    } catch (e) {
      this.trace('optimize-error', { error: String(e) })
    }

    this.emitProgress('quality-scoring', 'Evaluating timetable quality')
    const metrics = this.evaluate(this.state.allocations, sessions, stillFailed)
    const validationErrors = validateModuleHours(sessions, this.state.allocations)
    
    // Build detailed failure allocations for reporting
    const failedAllocations = this.buildFailedAllocations(stillFailed, sessions, this.state.allocations)
    
    // Create detailed warnings for each failed allocation
    const detailedWarnings = failedAllocations.map((failed) => 
      `${failed.moduleCode} - ${failed.groupName}: ${failed.reason}`
    )
    
    if (validationErrors.length) {
      warnings.push(`Validation failed for ${validationErrors.length} module/group assignment(s).`)
    }
    if (failedAllocations.length) {
      warnings.push(`Unable to allocate ${failedAllocations.length} session(s):`)
      warnings.push(...detailedWarnings)
    }
    
    return {
      allocations: this.state.allocations.filter((allocation) => allocation.generatedBy === 'auto'),
      warnings,
      recommendations,
      metrics,
      failedSessions: stillFailed,
      failedAllocations,
      validationErrors,
      phases: ['session-building', 'constraint-filtering', 'heuristic-placement', 'conflict-recovery', 'quality-scoring'],
      traceLog: this.traceMode ? [...this.state.traceLog] : undefined,
    }
  }

  evaluate(allocations, sessions, failedSessions) {
    const total = Math.max(1, sessions.length)
    const placed = Math.max(0, allocations.filter((allocation) => allocation.generatedBy === 'auto').length)
    const conflictFreePercentage = clamp(100 - ((failedSessions.length / total) * 100), 0, 100)

    let lecturerMatch = 0
    let venueEfficiency = 0
    let studentConvenience = 0
    let lateCount = 0
    let earlyCount = 0

    for (const allocation of allocations.filter((entry) => entry.generatedBy === 'auto')) {
      const venue = this.venues.find((entry) => entry.id === allocation.venueId)
      const session = sessions.find((entry) => entry.courseId === allocation.courseId && entry.groupId === allocation.groupId && entry.sessionType === allocation.sessionType && Number(entry.durationHours) === Number(allocation.durationHours))
      const prefs = session?.lecturerPreferences || {}
      const building = normalizeText(getVenueBuilding(venue))

      if (prefs.preferredBuildings?.length && prefs.preferredBuildings.map(normalizeText).includes(building)) lecturerMatch += 1
      if (prefs.preferredTimes?.length && prefs.preferredTimes.some((range) => overlaps(range.start, range.end, allocation.startTime, allocation.endTime))) lecturerMatch += 1
      if (toNumber(venue?.capacity, 0) > 0 && session) {
        const wasteRatio = clamp((toNumber(venue.capacity, 0) - toNumber(session.groupSize, 0)) / toNumber(venue.capacity, 1), 0, 1)
        venueEfficiency += (1 - wasteRatio)
      }

      const startMin = toMin(allocation.startTime)
      const isEarly = startMin <= toMin('08:30')
      const isLate = startMin >= toMin('16:00')
      if (isEarly) earlyCount += 1
      if (isLate) lateCount += 1

      const dayCount = (this.state.occupancyCountsByDay.get(allocation.date) || 0)
      const dayPenalty = Math.max(0, dayCount - 3)
      studentConvenience += clamp(1 - (dayPenalty * 0.08) - (isEarly ? 0.05 : 0) - (isLate ? 0.05 : 0), 0, 1)
    }

    const lecturerSatisfaction = clamp((lecturerMatch / total) * 100, 0, 100)
    const venueScore = clamp((venueEfficiency / Math.max(1, placed)) * 100, 0, 100)
    const convenienceScore = clamp((studentConvenience / Math.max(1, placed)) * 100, 0, 100)
    const overall = clamp((conflictFreePercentage * 0.35) + (lecturerSatisfaction * 0.25) + (venueScore * 0.2) + (convenienceScore * 0.2), 0, 100)

    return {
      conflictFreePercentage: Math.round(conflictFreePercentage),
      lecturerSatisfaction: Math.round(lecturerSatisfaction),
      venueEfficiency: Math.round(venueScore),
      studentConvenience: Math.round(convenienceScore),
      overall: Math.round(overall),
    }
  }
}

export function scheduleTimetable(config) {
  const scheduler = new UniversityTimetableScheduler(config)
  return scheduler.generate()
}

export { UniversityTimetableScheduler }