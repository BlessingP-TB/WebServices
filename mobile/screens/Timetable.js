import React, { useEffect, useMemo, useState } from 'react'
import { View, Text, StyleSheet, FlatList, TextInput, ActivityIndicator, ScrollView } from 'react-native'
import { PrimaryButton, Card } from '../components/UI'
import { scheduleTimetable } from '../src/universityScheduler'
import { colors } from '../src/theme'
import TimetableGrid from '../components/TimetableGrid'
import ScreenWrapper from '../components/ScreenWrapper'

function userHasCourse(user, course) {
  if (!user || !course) return false
  const userCourses = Array.isArray(user.courses) ? user.courses : []
  const courseId = String(course.id || '').toLowerCase()
  const courseCode = String(course.code || '').toLowerCase()
  return userCourses.some((entry) => {
    const normalized = String(entry || '').toLowerCase()
    return normalized === courseId || normalized === courseCode
  })
}

export default function Timetable({ db, API_BASE, user }) {
  const allocations = db?.allocations || []
  const [lecturerTimetable, setLecturerTimetable] = useState([])
  const [lecturerLoading, setLecturerLoading] = useState(false)
  const [lecturerError, setLecturerError] = useState('')
  const [query, setQuery] = useState('')
  const [generated, setGenerated] = useState(null)
  const [generating, setGenerating] = useState(false)
  const [warnings, setWarnings] = useState([])
  const [statusMessage, setStatusMessage] = useState('')
  const [lastSavedCount, setLastSavedCount] = useState(null)
  const [metrics, setMetrics] = useState(null)

  const isLecturer = String(user?.role || '').toLowerCase() === 'lecturer'
  const isAdminOrScheduler = ['admin', 'scheduler'].includes(String(user?.role || '').toLowerCase())
  const studentCourses = useMemo(() => (db?.courses || []).filter((course) => userHasCourse(user, course)), [db, user])
  const hasDatabaseSnapshot = Boolean(db && (allocations.length || (db?.courses || []).length || (db?.users || []).length))

  const lecturerCourseCodes = useMemo(() => {
    if (!isLecturer) return []
    return (db?.courses || [])
      .filter((course) => userHasCourse(user, course))
      .map((course) => course.code || course.id)
  }, [db, isLecturer, user])

  useEffect(() => {
    let active = true

    const loadLecturerTimetable = async () => {
      if (!isLecturer || !user?.id) {
        setLecturerTimetable([])
        setLecturerError('')
        return
      }

      try {
        setLecturerLoading(true)
        setLecturerError('')
        const response = await fetch(`${API_BASE.replace(/\/$/, '')}/api/lecturers/${encodeURIComponent(user.id)}/timetable`)
        const payload = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(payload.error || 'Failed to load lecturer timetable')
        if (!active) return
        const nextTimetable = Array.isArray(payload.timetable) ? payload.timetable : Array.isArray(payload.sessions) ? payload.sessions : Array.isArray(payload.allocations) ? payload.allocations : []
        setLecturerTimetable(nextTimetable)
      } catch (error) {
        if (active) {
          setLecturerError(error.message || String(error))
          setLecturerTimetable([])
        }
      } finally {
        if (active) setLecturerLoading(false)
      }
    }

    loadLecturerTimetable()
    return () => { active = false }
  }, [API_BASE, isLecturer, user?.id])

  const visibleAllocations = useMemo(() => {
    if (isLecturer) return lecturerTimetable
    if (user?.role === 'Student') {
      const matched = allocations.filter((allocation) => studentCourses.some((course) => String(course.id) === String(allocation.courseId || allocation.course_id || allocation.courseID) || String(course.code || '').toLowerCase() === String(allocation.courseCode || allocation.code || '').toLowerCase()))
      if (matched.length === 0 && allocations.length > 0) {
        return allocations
      }
      return matched
    }
    return allocations
  }, [allocations, isLecturer, lecturerTimetable, studentCourses, user?.role])

  const filtered = useMemo(() => {
    const q = String(query || '').toLowerCase()
    return visibleAllocations.filter((a) => {
      if (!q) return true
      const course = String(a.courseCode || a.courseId || a.code || '').toLowerCase()
      const venue = String(a.venueName || a.venueId || a.venue || '').toLowerCase()
      const day = String(a.date || a.day || '').toLowerCase()
      return course.includes(q) || venue.includes(q) || day.includes(q)
    })
  }, [query, visibleAllocations])

  const timetableSummary = useMemo(() => {
    const dates = filtered.map((allocation) => allocation.date).filter(Boolean)
    const uniqueDays = new Set(dates)
    const uniqueCodes = [...new Set(filtered.map((allocation) => allocation.courseCode || allocation.code || allocation.courseId).filter(Boolean))]
    return {
      sessionCount: filtered.length,
      dayCount: uniqueDays.size,
      moduleCount: uniqueCodes.length,
      uniqueCodes,
    }
  }, [filtered])

  const timetableNote = isLecturer
    ? 'Loaded from the server so you only see the modules assigned to you.'
    : user?.role === 'Student'
      ? 'Showing only modules you are registered for. If your enrolments have not loaded yet, the full timetable preview is shown.'
      : 'Showing all available allocations.'

  const showActions = isAdminOrScheduler

  return (
    <ScreenWrapper title="Timetable">
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <View style={styles.heroCard}>
          <Text style={styles.heroKicker}>Mobile timetable</Text>
          <Text style={styles.heroTitle}>Your weekly schedule</Text>
          <Text style={styles.heroSubtitle}>Everything visible here is filtered for your role, course registrations, and assigned modules.</Text>
        </View>

        {!hasDatabaseSnapshot ? (
          <Card style={styles.loadingCard}>
            <Text style={styles.loadingTitle}>Loading timetable data</Text>
            <Text style={styles.loadingText}>Waiting for the database snapshot from the backend. If this stays here, refresh the app connection.</Text>
          </Card>
        ) : null}

        <View style={styles.topRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>Weekly timetable</Text>
            <Text style={styles.pageSubtitle}>Review your sessions, filter by module or venue, and keep track of the current week.</Text>
          </View>
          <View style={styles.avatarPill}>
            <Text style={styles.avatarText}>{String(user?.name || user?.email || 'U').split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U'}</Text>
          </View>
        </View>

        <View style={styles.summaryGrid}>
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Sessions</Text>
            <Text style={styles.summaryValue}>{timetableSummary.sessionCount}</Text>
          </Card>
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Days</Text>
            <Text style={styles.summaryValue}>{timetableSummary.dayCount}</Text>
          </Card>
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Modules</Text>
            <Text style={styles.summaryValue}>{timetableSummary.moduleCount}</Text>
          </Card>
          <Card style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Role</Text>
            <Text style={styles.summaryValueSmall}>{String(user?.role || 'Guest')}</Text>
          </Card>
        </View>

        <Card style={styles.filterCard}>
          <Text style={styles.filterTitle}>Filter</Text>
          <TextInput placeholder="Filter by course, venue or date" value={query} onChangeText={setQuery} style={styles.input} placeholderTextColor={colors.subtle} />
          <Text style={styles.noteText}>{timetableNote}</Text>
        </Card>

        {isLecturer ? (
          <Card style={styles.noticeCard}>
            <View style={styles.noticeHeader}>
              {lecturerLoading ? <ActivityIndicator /> : null}
              <Text style={styles.noticeTitle}>Your lecturer timetable</Text>
            </View>
            {lecturerError ? <Text style={styles.warning}>{lecturerError}</Text> : null}
            <Text style={styles.noticeMeta}>Loaded from the server so you only see the modules assigned to you.</Text>
            {lecturerCourseCodes.length > 0 ? <Text style={styles.noticeMeta}>Assigned modules: {lecturerCourseCodes.join(', ')}</Text> : null}
          </Card>
        ) : null}

        {showActions ? (
          <Card style={styles.plannerCard}>
            <Text style={styles.filterTitle}>Planner tools</Text>
            <Text style={styles.noteText}>Generate, review, and save timetable allocations from mobile.</Text>
            <View style={{ height: 10 }} />
            <PrimaryButton icon="play-arrow" disabled={generating} title="Generate Timetable (Local)" onPress={async () => {
              if (!db) return
              setGenerating(true)
              setStatusMessage('')
              try {
                const result = scheduleTimetable({
                  courses: db.courses || [],
                  venues: db.venues || [],
                  lecturers: db.lecturers || [],
                  baseAllocations: db.allocations || [],
                })
                setGenerated(result.allocations || [])
                setWarnings(result.warnings || [])
                setMetrics(result.metrics || null)
                setStatusMessage(`Generated ${ (result.allocations || []).length } allocations (local)`)
              } catch (err) {
                setWarnings([String(err)])
              }
              setGenerating(false)
            }} />
            <View style={{ height: 8 }} />
            <PrimaryButton icon="cloud" disabled={generating} title="Generate Timetable (Server)" onPress={async () => {
              if (!db) return
              setGenerating(true)
              setStatusMessage('')
              try {
                const base = API_BASE || (db && db.apiBase) || ''
                const res = await fetch(`${base.replace(/\/$/, '')}/api/admin/generate-timetable`, {
                  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({})
                })
                const payload = await res.json()
                if (!res.ok) throw new Error(payload.error || 'Server generation failed')
                const result = payload.result || {}
                setGenerated(result.allocations || [])
                setWarnings(result.warnings || [])
                setMetrics(result.metrics || null)
                setStatusMessage(`Generated ${ (result.allocations || []).length } allocations (server)`)
              } catch (err) {
                setWarnings([String(err)])
              }
              setGenerating(false)
            }} />
            <View style={{ height: 8 }} />
            <PrimaryButton icon="save" disabled={generating} title="Save Generated to Server" onPress={async () => {
              if (!generated || !Array.isArray(generated)) {
                setWarnings(['No generated timetable to save'])
                return
              }
              setGenerating(true)
              setStatusMessage('')
              try {
                const base = API_BASE || (db && db.apiBase) || ''
                const res = await fetch(`${base.replace(/\/$/, '')}/api/admin/save-timetable`, {
                  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ allocations: generated, actorId: 'mobile' })
                })
                const payload = await res.json()
                if (!res.ok) throw new Error(payload.error || 'Save failed')
                setWarnings([])
                setStatusMessage(`Saved ${payload.createdCount || 0} allocations to server`)
                setLastSavedCount(payload.createdCount || 0)
              } catch (err) {
                setWarnings([String(err)])
                setStatusMessage('Save failed')
                setLastSavedCount(null)
              }
              setGenerating(false)
            }} />
            {generating ? <ActivityIndicator style={{ marginTop: 8 }} /> : null}
            {statusMessage ? <Text style={styles.noteText}>{statusMessage}</Text> : null}
            {lastSavedCount !== null ? <Text style={styles.noteText}>Last save: {lastSavedCount} allocations</Text> : null}
            {warnings.length > 0 ? <Text style={styles.warning}>{warnings[0]}</Text> : null}
            {metrics ? <Text style={styles.noteText}>Quality: {metrics.overall ?? 100}/100</Text> : null}
          </Card>
        ) : null}

        <Card style={styles.gridCard}>
          <TimetableGrid allocations={filtered} db={db} user={user} />
        </Card>

        {filtered.length === 0 ? (
          <Card style={styles.emptyStateCard}>
            <Text style={styles.emptyStateTitle}>No timetable items yet</Text>
            <Text style={styles.emptyStateSubtitle}>
              If you expect sessions here, refresh the app and make sure the account is connected to the backend.
            </Text>
          </Card>
        ) : null}

        <Card style={styles.listCard}>
          <Text style={styles.filterTitle}>Session list</Text>
          <Text style={styles.noteText}>Quick scan of the same filtered timetable data.</Text>
          <View style={{ height: 10 }} />
          {filtered.length ? filtered.map((item) => (
            <View key={String(item.id || item._id || `${item.courseId}-${item.startTime}-${item.date}`)} style={styles.item}>
              <Text style={styles.itemTitle}>{item.courseCode || item.code || item.courseId || 'Course'}</Text>
              <Text style={styles.itemMeta}>{item.date || item.day || ''} {item.startTime || ''} - {item.endTime || ''}</Text>
              <Text style={styles.itemMeta}>{item.venueName || item.venue || item.venueId}</Text>
            </View>
          )) : <Text style={styles.empty}>No allocations match the current filter.</Text>}
        </Card>
      </ScrollView>
    </ScreenWrapper>
  )
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 28, gap: 12 },
  heroCard: { padding: 16, backgroundColor: colors.navy, marginBottom: 0, borderRadius: 14 },
  heroKicker: { color: 'rgba(255,255,255,0.72)', textTransform: 'uppercase', letterSpacing: 1.1, fontSize: 10, fontWeight: '800' },
  heroTitle: { color: colors.white, fontSize: 22, fontWeight: '800', marginTop: 6 },
  heroSubtitle: { color: 'rgba(255,255,255,0.92)', marginTop: 8, lineHeight: 18, fontSize: 13 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pageTitle: { color: colors.text, fontSize: 22, fontWeight: '800' },
  pageSubtitle: { color: colors.subtle, marginTop: 4, lineHeight: 18 },
  avatarPill: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.white, fontWeight: '800', fontSize: 13 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  summaryCard: { flexBasis: '48%', flexGrow: 1, minWidth: '48%', marginBottom: 0, paddingVertical: 14, paddingHorizontal: 14 },
  summaryLabel: { color: colors.subtle, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  summaryValue: { color: colors.text, fontSize: 24, fontWeight: '800', marginTop: 4 },
  summaryValueSmall: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 7 },
  filterCard: { padding: 14, marginBottom: 0 },
  loadingCard: { padding: 14, backgroundColor: '#fff7ed', borderColor: '#fdba74' },
  loadingTitle: { color: colors.text, fontWeight: '800', fontSize: 15 },
  loadingText: { color: colors.subtle, marginTop: 4, lineHeight: 17, fontSize: 12 },
  filterTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  input: { borderWidth: 1, borderColor: colors.border, padding: 10, marginTop: 10, borderRadius: 10, backgroundColor: '#fff', color: colors.text },
  noteText: { color: colors.subtle, marginTop: 8, fontSize: 12, lineHeight: 17 },
  noticeCard: { padding: 14, marginBottom: 0, backgroundColor: '#eef4ff', borderColor: '#dbe7ff' },
  noticeHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noticeTitle: { fontWeight: '800', color: colors.text },
  noticeMeta: { color: colors.subtle, marginTop: 4, lineHeight: 17 },
  warning: { color: '#b45309', marginTop: 6 },
  plannerCard: { padding: 14, marginBottom: 0 },
  gridCard: { padding: 10, marginBottom: 0 },
  emptyStateCard: { padding: 16, backgroundColor: '#fff7ed', borderColor: '#fed7aa' },
  emptyStateTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  emptyStateSubtitle: { color: colors.subtle, marginTop: 6, lineHeight: 17 },
  listCard: { padding: 14, marginBottom: 0 },
  item: { padding: 12, borderRadius: 10, backgroundColor: '#fff', marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  itemTitle: { fontWeight: '700', color: colors.text },
  itemMeta: { color: colors.subtle, marginTop: 3 },
  empty: { color: colors.subtle, fontStyle: 'italic' },
})
