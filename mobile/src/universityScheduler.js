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
const randomChoice = (items) => items[Math.floor(Math.random() * items.length)]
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

function getAllocationCourseIds(allocation) {
  const ids = [allocation?.courseId, ...(Array.isArray(allocation?.courseIds) ? allocation.courseIds : [])]
  return uniq(ids.filter(Boolean).map((entry) => String(entry)))
}

function getAllocationCourseCodes(allocation) {
  const codes = [allocation?.courseCode, ...(Array.isArray(allocation?.courseCodes) ? allocation.courseCodes : [])]
  return uniq(codes.filter(Boolean).map((entry) => String(entry)))
}

function getAllocationCourseNames(allocation) {
  const names = [allocation?.courseName, ...(Array.isArray(allocation?.courseNames) ? allocation.courseNames : [])]
  return uniq(names.filter(Boolean).map((entry) => String(entry)))
}

function isSharedTheoryLecture(session, allocation) {
  if (!session || !allocation) return false
  if (session.sessionType !== 'Theory' || allocation.sessionType !== 'Theory') return false
  const sessionLecturerId = String(session.lecturerId || '').trim()
  const allocationLecturerId = String(allocation.lecturerId || '').trim()
  if (sessionLecturerId && allocationLecturerId) return sameKey(sessionLecturerId, allocationLecturerId)
  return !sessionLecturerId && !allocationLecturerId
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
    }
  }

  emitProgress(phase, message) {
    if (this.onProgress) this.onProgress({ phase, message })
  }

  buildSessions() {
    this.emitProgress('session-building', 'Building session blueprints')
    const sessions = []

    for (const course of this.courses) {
      const modes = courseSessionModes(course)
      const groups = getModuleGroups(course, this.lecturers)
      const durations = buildDurationPlan(course?.weeklyHours || 1)
      const lecturer = resolveLecturerForCourse(course, this.lecturers)
      const courseSemesterType = String(course?.semesterType || '').trim().toUpperCase()
      const sessionBlocks = durations.map((durationHours) => ({ durationHours, sessionType: 'Theory' }))

      if (modes.practical && !modes.theory) {
        sessionBlocks.forEach((block) => { block.sessionType = 'Practical' })
      } else if (modes.practical && modes.theory && sessionBlocks.length > 0) {
        sessionBlocks[0].sessionType = 'Practical'
      }

      for (const group of groups) {
        for (const block of sessionBlocks) {
          const requirements = deriveRequirements(course, block.sessionType)
          const session = {
            key: `${course.id}:${group.id}:${block.sessionType}:${block.durationHours}`,
            course,
            courseId: course.id,
            courseCode: course.code,
            courseName: course.name,
            courseSemesterType,
            facultyId: getCourseFaculty(course),
            groupId: group.id,
            groupName: group.groupName,
            groupSize: group.size,
            lecturerId: group.lecturerId || lecturer?.id || null,
            lecturerPreferences: getLecturerPreferences(this.lecturers.find((entry) => entry.id === (group.lecturerId || lecturer?.id))) ,
            sessionType: block.sessionType,
            durationHours: block.durationHours,
            priority: {
              practical: block.sessionType === 'Practical' ? 1 : 0,
              duration: block.durationHours,
              groupSize: group.size,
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
      const courseOrder = a.courseCode.localeCompare(b.courseCode)
      if (courseOrder !== 0) return courseOrder
      return Math.random() - 0.5
    })

    sessions.forEach((session, index) => {
      this.state.priorityMap.set(session.key, index)
    })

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
    if (session.sessionType === 'Theory') return true
    if (session.requirements.allowedVenueTypes.includes(venue._type)) return true
    if (session.requirements.allowFallback && PRACTICAL_TYPES.has(venue._type)) return true
    return false
  }

  venueMeetsEquipmentRequirements(venue, session) {
    if (!venue) return false
    if (session.sessionType === 'Theory') return true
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
    const sharedLectureAllocation = this.findSharedTheoryLectureAllocation(session, placement)
    if (capacity > 0 && placement.totalGroupSize > capacity) return false
    if (!this.normalizeVenueFilter(venue, session)) return false
    if (!this.venueMeetsEquipmentRequirements(venue, session)) return false
    if (this.isSlotOccupied(this.state.occupied.venue, venue.id, slotKeys) && !sharedLectureAllocation) return false
    if (session.lecturerId && this.isSlotOccupied(this.state.occupied.lecturer, session.lecturerId, slotKeys) && !sharedLectureAllocation) return false
    for (const groupId of groupKeys) {
      if (this.isSlotOccupied(this.state.occupied.group, groupId, slotKeys) && !sharedLectureAllocation) return false
      const dayKey = `${groupId}::${session.courseId}::${placement.date}`
      const existingCount = (this.state.groupModuleDayCounts && this.state.groupModuleDayCounts.get ? (this.state.groupModuleDayCounts.get(dayKey) || 0) : 0)
      if (existingCount > 0) {
        const existing = (this.state.allocationsByGroup.get(groupId) || []).filter((allocation) => sameKey(allocation.courseId, session.courseId) && sameKey(allocation.date, placement.date))
        if (!this.isPlacementContiguousWithAllocations(placement, existing)) return false
      }
    }
    if (this.hasBreakBetweenClasses(session, placement)) return false
    return true
  }

  hasBreakBetweenClasses(session, placement) {
    const byGroup = this.state.allocationsByGroup.get(session.groupId) || []
    const byLecturer = session.lecturerId ? (this.state.allocationsByLecturer.get(session.lecturerId) || []) : []
    const neighbors = [...byGroup, ...byLecturer]
    return neighbors.some((allocation) => {
      if (!sameKey(allocation.date, placement.date)) return false
      if (sameKey(allocation.startTime, placement.startTime) && sameKey(allocation.endTime, placement.endTime)) return false
      return sameKey(allocation.endTime, placement.startTime) || sameKey(allocation.startTime, placement.endTime)
    })
  }

  findSharedTheoryLectureAllocation(session, placement) {
    if (!session || session.sessionType !== 'Theory') return null
    return this.state.allocations.find((allocation) => {
      if (!isSharedTheoryLecture(session, allocation)) return false
      if (!sameKey(allocation.date, placement.date)) return false
      if (!sameKey(allocation.startTime, placement.startTime)) return false
      if (!sameKey(allocation.endTime, placement.endTime)) return false
      if (!sameKey(allocation.venueId, placement.venue.id)) return false
      const existingSize = toNumber(allocation.groupSizeTotal || allocation.groupSize || 0, 0)
      const mergedSize = existingSize + toNumber(session.groupSize, 0)
      return mergedSize <= toNumber(placement.venue.capacity, 0)
    }) || null
  }

  buildCandidatePlacements(session) {
    const cacheKey = `${session.key}::${session.durationHours}`
    if (this.state.candidateCache.has(cacheKey)) return this.state.candidateCache.get(cacheKey)

    const blockLength = Math.max(1, Math.min(2, Number(session.durationHours || 1)))
    const venues = this.buildVenueIndex().filter((venue) => this.normalizeVenueFilter(venue, session) && this.venueMeetsEquipmentRequirements(venue, session))
    const candidates = []

    // prefer spaced day order to distribute sessions across the week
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
    for (const dayIndex of spaced) {
      const date = this.getWeekDates()[dayIndex]
      for (let slotIndex = 0; slotIndex <= this.slots.length - blockLength; slotIndex += 1) {
        const { startTime, endTime } = normalizeSlotWindow(this.slots, slotIndex, blockLength)
        const slotKeys = []
        for (let offset = 0; offset < blockLength; offset += 1) {
          slotKeys.push(buildTimeSlotKey(date, slotIndex + offset, blockLength))
        }

        for (const venue of venues) {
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
            groupKeys: [session.groupId],
          }

          if (!this.candidateFitsHardConstraints(session, placement, venue)) continue
          candidates.push(placement)
        }
      }
    }

    this.state.candidateCache.set(cacheKey, candidates)
    return candidates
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
    const sharedSlotCount = sameDay.filter((entry) => entry.startTime === placement.startTime && entry.endTime === placement.endTime).length
    const capacityWaste = Math.max(0, toNumber(placement.venue.capacity, 0) - toNumber(session.groupSize, 0))

    let score = 0

    if (this.matchesPreferredTime(session, placement)) score += 40
    if (preferredBuildings.length > 0 && preferredBuildings.includes(normalizeText(venueBuilding))) score += 20
    if (byGroup.some((entry) => normalizeText(getVenueBuilding(entry.venue || {})) === normalizeText(venueBuilding))) score += 20
    if (byLecturer.some((entry) => normalizeText(getVenueBuilding(entry.venue || {})) === normalizeText(venueBuilding))) score += 20
    if (sharedSlotCount > 0) score += 45 + (sharedSlotCount * 8)
    if (session.sessionType === 'Theory' && byLecturer.some((entry) => sameKey(entry.lecturerId, session.lecturerId) || (!entry.lecturerId && !session.lecturerId))) score += 25

    if (currentDayCount > 2) score -= 12 * (currentDayCount - 2)
    if (groupSessionsToday >= 3) score -= 25
    if (lecturerSessionsToday >= Math.max(1, prefs.maxSessionsPerDay)) score -= 25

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
    const candidates = this.buildCandidatePlacements(session)
    if (!candidates.length) return null

    const scored = candidates
      .map((placement) => ({ ...placement, score: this.scorePlacement(session, placement, this.state.allocations) }))
      .filter((candidate) => Number.isFinite(candidate.score))
      .sort((a, b) => b.score - a.score)

    const bestScore = scored[0]?.score
    const nearBest = scored.filter((candidate) => candidate.score >= bestScore - 6)
    // select best candidate that doesn't create a separated duplicate same-day session
    let best = null
    const shuffled = nearBest.length > 0 ? nearBest.sort(() => Math.random() - 0.5) : (scored.length ? [scored[0]] : [])
    for (const candidate of shuffled) {
      const already = (this.state.allocationsByGroup.get(session.groupId) || []).some((allocation) => sameKey(allocation.courseId, session.courseId) && sameKey(allocation.date, candidate.date))
      if (!already) { best = candidate; break }
      const existing = (this.state.allocationsByGroup.get(session.groupId) || []).filter((allocation) => sameKey(allocation.courseId, session.courseId) && sameKey(allocation.date, candidate.date))
      if (this.isPlacementContiguousWithAllocations(candidate, existing)) { best = candidate; break }
      // otherwise skip candidate
    }
    if (!best) return null

    const sharedLectureAllocation = this.findSharedTheoryLectureAllocation(session, best)
    if (sharedLectureAllocation) {
      const updated = this.mergeAllocationWithSession(sharedLectureAllocation, session)
      this.setAllocationIndexes(sharedLectureAllocation, false)
      this.state.allocations = this.state.allocations.map((allocation) => (allocation.id === sharedLectureAllocation.id ? updated : allocation))
      this.setAllocationIndexes(updated, true)
      return updated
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
      const groupIds = uniq([...getAllocationGroupKeys(matchingExisting), session.groupId])
      const groupNames = uniq([...getAllocationGroupNames(matchingExisting), session.groupName])
      const updated = {
        ...matchingExisting,
        groupIds,
        groupNames,
        groupId: matchingExisting.groupId || session.groupId,
        groupName: groupNames.join(' + '),
        groupSizeTotal: toNumber(matchingExisting.groupSizeTotal || matchingExisting.groupSize || 0) + session.groupSize,
      }
      this.setAllocationIndexes(matchingExisting, false)
      this.state.allocations = this.state.allocations.map((allocation) => (allocation.id === matchingExisting.id ? updated : allocation))
      this.setAllocationIndexes(updated, true)
      return updated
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
      groupIds: [session.groupId],
      groupName: session.groupName,
      groupNames: [session.groupName],
      groupSize: session.groupSize,
      groupSizeTotal: session.groupSize,
      building: getVenueBuilding(best.venue),
      priorityScore: this.state.priorityMap.get(session.key) ?? 0,
      lecturerPreferences: session.lecturerPreferences,
    }

    this.state.allocations.push(allocation)
    this.setAllocationIndexes(allocation, true)
    return allocation
  }

  mergeAllocationWithSession(existingAllocation, session) {
    const courseIds = uniq([...getAllocationCourseIds(existingAllocation), ...(Array.isArray(session.courseIds) ? session.courseIds : []), session.courseId].filter(Boolean).map((entry) => String(entry)))
    const courseCodes = uniq([...getAllocationCourseCodes(existingAllocation), ...(Array.isArray(session.courseCodes) ? session.courseCodes : []), session.courseCode].filter(Boolean).map((entry) => String(entry)))
    const courseNames = uniq([...getAllocationCourseNames(existingAllocation), ...(Array.isArray(session.courseNames) ? session.courseNames : []), session.courseName].filter(Boolean).map((entry) => String(entry)))
    const groupIds = uniq([...getAllocationGroupKeys(existingAllocation), ...(Array.isArray(session.groupIds) ? session.groupIds : []), session.groupId].filter(Boolean).map((entry) => String(entry)))
    const groupNames = uniq([...getAllocationGroupNames(existingAllocation), ...(Array.isArray(session.groupNames) ? session.groupNames : []), session.groupName].filter(Boolean).map((entry) => String(entry)))

    return {
      ...existingAllocation,
      courseId: existingAllocation.courseId || session.courseId,
      courseIds,
      courseCode: courseCodes.join(' + '),
      courseCodes,
      courseName: courseNames.join(' + '),
      courseNames,
      groupId: existingAllocation.groupId || session.groupId,
      groupIds,
      groupName: groupNames.join(' + '),
      groupNames,
      groupSizeTotal: toNumber(existingAllocation.groupSizeTotal || existingAllocation.groupSize || 0) + toNumber(session.groupSize, 0),
      lecturerId: existingAllocation.lecturerId || session.lecturerId || null,
      lecturerPreferences: existingAllocation.lecturerPreferences || session.lecturerPreferences,
    }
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

      const placed = this.placeSession(session)
      if (placed) {
        const restored = this.placeRecoveredAllocation(victim)
        if (restored) return placed
      }

      this.state.allocations.splice(victimIndex, 0, victim)
      this.setAllocationIndexes(victim, true)
    }

    failedPlacements.push(session)
    return null
  }

  placeRecoveredAllocation(allocation) {
    const session = {
      key: `${allocation.courseId}:${allocation.groupId}:${allocation.sessionType}:${allocation.durationHours}`,
      courseId: allocation.courseId,
      courseIds: Array.isArray(allocation.courseIds) ? allocation.courseIds : [allocation.courseId],
      courseCode: allocation.courseCode || allocation.courseId,
      courseCodes: Array.isArray(allocation.courseCodes) ? allocation.courseCodes : [allocation.courseCode || allocation.courseId],
      courseName: allocation.courseName || allocation.courseId,
      courseNames: Array.isArray(allocation.courseNames) ? allocation.courseNames : [allocation.courseName || allocation.courseId],
      courseSemesterType: allocation.semesterType,
      facultyId: allocation.facultyName,
      groupId: allocation.groupId,
      groupIds: Array.isArray(allocation.groupIds) ? allocation.groupIds : [allocation.groupId],
      groupName: allocation.groupName,
      groupNames: Array.isArray(allocation.groupNames) ? allocation.groupNames : [allocation.groupName],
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

  analyzePlacementFailure(session) {
    const venueIndex = this.buildVenueIndex()
    const blockLength = Math.max(1, Math.min(2, Number(session.durationHours || 1)))
    const venueCandidates = venueIndex.filter((venue) => this.normalizeVenueFilter(venue, session) && this.venueMeetsEquipmentRequirements(venue, session))
    const capacityLimits = venueIndex.map((venue) => toNumber(venue.capacity, 0)).filter((capacity) => capacity > 0)
    const largestCapacity = capacityLimits.length > 0 ? Math.max(...capacityLimits) : 0

    if (venueCandidates.length === 0) {
      const venueTypes = uniq(venueIndex.map((venue) => venue._type))
      const expectedTypes = session.requirements.allowedVenueTypes.join(', ')
      if (largestCapacity > 0 && toNumber(session.groupSize, 0) > largestCapacity) {
        return `all available rooms are too small for ${session.groupName}; the largest room fits ${largestCapacity} students`
      }
      if (session.requirements.requiresComputers) return 'no venue with the required computer-lab equipment was available'
      if (session.requirements.requiresScienceLab) return 'no venue with the required science-lab equipment was available'
      if (venueTypes.length > 0) return `no venue matched the required ${expectedTypes || 'venue'} type`
      return `no venue matched the class requirements for ${session.groupName}`
    }

    const slotChecks = []
    for (let dayIndex = 0; dayIndex < this.days.length; dayIndex += 1) {
      const date = this.getWeekDates()[dayIndex]
      for (let slotIndex = 0; slotIndex <= this.slots.length - blockLength; slotIndex += 1) {
        const { startTime, endTime } = normalizeSlotWindow(this.slots, slotIndex, blockLength)
        const slotKeys = []
        for (let offset = 0; offset < blockLength; offset += 1) {
          slotKeys.push(buildTimeSlotKey(date, slotIndex + offset, blockLength))
        }

        let hasVenueConflict = false
        let hasLecturerConflict = false
        let hasGroupConflict = false
        let capacityBlocked = false
        let venueTypeBlocked = false
        let equipmentBlocked = false

        for (const venue of venueCandidates.length > 0 ? venueCandidates : venueIndex) {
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
            groupKeys: [session.groupId],
          }

          const capacity = toNumber(venue.capacity, 0)
          if (capacity > 0 && placement.totalGroupSize > capacity) capacityBlocked = true
          if (!this.normalizeVenueFilter(venue, session)) venueTypeBlocked = true
          if (!this.venueMeetsEquipmentRequirements(venue, session)) equipmentBlocked = true
          if (this.isSlotOccupied(this.state.occupied.venue, venue.id, slotKeys)) hasVenueConflict = true
          if (session.lecturerId && this.isSlotOccupied(this.state.occupied.lecturer, session.lecturerId, slotKeys)) hasLecturerConflict = true
          if (this.isSlotOccupied(this.state.occupied.group, session.groupId, slotKeys)) hasGroupConflict = true
        }

        slotChecks.push({ hasVenueConflict, hasLecturerConflict, hasGroupConflict, capacityBlocked, venueTypeBlocked, equipmentBlocked })
      }
    }

    const anyVenueFitsCapacity = slotChecks.some((entry) => !entry.capacityBlocked)
    const anyVenueTypeOK = slotChecks.some((entry) => !entry.venueTypeBlocked)
    const anyEquipmentOK = slotChecks.some((entry) => !entry.equipmentBlocked)
    const anyFreeVenue = slotChecks.some((entry) => !entry.hasVenueConflict)
    const anyFreeLecturer = slotChecks.some((entry) => !entry.hasLecturerConflict)
    const anyFreeGroup = slotChecks.some((entry) => !entry.hasGroupConflict)

    if (!anyVenueFitsCapacity && largestCapacity > 0 && toNumber(session.groupSize, 0) > largestCapacity) {
      return `all available rooms are too small for ${session.groupName}; the largest room fits ${largestCapacity} students`
    }
    if (!anyVenueTypeOK && !anyEquipmentOK) {
      return 'no venue matched the required room type and equipment'
    }
    if (!anyVenueTypeOK) {
      return 'no valid venue type was available for this session'
    }
    if (!anyEquipmentOK) {
      return 'required equipment was not available in the remaining venues'
    }
    if (!anyFreeVenue) {
      return 'all candidate rooms are already booked in every available slot'
    }
    if (!anyFreeLecturer) {
      return 'the lecturer is already double-booked in all remaining slots'
    }
    if (!anyFreeGroup) {
      return 'the group is already double-booked in all remaining slots'
    }
    if (this.isInUnavailableTime(session, { startTime: '08:00', endTime: '09:00' })) {
      return 'lecturer unavailable times block the session window'
    }
    if (this.isInBreak(session, { startTime: '08:00', endTime: '09:00' })) {
      return 'lecturer break periods block the session window'
    }

    return `no valid placement remained after conflict checks for ${session.groupName}`
  }

  generate() {
    this.emitProgress('session-building', 'Building session blueprints')
    const sessions = this.buildSessions()
    this.ingestBaseAllocations()

    const totalSlots = this.days.length * this.slots.length
    const requiredSlots = sessions.reduce((total, session) => total + Math.max(1, Math.min(2, Number(session.durationHours || 1))), 0)
    const concurrentCapacity = totalSlots * Math.max(1, this.buildVenueIndex().length || 1)
    const warnings = []
    if (requiredSlots > concurrentCapacity) {
      warnings.push('Timetable demand exceeds the estimated room capacity, so some sessions may be left unplaced.')
    }

    const failedSessions = []
    this.emitProgress('heuristic-placement', 'Placing sessions with weighted scoring')
    for (const session of sessions) {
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

    this.emitProgress('quality-scoring', 'Evaluating timetable quality')
    const metrics = this.evaluate(this.state.allocations, sessions, stillFailed)
    return {
      allocations: this.state.allocations.filter((allocation) => allocation.generatedBy === 'auto'),
      warnings: [...warnings, ...stillFailed.map((session) => `Could not place ${session.courseCode} ${session.groupName}: ${this.analyzePlacementFailure(session)}`)],
      metrics,
      failedSessions: stillFailed,
      phases: ['session-building', 'constraint-filtering', 'heuristic-placement', 'conflict-recovery', 'quality-scoring'],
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
      if (startMin <= toMin('08:30')) earlyCount += 1
      if (startMin >= toMin('16:00')) lateCount += 1

      const dayCount = (this.state.occupancyCountsByDay.get(allocation.date) || 0)
      const dayPenalty = Math.max(0, dayCount - 3)
      studentConvenience += clamp(1 - (dayPenalty * 0.08) - (earlyCount * 0.05) - (lateCount * 0.05), 0, 1)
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