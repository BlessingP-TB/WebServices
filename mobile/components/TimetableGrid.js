import React, { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { colors, spacing, typography } from '../src/theme'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const SLOTS = [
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
const SESSION_COLORS = [
  { bg: '#eff6ff', border: '#3b82f6', text: '#1d4ed8', light: '#dbeafe' },
  { bg: '#f0fdfa', border: '#0d9488', text: '#0f766e', light: '#ccfbf1' },
  { bg: '#fdf4ff', border: '#a855f7', text: '#7e22ce', light: '#f3e8ff' },
  { bg: '#fff7ed', border: '#f97316', text: '#c2410c', light: '#fed7aa' },
  { bg: '#fff1f2', border: '#f43f5e', text: '#be123c', light: '#ffe4e6' },
  { bg: '#f0fdf4', border: '#22c55e', text: '#15803d', light: '#dcfce7' },
]

function toMin(value) {
  const parts = String(value || '').split(':')
  if (parts.length !== 2) return Number.NaN
  const hours = Number(parts[0])
  const minutes = Number(parts[1])
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return Number.NaN
  return hours * 60 + minutes
}

function overlaps(aStart, aEnd, bStart, bEnd) {
  const a0 = toMin(aStart)
  const a1 = toMin(aEnd)
  const b0 = toMin(bStart)
  const b1 = toMin(bEnd)
  if (![a0, a1, b0, b1].every(Number.isFinite)) return false
  return a0 < b1 && b0 < a1
}

function getWeekDatesForAnchor(anchorDate) {
  const today = new Date(anchorDate)
  const currentDay = today.getDay()
  const offset = currentDay === 0 ? -6 : 1 - currentDay
  const monday = new Date(today)
  monday.setDate(today.getDate() + offset)

  return DAYS.map((_, index) => {
    const date = new Date(monday)
    date.setDate(monday.getDate() + index)
    return date.toISOString().slice(0, 10)
  })
}

function getDayIndex(allocation) {
  if (allocation?.dayOfWeek !== undefined && allocation?.dayOfWeek !== null) {
    const index = Number(allocation.dayOfWeek)
    if (Number.isInteger(index) && index >= 0 && index < DAYS.length) return index
  }

  if (allocation?.day) {
    const dayName = String(allocation.day).toLowerCase()
    const foundIndex = DAYS.findIndex((day) => day.toLowerCase().startsWith(dayName.slice(0, 3)))
    if (foundIndex >= 0) return foundIndex
  }

  if (!allocation?.date) return null
  const date = new Date(allocation.date)
  if (Number.isNaN(date.getTime())) return null
  const idx = date.getDay()
  return idx === 0 ? 6 : idx - 1
}

function getSlotIndex(allocation) {
  const startTime = String(allocation?.startTime || '').trim()
  const endTime = String(allocation?.endTime || '').trim()
  const index = SLOTS.findIndex((slot) => overlaps(slot.label, slot.end, startTime, endTime))
  return index >= 0 ? index : 0
}

function getSlotSpan(allocation) {
  const startMin = toMin(allocation?.startTime)
  const endMin = toMin(allocation?.endTime)
  if (!Number.isFinite(startMin) || !Number.isFinite(endMin) || endMin <= startMin) return 1
  const span = Math.ceil((endMin - startMin) / 60)
  return Math.max(1, Math.min(SLOTS.length, span))
}

function hashColorKey(value) {
  return Math.abs(String(value || '').split('').reduce((sum, character) => sum + character.charCodeAt(0), 0))
}

function lookupCourse(db, allocation) {
  const courses = db?.courses || []
  return courses.find((course) => String(course.id) === String(allocation.courseId) || String(course.code || '').toLowerCase() === String(allocation.courseCode || '').toLowerCase()) || null
}

function lookupVenue(db, allocation) {
  return (db?.venues || []).find((venue) => String(venue.id) === String(allocation.venueId)) || null
}

function lookupLecturer(db, allocation) {
  return (db?.users || []).find((user) => String(user.id) === String(allocation.lecturerId)) || null
}

function normalizeAllocations(allocations, db) {
  return (allocations || [])
    .filter(Boolean)
    .map((allocation) => {
      const course = lookupCourse(db, allocation)
      const venue = lookupVenue(db, allocation)
      const lecturer = lookupLecturer(db, allocation)
      const dayIndex = getDayIndex(allocation)
      const startIndex = getSlotIndex(allocation)
      const span = getSlotSpan(allocation)

      return {
        ...allocation,
        dayIndex,
        startIndex,
        span,
        courseCode: allocation.courseCode || course?.code || allocation.courseId || 'Course',
        courseName: allocation.courseName || course?.name || course?.title || course?.code || 'Module',
        venueName: allocation.venueName || venue?.name || allocation.venueId || 'Venue',
        lecturerName: allocation.lecturerName || lecturer?.name || 'Lecturer TBA',
      }
    })
    .filter((allocation) => allocation.dayIndex !== null && allocation.dayIndex !== undefined && allocation.dayIndex >= 0 && allocation.dayIndex < DAYS.length)
    .sort((left, right) => {
      if (left.dayIndex !== right.dayIndex) return left.dayIndex - right.dayIndex
      return toMin(left.startTime) - toMin(right.startTime)
    })
}

function buildLanes(dayAllocations) {
  const lanes = []
  const sorted = [...dayAllocations].sort((left, right) => toMin(left.startTime) - toMin(right.startTime))

  for (const allocation of sorted) {
    const existingLane = lanes.find((lane) => {
      const last = lane[lane.length - 1]
      return !last || toMin(last.endTime) <= toMin(allocation.startTime)
    })

    if (existingLane) {
      existingLane.push(allocation)
    } else {
      lanes.push([allocation])
    }
  }

  return lanes.length ? lanes : [[]]
}

function SessionCard({ allocation }) {
  const colorIndex = hashColorKey(allocation.courseCode || allocation.courseId) % SESSION_COLORS.length
  const color = SESSION_COLORS[colorIndex]

  return (
    <View style={[styles.sessionCard, { backgroundColor: color.bg, borderColor: color.border, borderLeftColor: color.border }]}>
      <View style={styles.sessionTopRow}>
        <Text style={[styles.sessionCode, { color: color.text }]} numberOfLines={1}>{allocation.courseCode}</Text>
        {allocation.published ? <Text style={styles.publishedBadge}>Published</Text> : null}
      </View>
      <Text style={styles.sessionName} numberOfLines={2}>{allocation.courseName}</Text>
      <Text style={styles.sessionMeta} numberOfLines={1}>{allocation.venueName}</Text>
      <Text style={styles.sessionMeta} numberOfLines={1}>{allocation.startTime} – {allocation.endTime}</Text>
      {allocation.lecturerName ? <Text style={styles.sessionMeta} numberOfLines={1}>{allocation.lecturerName}</Text> : null}
    </View>
  )
}

function CompactSessionCard({ allocation }) {
  const colorIndex = hashColorKey(allocation.courseCode || allocation.courseId) % SESSION_COLORS.length
  const color = SESSION_COLORS[colorIndex]

  return (
    <View style={[styles.compactSessionCard, { backgroundColor: color.bg, borderColor: color.border }]}>
      <View style={styles.compactSessionTopRow}>
        <Text style={[styles.compactSessionCode, { color: color.text }]} numberOfLines={1}>{allocation.courseCode}</Text>
        {allocation.published ? <Text style={styles.publishedBadge}>Published</Text> : null}
      </View>
      <Text style={styles.compactSessionName} numberOfLines={2}>{allocation.courseName}</Text>
      <Text style={styles.compactSessionMeta} numberOfLines={1}>{allocation.startTime} – {allocation.endTime}</Text>
      <Text style={styles.compactSessionMeta} numberOfLines={1}>{allocation.venueName}</Text>
      {allocation.lecturerName ? <Text style={styles.compactSessionMeta} numberOfLines={1}>{allocation.lecturerName}</Text> : null}
    </View>
  )
}

export default function TimetableGrid({ allocations = [], db = {}, user }) {
  const { width } = useWindowDimensions()
  const isCompact = width < 720
  const normalized = useMemo(() => normalizeAllocations(allocations, db), [allocations, db])
  const weekDates = useMemo(() => {
    const dates = normalized.map((allocation) => allocation.date).filter(Boolean).sort()
    const currentWeek = getWeekDatesForAnchor(new Date())
    if (dates.some((date) => currentWeek.includes(date))) return currentWeek
    const anchorDate = dates[0] ? new Date(`${dates[0]}T00:00:00`) : new Date()
    return getWeekDatesForAnchor(anchorDate)
  }, [normalized])

  const rows = useMemo(() => DAYS.map((day, dayIndex) => {
    const dayAllocations = normalized.filter((allocation) => {
      if (allocation.date && weekDates[dayIndex] && allocation.date === weekDates[dayIndex]) return true
      return allocation.dayIndex === dayIndex
    })
    return {
      day,
      shortDay: DAY_SHORT[dayIndex],
      date: weekDates[dayIndex],
      lanes: buildLanes(dayAllocations),
    }
  }), [normalized, weekDates])

  const totalSessions = normalized.length
  const uniqueCodes = [...new Map(normalized.map((allocation) => [allocation.courseCode, allocation])).values()]

  if (isCompact) {
    return (
      <View style={styles.compactWrap}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryChips}>
            {uniqueCodes.slice(0, 5).map((allocation) => {
              const colorIndex = hashColorKey(allocation.courseCode || allocation.courseId) % SESSION_COLORS.length
              const color = SESSION_COLORS[colorIndex]
              return (
                <View key={allocation.courseCode} style={[styles.summaryChip, { backgroundColor: color.light, borderColor: color.border }]}>
                  <View style={[styles.summaryDot, { backgroundColor: color.border }]} />
                  <Text style={[styles.summaryChipText, { color: color.text }]} numberOfLines={1}>{allocation.courseCode}</Text>
                </View>
              )
            })}
          </View>
          <Text style={styles.summaryText}>{totalSessions} sessions this week</Text>
        </View>

        {rows.map((row, dayIndex) => {
          const dayAllocations = normalized.filter((allocation) => {
            if (allocation.date && row.date && allocation.date === row.date) return true
            return allocation.dayIndex === dayIndex
          })

          return (
            <View key={row.day} style={styles.compactDayCard}>
              <View style={styles.compactDayHeader}>
                <View>
                  <Text style={styles.compactDayTitle}>{row.day}</Text>
                  <Text style={styles.compactDayMeta}>{row.date ? new Date(`${row.date}T00:00:00`).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : ''}</Text>
                </View>
                <Text style={styles.compactDayCount}>{dayAllocations.length} session{dayAllocations.length === 1 ? '' : 's'}</Text>
              </View>

              {dayAllocations.length ? (
                dayAllocations.map((allocation) => (
                  <CompactSessionCard key={allocation.id || `${allocation.courseId}-${allocation.startTime}-${allocation.venueId}`} allocation={allocation} />
                ))
              ) : (
                <View style={styles.compactEmptyState}>
                  <Text style={styles.compactEmptyText}>No sessions scheduled.</Text>
                </View>
              )}
            </View>
          )
        })}

        <Text style={styles.footerNote}>Tap any session card to review details. Times shown are SAST.</Text>
      </View>
    )
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.summaryRow}>
        <View style={styles.summaryChips}>
          {uniqueCodes.slice(0, 6).map((allocation) => {
            const colorIndex = hashColorKey(allocation.courseCode || allocation.courseId) % SESSION_COLORS.length
            const color = SESSION_COLORS[colorIndex]
            return (
              <View key={allocation.courseCode} style={[styles.summaryChip, { backgroundColor: color.light, borderColor: color.border }]}>
                <View style={[styles.summaryDot, { backgroundColor: color.border }]} />
                <Text style={[styles.summaryChipText, { color: color.text }]} numberOfLines={1}>{allocation.courseCode}</Text>
              </View>
            )
          })}
        </View>
        <Text style={styles.summaryText}>{totalSessions} sessions this week</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.gridShell}>
          <View style={styles.headerRow}>
            <View style={styles.dayHeaderCell}>
              <Text style={styles.dayHeaderTitle}>Day / Time</Text>
            </View>
            {SLOTS.map((slot) => (
              <View key={slot.label} style={styles.slotHeaderCell}>
                <Text style={styles.slotHeaderTop}>{slot.label.replace(':', 'h')}</Text>
                <Text style={styles.slotHeaderBottom}>{slot.end.replace(':', 'h')}</Text>
              </View>
            ))}
          </View>

          {rows.map((row, dayIndex) => {
            const isToday = (() => {
              const today = new Date()
              const todayIndex = today.getDay() === 0 ? 6 : today.getDay() - 1
              return todayIndex === dayIndex
            })()

            return row.lanes.map((lane, laneIndex) => {
              const firstLane = laneIndex === 0
              const cells = []
              let cursor = 0

              lane.forEach((allocation) => {
                while (cursor < allocation.startIndex) {
                  cells.push(<View key={`empty-${row.day}-${laneIndex}-${cursor}`} style={[styles.emptySlot, isToday && styles.todaySlot]} />)
                  cursor += 1
                }

                cells.push(
                  <View
                    key={allocation.id || `${allocation.courseId}-${allocation.startTime}-${allocation.venueId}`}
                    style={[styles.sessionCell, { flex: allocation.span }, isToday && styles.todaySlot]}
                  >
                    <SessionCard allocation={allocation} />
                  </View>
                )
                cursor = allocation.startIndex + allocation.span
              })

              while (cursor < SLOTS.length) {
                cells.push(<View key={`tail-${row.day}-${laneIndex}-${cursor}`} style={[styles.emptySlot, isToday && styles.todaySlot]} />)
                cursor += 1
              }

              return (
                <View key={`${row.day}-${laneIndex}`} style={styles.dayRow}>
                  {firstLane ? (
                    <View style={[styles.dayLabelCell, isToday && styles.todayLabelCell]}>
                      <Text style={styles.dayLabelTitle}>{row.day}</Text>
                      <Text style={styles.dayLabelDate}>{row.date ? new Date(`${row.date}T00:00:00`).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short' }) : ''}</Text>
                    </View>
                  ) : (
                    <View style={styles.dayLabelSpacer} />
                  )}
                  <View style={styles.slotRow}>{cells}</View>
                </View>
              )
            })
          })}
        </View>
      </ScrollView>

      <Text style={styles.footerNote}>Tap any session card to review details. Times shown are SAST.</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.sm },
  compactWrap: { marginTop: spacing.sm, gap: spacing.sm },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.sm },
  summaryChips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  summaryChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  summaryDot: { width: 8, height: 8, borderRadius: 4 },
  summaryChipText: { fontSize: 11, fontWeight: '800', fontFamily: typography.fontBaseName },
  summaryText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  scrollContent: { paddingBottom: spacing.xs },
  gridShell: { borderWidth: 1, borderColor: colors.border, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface },
  headerRow: { flexDirection: 'row', backgroundColor: '#f8fafc', borderBottomWidth: 1, borderBottomColor: colors.border },
  dayHeaderCell: { width: 148, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, justifyContent: 'center' },
  dayHeaderTitle: { fontSize: 13, fontWeight: '800', color: colors.text, fontFamily: typography.fontHeadingName },
  slotHeaderCell: { width: 104, borderLeftWidth: 1, borderLeftColor: colors.border, paddingVertical: spacing.sm, alignItems: 'center', justifyContent: 'center' },
  slotHeaderTop: { fontSize: 12, fontWeight: '800', color: colors.text, fontFamily: typography.fontBaseName },
  slotHeaderBottom: { fontSize: 10, fontWeight: '700', color: colors.subtle, marginTop: 3, fontFamily: typography.fontBaseName },
  dayRow: { flexDirection: 'row', minHeight: 78, borderBottomWidth: 1, borderBottomColor: colors.border },
  dayLabelCell: { width: 148, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, backgroundColor: '#f8fafc', borderRightWidth: 1, borderRightColor: colors.border, justifyContent: 'center' },
  todayLabelCell: { backgroundColor: '#eef6ff' },
  dayLabelSpacer: { width: 148, backgroundColor: '#f8fafc', borderRightWidth: 1, borderRightColor: colors.border },
  dayLabelTitle: { fontSize: 14, fontWeight: '800', color: colors.text, fontFamily: typography.fontHeadingName },
  dayLabelDate: { marginTop: 4, fontSize: 11, color: colors.muted, fontWeight: '700', fontFamily: typography.fontBaseName },
  slotRow: { flex: 1, flexDirection: 'row' },
  emptySlot: { width: 104, borderLeftWidth: 1, borderLeftColor: colors.border, backgroundColor: '#fff' },
  todaySlot: { backgroundColor: 'rgba(11,42,92,0.02)' },
  sessionCell: { minWidth: 104, borderLeftWidth: 1, borderLeftColor: colors.border, padding: 6, backgroundColor: '#fff' },
  sessionCard: { flex: 1, minHeight: 62, borderRadius: 12, borderWidth: 1.5, borderLeftWidth: 4, paddingHorizontal: 8, paddingVertical: 7, shadowColor: '#0b2a5c', shadowOpacity: 0.08, shadowOffset: { width: 0, height: 4 }, shadowRadius: 10, elevation: 2 },
  compactDayCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: spacing.md, gap: 10, shadowColor: '#0b2a5c', shadowOpacity: 0.08, shadowOffset: { width: 0, height: 4 }, shadowRadius: 12, elevation: 2 },
  compactDayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  compactDayTitle: { color: colors.text, fontSize: 15, fontWeight: '800', fontFamily: typography.fontHeadingName },
  compactDayMeta: { color: colors.muted, fontSize: 11, fontWeight: '700', marginTop: 3, fontFamily: typography.fontBaseName },
  compactDayCount: { color: colors.primary, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  compactSessionCard: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, gap: 4 },
  compactSessionTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  compactSessionCode: { fontSize: 13, fontWeight: '800', fontFamily: typography.fontHeadingName, flex: 1 },
  compactSessionName: { fontSize: 13, fontWeight: '700', color: colors.text, lineHeight: 18, fontFamily: typography.fontBaseName },
  compactSessionMeta: { fontSize: 11, color: colors.muted, fontFamily: typography.fontBaseName },
  compactEmptyState: { paddingVertical: 8 },
  compactEmptyText: { color: colors.subtle, fontSize: 12, fontStyle: 'italic' },
  sessionTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sessionCode: { fontSize: 12, fontWeight: '800', fontFamily: typography.fontHeadingName, flex: 1 },
  publishedBadge: { fontSize: 9, fontWeight: '800', color: '#166534', backgroundColor: '#dcfce7', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  sessionName: { fontSize: 11, fontWeight: '700', color: colors.text, lineHeight: 15, marginTop: 3, fontFamily: typography.fontBaseName },
  sessionMeta: { fontSize: 10, color: colors.muted, marginTop: 2, fontFamily: typography.fontBaseName },
  footerNote: { marginTop: spacing.sm, textAlign: 'center', color: colors.muted, fontSize: 11, fontFamily: typography.fontBaseName },
})
