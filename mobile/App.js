import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, ScrollView, StatusBar, StyleSheet, Text, TextInput, View, Pressable, Modal } from 'react-native'
import Constants from 'expo-constants'
import { colors, spacing, typography } from './src/theme'
import Container from './src/components/Container'
import Button from './src/components/Button'
import Card from './src/components/Card'
import Sidebar from './src/components/Sidebar'
import SystemIcon from './src/lib/SystemIcon'
import useResponsive from './src/hooks/useResponsive'
import Venues from './screens/Venues'
import Users from './screens/Users'
import Courses from './screens/Courses'
import Notifications from './screens/Notifications'
import Timetable from './screens/Timetable'
import Profile from './screens/Profile'
import FacultyManagement from './screens/FacultyManagement'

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

function getApiBase() {
  const envBase = process.env.EXPO_PUBLIC_API_BASE_URL
  if (envBase) return envBase
  return getHostApiBase()
}

function getHostApiBase() {
  const hostUri = Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoGo?.debuggerHost || Constants.manifest?.debuggerHost
  const host = hostUri?.split(':')?.[0]
  if (host && host !== 'localhost' && host !== '127.0.0.1') return `http://${host}:3001`
  if (process.env.EXPO_OS === 'android') return 'http://10.0.2.2:3001'
  return 'http://localhost:3001'
}

const API_BASE_CANDIDATES = Array.from(new Set([
  process.env.EXPO_PUBLIC_API_BASE_URL,
  getHostApiBase(),
  'http://10.0.2.2:3001',
  'http://localhost:3001',
].filter(Boolean))).map((base) => String(base).replace(/\/$/, ''))

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 6500) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { ...options, signal: controller.signal })
    const payload = await response.json().catch(() => ({}))
    return { response, payload }
  } finally {
    clearTimeout(timeout)
  }
}

async function requestJson(path, options = {}, candidates = API_BASE_CANDIDATES) {
  let lastError = null
  for (const base of candidates) {
    try {
      return { base, ...(await fetchJsonWithTimeout(`${base}${path}`, options)) }
    } catch (error) {
      lastError = error
    }
  }
  throw lastError || new Error('Unable to reach the LabSync backend.')
}

export default function App() {
  const [email, setEmail] = useState('lmoyo@tut.ac.za')
  const [password, setPassword] = useState('demo')
  const [loading, setLoading] = useState(false)
  const [user, setUser] = useState(null)
  const [db, setDb] = useState(null)
  const [apiBase, setApiBase] = useState(API_BASE_CANDIDATES[0])
  const [activeTab, setActiveTab] = useState('overview')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [notifyForm, setNotifyForm] = useState({ to: '', title: '', message: '' })
  const [sendingNotification, setSendingNotification] = useState(false)

  const responsive = useResponsive()
  const titleSize = responsive.isTablet ? 34 : responsive.isSmallPhone ? 22 : 30

  const FEATURE_CARDS = [
    { title: 'Smart Scheduling', description: 'Conflict-aware allocations for classes, labs, and venues.' },
    { title: 'Campus Visibility', description: 'A fast mobile view of timetable, rooms, and notifications.' },
    { title: 'Role-Based Access', description: 'Staff and students get the right tools for their role.' },
  ]

  const dashboardStats = useMemo(() => {
    const venues = db?.venues || []
    const users = db?.users || []
    const lecturers = users.filter((u) => String(u.role || '').toLowerCase() === 'lecturer')
    const students = users.filter((u) => String(u.role || '').toLowerCase() === 'student')
    return [
      { label: 'Total Venues', value: venues.length },
      { label: 'Labs', value: venues.filter((v) => String(v.type || '').toLowerCase().includes('lab')).length },
      { label: 'Lecturers', value: lecturers.length },
      { label: 'Students', value: students.length },
    ]
  }, [db])

  const recentModules = useMemo(() => (db?.courses || []).slice(0, 4), [db])
  const venueSummary = useMemo(() => (db?.venues || []).slice(0, 8), [db])
  const users = useMemo(() => db?.users || [], [db])
  const venues = useMemo(() => db?.venues || [], [db])
  const courses = useMemo(() => db?.courses || [], [db])
  const academicCourses = useMemo(() => db?.academicCourses || [], [db])
  const faculties = useMemo(() => db?.faculties || [], [db])
  const allocations = useMemo(() => db?.allocations || [], [db])
  const roomRequests = useMemo(() => db?.roomRequests || [], [db])
  const [academicCourseQuery, setAcademicCourseQuery] = useState('')
  const [allocationQuery, setAllocationQuery] = useState('')
  const [archiveQuery, setArchiveQuery] = useState('')
  const [reportMode, setReportMode] = useState('allocations')
  const [roomRequestForm, setRoomRequestForm] = useState({
    roomType: 'Lecture Hall',
    module: '',
    students: '',
    date: '',
    start: '',
    end: '',
    reason: '',
    routedTo: 'scheduler',
    manualReceiver: '',
  })
  const [roomRequestSubmitting, setRoomRequestSubmitting] = useState(false)

  const todayKey = useMemo(() => {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }, [])

  const todayLabel = useMemo(() => new Date().toLocaleDateString('en-US', { weekday: 'long' }), [])

  const unreadNotifications = useMemo(() => {
    if (!db?.notifications?.length || !user) return 0
    return db.notifications.filter((n) => {
      const audienceMatches = n.toRole === 'All' || n.toRole === user.role || n.toUserId === user.id
      return audienceMatches && !(n.readBy || []).includes(user.id)
    }).length
  }, [db, user])

  const venueUsage = useMemo(() => {
    const venues = db?.venues || []
    const allocations = db?.allocations || []
    const venueMap = new Map(venues.map((venue) => [venue.id, venue]))
    const grouped = new Map()

    allocations.forEach((allocation) => {
      const venueId = allocation.venueId || allocation.venue_id
      if (!venueId) return
      if (!grouped.has(venueId)) {
        grouped.set(venueId, { venue: venueMap.get(venueId), count: 0 })
      }
      grouped.get(venueId).count += 1
    })

    const usedVenues = Array.from(grouped.values()).sort((a, b) => b.count - a.count)
    return {
      total: venues.length,
      used: usedVenues.length,
      percent: venues.length ? Math.round((usedVenues.length / venues.length) * 100) : 0,
      usedVenues,
    }
  }, [db])

  const todayAllocations = useMemo(() => {
    const allocations = (db?.allocations || []).filter((allocation) => String(allocation.date || '').slice(0, 10) === todayKey)
    const courseMap = new Map((db?.courses || []).map((course) => [course.id, course]))
    const venueMap = new Map((db?.venues || []).map((venue) => [venue.id, venue]))

    return allocations
      .slice()
      .sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')))
      .map((allocation) => {
        const course = courseMap.get(allocation.courseId)
        const venue = venueMap.get(allocation.venueId)
        return {
          id: allocation.id,
          code: course?.code || allocation.courseId || 'Module',
          name: course?.title || course?.name || course?.code || 'Module',
          venue: venue?.name || allocation.venueId || 'Venue',
          time: allocation.startTime && allocation.endTime ? `${allocation.startTime} - ${allocation.endTime}` : '',
        }
      })
  }, [db, todayKey])

  const venueHighlights = venueUsage.usedVenues.slice(0, 2)
  const facultyNames = useMemo(() => {
    const names = new Set()
    faculties.forEach((faculty) => {
      const name = faculty.name || faculty.facultyName
      if (name) names.add(String(name))
    })
    courses.forEach((course) => {
      const name = course.facultyName || course.faculty || course.department
      if (name) names.add(String(name))
    })
    return Array.from(names)
  }, [courses, faculties])

  const activeAllocations = useMemo(() => allocations.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || ''))), [allocations])
  const latestRoomRequests = useMemo(() => roomRequests.slice().slice(0, 6), [roomRequests])
  const studentCourses = useMemo(() => courses.filter((course) => {
    if (!user) return false
    return userHasCourse(user, course)
  }), [courses, user])
  const studentTodayAllocations = useMemo(() => {
    if (!user) return []
    return todayAllocations.filter((allocation) => studentCourses.some((course) => course.id === allocation.courseId))
  }, [studentCourses, todayAllocations, user])
  const filteredAcademicCourses = useMemo(() => {
    const query = String(academicCourseQuery || '').trim().toLowerCase()
    if (!query) return academicCourses
    return academicCourses.filter((item) => {
      const name = String(item.name || item.title || '').toLowerCase()
      const faculty = String(item.facultyName || item.facultyId || '').toLowerCase()
      return name.includes(query) || faculty.includes(query)
    })
  }, [academicCourses, academicCourseQuery])
  const filteredAllocations = useMemo(() => {
    const query = String(allocationQuery || '').trim().toLowerCase()
    if (!query) return activeAllocations
    return activeAllocations.filter((allocation) => {
      const course = courses.find((entry) => entry.id === allocation.courseId)
      const venue = venues.find((entry) => entry.id === allocation.venueId)
      const lecturer = users.find((entry) => entry.id === allocation.lecturerId)
      return [allocation.courseId, course?.code, course?.name, venue?.name, lecturer?.name, allocation.date, allocation.startTime, allocation.endTime]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    })
  }, [allocationQuery, activeAllocations, courses, users, venues])
  const archivedAllocations = useMemo(() => activeAllocations.filter((allocation) => String(allocation.date || '') < todayKey), [activeAllocations, todayKey])
  const filteredArchives = useMemo(() => {
    const query = String(archiveQuery || '').trim().toLowerCase()
    if (!query) return archivedAllocations
    return archivedAllocations.filter((allocation) => {
      const course = courses.find((entry) => entry.id === allocation.courseId)
      const venue = venues.find((entry) => entry.id === allocation.venueId)
      return [allocation.courseId, course?.code, course?.name, venue?.name, allocation.date, allocation.startTime, allocation.endTime]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    })
  }, [archiveQuery, archivedAllocations, courses, venues])
  const reportRows = useMemo(() => {
    if (reportMode === 'users') {
      return users.map((entry) => ({
        id: entry.id,
        title: entry.name || 'User',
        meta: `${entry.email || 'No email'} • ${entry.role || 'User'}`,
        badge: entry.role || 'User',
      }))
    }

    return allocations.map((allocation) => {
      const course = courses.find((entry) => entry.id === allocation.courseId)
      const venue = venues.find((entry) => entry.id === allocation.venueId)
      const lecturer = users.find((entry) => entry.id === allocation.lecturerId)
      return {
        id: allocation.id,
        title: course?.code || allocation.courseId || 'Allocation',
        meta: `${course?.name || 'Module'} • ${venue?.name || 'Venue'} • ${lecturer?.name || 'Lecturer'}`,
        badge: `${allocation.date || 'Date'} ${allocation.startTime || ''} ${allocation.endTime || ''}`.trim(),
      }
    })
  }, [allocations, courses, reportMode, users, venues])

  const submitRoomRequest = async () => {
    const request = {
      requester: user?.name || user?.email || 'Lecturer',
      module: roomRequestForm.module.trim(),
      roomType: roomRequestForm.roomType.trim(),
      date: roomRequestForm.date.trim(),
      time: `${roomRequestForm.start.trim()} - ${roomRequestForm.end.trim()}`,
      students: roomRequestForm.students.trim(),
      reason: roomRequestForm.reason.trim(),
      routedTo: roomRequestForm.routedTo,
      receiverLecturer: roomRequestForm.routedTo === 'lecturer' ? roomRequestForm.manualReceiver : '',
    }

    if (!request.roomType || !request.module || !request.date || !roomRequestForm.start || !roomRequestForm.end || !request.students || !request.reason) {
      Alert.alert('Validation', 'Please complete all required fields.')
      return
    }
    if (request.routedTo === 'lecturer' && !request.receiverLecturer) {
      Alert.alert('Validation', 'Select a lecturer to route to.')
      return
    }

    try {
      setRoomRequestSubmitting(true)
      const response = await fetch(`${apiBase}/api/room-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'Failed to submit request')

      const createdRequest = payload.request || { ...request, id: `rr-${Date.now()}`, status: 'Pending', sentDate: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) }
      setDb((current) => ({
        ...current,
        roomRequests: [...(current?.roomRequests || []), createdRequest],
      }))
      setRoomRequestForm({ roomType: 'Lecture Hall', module: '', students: '', date: '', start: '', end: '', reason: '', routedTo: 'scheduler', manualReceiver: '' })
      Alert.alert('Success', 'Room request submitted.')
    } catch (error) {
      Alert.alert('Submit failed', error.message || String(error))
    } finally {
      setRoomRequestSubmitting(false)
    }
  }
  const campusLabel = String(user?.campus || user?.profile?.campus || 'Campus').replace(/\b\w/g, (char) => char.toUpperCase())
  const isLecturer = String(user?.role || '').toLowerCase() === 'lecturer'
  const isAdminOrScheduler = ['admin', 'scheduler'].includes(String(user?.role || '').toLowerCase())
  const assignedModules = useMemo(() => courses.filter((course) => userHasCourse(user, course)), [courses, user])
  const otherLecturers = useMemo(() => users.filter((entry) => String(entry.role || '').toLowerCase() === 'lecturer' && entry.id !== user?.id), [user, users])
  const notifyRecipientOptions = useMemo(() => {
    if (!user) return []

    if (isLecturer) {
      return [
        { value: 'role:Lecturer', label: 'All Lecturers' },
        ...otherLecturers.map((entry) => ({ value: `user:${entry.id}`, label: `Lecturer: ${entry.name}` })),
        ...assignedModules.map((course) => ({ value: `course:${course.id}`, label: `Students in ${course.code} — ${course.title || course.name || course.code}` })),
      ]
    }

    return [
      { value: 'role:Student', label: 'All Students' },
      { value: 'role:Lecturer', label: 'All Lecturers' },
      { value: 'role:Scheduler', label: 'All Schedulers' },
      { value: 'role:Admin', label: 'All Admins' },
      ...users.map((entry) => ({ value: `user:${entry.id}`, label: `${entry.role || 'User'}: ${entry.name}` })),
      ...courses.map((course) => ({ value: `course:${course.id}`, label: `Students in ${course.code} — ${course.title || course.name || course.code}` })),
    ]
  }, [assignedModules, courses, isLecturer, otherLecturers, user, users])

  const sendNotification = async () => {
    if (!user) return
    if (!notifyForm.to || !notifyForm.title || !notifyForm.message.trim()) {
      Alert.alert('Validation', 'Fill all fields.')
      return
    }

    const [type, value] = String(notifyForm.to).split(':')
    const title = notifyForm.title.trim()
    const message = notifyForm.message.trim()

    if (isLecturer) {
      try {
        setSendingNotification(true)

        if (type === 'role' && value === 'Lecturer') {
          const response = await fetch(`${apiBase}/api/lecturer/notifications`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lecturerId: user.id, actorId: user.id, recipientType: 'lecturers', title, message }),
          })
          const payload = await response.json().catch(() => ({}))
          if (!response.ok || !payload.success) throw new Error(payload.error || 'Failed to send lecturer notification.')
          setNotifyForm({ to: '', title: '', message: '' })
          await loadDb()
          Alert.alert('Success', `Notification sent to ${payload.recipientCount} lecturer${payload.recipientCount === 1 ? '' : 's'}.`)
          return
        }

        if (type === 'user') {
          const lecturerRecipient = otherLecturers.find((entry) => entry.id === value)
          if (!lecturerRecipient) {
            Alert.alert('Validation', 'Select a lecturer from the list.')
            return
          }

          const response = await fetch(`${apiBase}/api/lecturer/notifications`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lecturerId: user.id, actorId: user.id, recipientType: 'lecturer', recipientUserId: lecturerRecipient.id, title, message }),
          })
          const payload = await response.json().catch(() => ({}))
          if (!response.ok || !payload.success) throw new Error(payload.error || 'Failed to send lecturer notification.')
          setNotifyForm({ to: '', title: '', message: '' })
          await loadDb()
          Alert.alert('Success', `Notification sent to ${payload.recipients?.[0]?.userName || 'the lecturer'}.`)
          return
        }

        if (type !== 'course') {
          Alert.alert('Validation', 'Lecturers can only message an assigned module or all lecturers.')
          return
        }

        const course = assignedModules.find((entry) => entry.id === value)
        if (!course) {
          Alert.alert('Validation', 'Select one of your assigned modules.')
          return
        }

        const response = await fetch(`${apiBase}/api/lecturer/notifications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lecturerId: user.id, actorId: user.id, recipientType: 'students', courseId: course.id, title, message }),
        })
        const payload = await response.json().catch(() => ({}))
        if (!response.ok || !payload.success) throw new Error(payload.error || 'Failed to send module notification.')
        setNotifyForm({ to: '', title: '', message: '' })
        await loadDb()
        Alert.alert('Success', `Notification sent to ${payload.recipientCount} student${payload.recipientCount === 1 ? '' : 's'}.`)
      } catch (error) {
        Alert.alert('Send failed', error.message || String(error))
      } finally {
        setSendingNotification(false)
      }
      return
    }

    const createdAt = new Date().toISOString()
    if (type === 'course') {
      const course = courses.find((entry) => entry.id === value)
      const enrolledStudents = users.filter((entry) => String(entry.role || '').toLowerCase() === 'student' && (entry.courses || []).some((courseId) => String(courseId) === String(value)))
      if (!enrolledStudents.length) {
        Alert.alert('Validation', 'No students are linked to that module/course.')
        return
      }

      const scopedMessage = `${message}${message ? ' ' : ''}[Module: ${course?.code || value}]`
      setDb((current) => {
        const notifications = [...(current?.notifications || [])]
        enrolledStudents.forEach((student) => {
          notifications.push({
            id: `n-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
            fromUserId: user.id,
            toRole: 'Student',
            toUserId: student.id,
            title,
            message: scopedMessage,
            createdAt,
            readBy: [],
          })
        })
        return { ...current, notifications }
      })
      setNotifyForm({ to: '', title: '', message: '' })
      Alert.alert('Success', `Notification sent to ${enrolledStudents.length} student${enrolledStudents.length === 1 ? '' : 's'}.`)
      return
    }

    if (type === 'role') {
      const recipients = users.filter((entry) => String(entry.role || '').toLowerCase() === String(value || '').toLowerCase())
      if (!recipients.length) {
        Alert.alert('Validation', 'No recipients matched that role.')
        return
      }

      setDb((current) => {
        const notifications = [...(current?.notifications || [])]
        recipients.forEach((recipient) => {
          notifications.push({
            id: `n-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
            fromUserId: user.id,
            toRole: recipient.role,
            toUserId: recipient.id,
            title,
            message,
            createdAt,
            readBy: [],
          })
        })
        return { ...current, notifications }
      })
      setNotifyForm({ to: '', title: '', message: '' })
      Alert.alert('Success', `Notification sent to ${recipients.length} user${recipients.length === 1 ? '' : 's'}.`)
      return
    }

    if (type === 'user') {
      const recipient = users.find((entry) => entry.id === value)
      if (!recipient) {
        Alert.alert('Validation', 'Select a user from the list.')
        return
      }

      setDb((current) => ({
        ...current,
        notifications: [
          ...(current?.notifications || []),
          {
            id: `n-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
            fromUserId: user.id,
            toRole: recipient.role || 'All',
            toUserId: recipient.id,
            title,
            message,
            createdAt,
            readBy: [],
          },
        ],
      }))
      setNotifyForm({ to: '', title: '', message: '' })
      Alert.alert('Success', 'Notification sent.')
    }
  }

  const renderSummaryCards = (items) => (
    <View style={[styles.statsRow, responsive.isPhone && styles.statsRowPhone]}>
      {items.map((item) => (
        <Card key={item.label} style={[styles.statCard, responsive.isPhone && styles.statCardPhone]}>
          <Text style={[styles.statLabel, responsive.isPhone && styles.statLabelPhone]}>{item.label.toUpperCase()}</Text>
          <Text style={[styles.statValue, responsive.isPhone && styles.statValuePhone]}>{item.value}</Text>
        </Card>
      ))}
    </View>
  )

  const userInitials = String(user?.name || user?.email || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'U'
  const openAccountCard = () => setAccountOpen(true)
  const closeAccountCard = () => setAccountOpen(false)

  const renderStudentPhoneOverview = () => {
    const quoteIndex = Math.abs(String(user?.id || user?.email || 'student').split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)) % 6
    const quoteCards = [
      'Don\'t watch the clock; do what it does. Keep going.',
      'It always seems impossible until it\'s done.',
      'Success is not final, failure is not fatal.',
      'Small steps every day lead to big results.',
      'The future belongs to those who prepare for it.',
      'Keep going, because progress compounds.',
    ]

    return (
      <>
        <View style={styles.studentTopRow}>
          <Text style={styles.phoneOverviewTitle}>Overview</Text>
          <Pressable onPress={openAccountCard} hitSlop={10} accessibilityRole="button" accessibilityLabel="Open profile">
            <View style={styles.phoneAvatar}>
              <Text style={styles.phoneAvatarText}>{userInitials}</Text>
            </View>
          </Pressable>
        </View>

        <View style={styles.phoneVisibilityBanner}>
          <Text style={styles.phoneVisibilityKicker}>LabSync mobile</Text>
          <Text style={styles.phoneVisibilityTitle}>Your dashboard is loaded</Text>
          <Text style={styles.phoneVisibilitySubtitle}>This banner stays visible on phone even if lower content is still loading.</Text>
        </View>

        <Card style={styles.studentHeroCard}>
          <Text style={styles.studentHeroTitle}>Welcome back, {String(user?.name || 'Student').split(' ')[0]}!</Text>
          <Text style={styles.studentHeroSubtitle}>Here\'s your day at a glance — make it count.</Text>
        </Card>

        <Card style={styles.studentQuoteCard}>
          <Text style={styles.studentQuoteLabel}>Quote of the day</Text>
          <Text style={styles.studentQuoteText}>“{quoteCards[quoteIndex]}”</Text>
          <Text style={styles.studentQuoteAuthor}>— LabSync Daily</Text>
        </Card>

        <View style={styles.phoneStatGrid}>
          <Card style={styles.phoneStatCard}>
            <Text style={styles.phoneStatLabel}>My Courses</Text>
            <Text style={styles.phoneStatValue}>{studentCourses.length}</Text>
          </Card>
          <Card style={styles.phoneStatCard}>
            <Text style={styles.phoneStatLabel}>Today\'s Sessions</Text>
            <Text style={styles.phoneStatValue}>{studentTodayAllocations.length}</Text>
          </Card>
          <Card style={styles.phoneStatCard}>
            <Text style={styles.phoneStatLabel}>Week Day</Text>
            <Text style={styles.phoneStatValue}>{new Date().toLocaleDateString('en-US', { weekday: 'short' })}</Text>
          </Card>
          <Card style={styles.phoneStatCard}>
            <Text style={styles.phoneStatLabel}>Campus</Text>
            <Text style={[styles.phoneStatValue, styles.phoneCampusValue]}>{campusLabel}</Text>
          </Card>
        </View>

        <Card style={styles.studentScheduleCard}>
          <View style={styles.studentSectionHeader}>
            <Text style={styles.phoneSectionTitle}>Today — {todayLabel}</Text>
            <Text style={styles.studentSectionMeta}>{studentCourses.length} enrolled module{studentCourses.length === 1 ? '' : 's'}</Text>
          </View>

          {studentTodayAllocations.length ? (
            studentTodayAllocations.map((allocation, index) => (
              <View key={allocation.id || `${allocation.courseId}-${index}`} style={[styles.studentSessionRow, index !== studentTodayAllocations.length - 1 && styles.studentSessionDivider]}>
                <View style={styles.studentSessionIconWrap}>
                  <SystemIcon name="coffee" size={16} color={colors.blue} />
                </View>
                <View style={styles.studentSessionBody}>
                  <Text style={styles.studentSessionTitle}>{allocation.code || allocation.courseId || 'Module'}</Text>
                  <Text style={styles.studentSessionMeta}>{allocation.time || `${allocation.startTime || '--:--'} - ${allocation.endTime || '--:--'}`}{allocation.venue ? ` • ${allocation.venue}` : ''}</Text>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.studentEmptyWrap}>
              <SystemIcon name="coffee" size={26} color={colors.blue} />
              <Text style={styles.studentEmptyTitle}>No scheduled sessions today.</Text>
              <Text style={styles.studentEmptySubtitle}>Use the time to review your notes or get ahead on assignments!</Text>
            </View>
          )}
        </Card>
      </>
    )
  }

  const renderPhoneOverview = () => (
    <>
      <View style={styles.phoneOverviewTopRow}>
        <Text style={styles.phoneOverviewTitle}>Overview</Text>
        {user ? (
          <Pressable onPress={openAccountCard} hitSlop={10} accessibilityRole="button" accessibilityLabel="Open profile">
            <View style={styles.phoneAvatar}>
              <Text style={styles.phoneAvatarText}>{userInitials}</Text>
            </View>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.phoneVisibilityBanner}>
        <Text style={styles.phoneVisibilityKicker}>LabSync mobile</Text>
        <Text style={styles.phoneVisibilityTitle}>Your dashboard is loaded</Text>
        <Text style={styles.phoneVisibilitySubtitle}>This banner stays visible on phone even if lower content is still loading.</Text>
      </View>

      <View style={styles.phoneHeroCard}>
        <Text style={styles.phoneHeroTitle}>Scheduler Dashboard</Text>
        <Text style={styles.phoneHeroSubtitle}>Timetable planning, conflict resolution, and faculty timetable control.</Text>
      </View>

      <View style={styles.phoneStatGrid}>
        {dashboardStats.map((item) => (
          <Card key={item.label} style={styles.phoneStatCard}>
            <Text style={styles.phoneStatLabel}>{item.label}</Text>
            <Text style={styles.phoneStatValue}>{item.value}</Text>
          </Card>
        ))}
      </View>

      <Card style={styles.phoneUserCard}>
        <View style={styles.phoneUserHeader}>
          <View>
            <Text style={styles.phoneUserName}>{user?.name || user?.email || 'Signed In'}</Text>
            <Text style={styles.phoneUserRole}>Role: {user?.role || 'Guest'}</Text>
          </View>
          <Button variant="secondary" onPress={signOut} style={styles.phoneSignOutButton}>Sign Out</Button>
        </View>

        <View style={styles.phoneDivider} />

        <Text style={styles.phoneSectionTitle}>Recent Modules</Text>
        <Card style={styles.phoneMiniTableCard}>
          <View style={styles.moduleTableHeader}>
            <Text style={[styles.tableLabel, styles.codeColumn]}>CODE</Text>
            <Text style={[styles.tableLabel, styles.moduleColumn]}>MODULE NAME</Text>
            <Text style={[styles.tableLabel, styles.facultyColumn]}>FACULTY</Text>
          </View>
          {recentModules.length ? recentModules.map((m, i) => (
            <View key={`${m.id || m.code || i}`} style={styles.moduleTableRow}>
              <View style={styles.cellBlock}>
                <Text style={styles.tableValue}>{m.code}</Text>
              </View>
              <View style={[styles.cellBlock, styles.moduleColumn]}>
                <Text style={styles.tableValue}>{m.title || m.name || m.code}</Text>
              </View>
              <View style={[styles.cellBlock, styles.facultyColumn]}>
                <Text style={styles.tableValue}>{m.faculty || m.department || '—'}</Text>
              </View>
            </View>
          )) : <Text style={styles.helperText}>No recent modules</Text>}
        </Card>
      </Card>
    </>
  )

  const renderCompactList = (title, rows, emptyText, renderRow) => (
    <Card style={styles.sectionCard}>
      <Text style={[styles.sectionCardTitle, responsive.isPhone && styles.sectionCardTitlePhone]}>{title}</Text>
      {rows.length ? rows.map(renderRow) : <Text style={styles.helperText}>{emptyText}</Text>}
    </Card>
  )

  const ROLE_TABS = {
    Admin: ['overview', 'venues', 'users', 'faculties', 'academicCourses', 'courses', 'reports', 'notify', 'settings'],
    Scheduler: ['overview', 'allocations', 'archives', 'room-requests', 'notifications', 'notify', 'settings'],
    Lecturer: ['overview', 'modules', 'room-request', 'notifications', 'notify', 'settings'],
    Student: ['overview', 'timetable', 'notifications', 'settings'],
  }

  const TAB_LABELS = {
    overview: 'Overview', venues: 'Venues', users: 'Users', faculties: 'Faculty Management', academicCourses: 'Academic Courses',
    courses: 'Module Management', reports: 'Reports', notify: 'Notify', settings: 'Settings', allocations: 'Allocations',
    archives: 'Archives', 'room-requests': 'Room Requests', notifications: 'Notifications', modules: 'Modules', 'room-request': 'Room Request',
    timetable: 'Timetable'
  }

  const loadDb = useCallback(async () => {
    try {
      const { response: res, payload } = await requestJson('/api/db')
      if (!res.ok) return
      setDb(payload)
    } catch (e) { setDb(null) }
  }, [])

  useEffect(() => { loadDb() }, [loadDb])

  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        for (const base of API_BASE_CANDIDATES) {
          try {
            const { response } = await fetchJsonWithTimeout(`${base}/health`, { method: 'GET' }, 2500)
            if (response.ok && mounted) {
              setApiBase(base)
              return
            }
          } catch {
            // try next base
          }
        }
      } finally {
        if (mounted && API_BASE_CANDIDATES[0]) setApiBase((current) => current || API_BASE_CANDIDATES[0])
      }
    })()
    return () => { mounted = false }
  }, [])

  const signIn = async () => {
    setLoading(true)
    try {
      const { response: res, payload, base } = await requestJson('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      if (base && base !== apiBase) setApiBase(base)
      if (!res.ok) throw new Error(payload.error || 'Invalid credentials')
      setUser(payload.user)
      setActiveTab('overview')
      setMobileNavOpen(false)
      Alert.alert('Signed in', `Welcome ${payload.user?.name || payload.user?.email}`)
    } catch (err) { Alert.alert('Sign in failed', err.message || String(err)) } finally { setLoading(false) }
  }

  const signOut = () => {
    setUser(null)
    setActiveTab('overview')
    setMobileNavOpen(false)
  }
  const selectTab = (tab) => {
    setActiveTab(tab)
    setMobileNavOpen(false)
  }
  useEffect(() => {
    if (responsive.isPhone) {
      setMobileNavOpen(false)
    }
  }, [activeTab, responsive.isPhone])

  const userRole = user?.role || 'Student'
  const tabs = ROLE_TABS[userRole] || ROLE_TABS.Student

  const renderOverview = () => (
    responsive.isPhone ? (
      <>{user?.role === 'Student' ? renderStudentPhoneOverview() : renderPhoneOverview()}</>
    ) : (
      <>
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>Admin Dashboard</Text>
          <Text style={styles.bannerSubtitle}>Full system oversight — venues, users, courses, and reporting.</Text>
        </View>

        <View style={{ height: spacing.md }} />

        {renderSummaryCards(dashboardStats)}

        <Card style={styles.panel}>
          {!user ? (
            <>
              <Text style={styles.label}>Email</Text>
              <TextInput value={email} onChangeText={setEmail} style={styles.input} />
              <Text style={styles.label}>Password</Text>
              <TextInput value={password} onChangeText={setPassword} secureTextEntry style={styles.input} />
              <Button variant="primary" onPress={signIn} disabled={loading}>{loading ? 'Signing In...' : 'Login'}</Button>
            </>
          ) : (
            <>
              <View style={styles.userSummaryRow}>
                <View>
                  <Text style={styles.signedInName}>{user.name || user.email}</Text>
                  <Text style={styles.helperText}>Role: {user.role}</Text>
                </View>
                <Button variant="secondary" onPress={signOut}>Sign Out</Button>
              </View>

              <View style={styles.dashboardBlock}>
                <Text style={styles.sectionTitle}>Recent Modules</Text>
                <Card style={styles.sectionCard}>
                  <View style={styles.moduleTableHeader}>
                    <Text style={[styles.tableLabel, styles.codeColumn]}>CODE</Text>
                    <Text style={[styles.tableLabel, styles.moduleColumn]}>MODULE NAME</Text>
                    <Text style={[styles.tableLabel, styles.facultyColumn]}>FACULTY</Text>
                  </View>
                  {recentModules.length ? recentModules.map((m, i) => (
                    <View key={`${m.id || m.code || i}`} style={styles.moduleTableRow}>
                      <View style={styles.cellBlock}>
                        <Text style={styles.tableValue}>{m.code}</Text>
                      </View>
                      <View style={[styles.cellBlock, styles.moduleColumn]}>
                        <Text style={styles.tableValue}>{m.title || m.name || m.code}</Text>
                      </View>
                      <View style={[styles.cellBlock, styles.facultyColumn]}>
                        <Text style={styles.tableValue}>{m.faculty || m.department || '—'}</Text>
                      </View>
                    </View>
                  )) : <Text style={styles.helperText}>No recent modules</Text>}
                </Card>

                <View style={{ height: spacing.lg }} />

                <Text style={styles.sectionTitle}>Venues Utilized</Text>
                <Card style={styles.sectionCard}>
                  <View style={styles.utilizationSummary}>
                    <Text style={styles.utilizationHeadline}>{venueUsage.used} of {venueUsage.total} venues in use</Text>
                    <Text style={styles.utilizationSubhead}>{venueUsage.percent}% utilization rate</Text>
                  </View>

                  <View style={styles.venueList}>
                    {venueHighlights.length ? venueHighlights.map(({ venue, count }, index) => (
                      <View key={`${venue?.id || venue?.name || index}`} style={[styles.venueRow, index !== venueHighlights.length - 1 && styles.venueRowDivider]}>
                        <Text style={styles.venueName}>{venue?.name || 'Venue'}</Text>
                        <Text style={styles.venueMeta}>{String(venue?.type || 'venue').toLowerCase()} • Cap: {venue?.capacity || '—'} • {count} allocations</Text>
                      </View>
                    )) : <Text style={styles.helperText}>No venues in use</Text>}
                  </View>
                </Card>

                <View style={{ height: spacing.lg }} />

                <View style={styles.sectionTitleRow}>
                  <Text style={styles.sectionTitle}>Today's Allocations</Text>
                  <Text style={styles.dayLabel}>{todayLabel}</Text>
                </View>
                <Card style={styles.sectionCard}>
                  {todayAllocations.length ? todayAllocations.map((allocation, index) => (
                    <View key={allocation.id} style={[styles.allocationRow, index !== todayAllocations.length - 1 && styles.venueRowDivider]}>
                      <Text style={styles.allocationCode}>{allocation.code}</Text>
                      <Text style={styles.allocationMeta}>{allocation.name}{allocation.time ? ` • ${allocation.time}` : ''} • {allocation.venue}</Text>
                    </View>
                  )) : <Text style={styles.emptyState}>No allocations today</Text>}
                </Card>

                <View style={{ height: spacing.lg }} />

                <Button variant="primary" onPress={loadDb} style={styles.actionButton}>Refresh Data</Button>
                <View style={{ height: spacing.sm }} />
                <Button variant="secondary" onPress={() => selectTab('notifications')} style={styles.actionButton}>Notifications ({unreadNotifications})</Button>
              </View>
            </>
          )}
        </Card>
      </>
    )
  )

  const renderUsersTab = () => (
    <Card style={styles.sectionCard}>
      <Text style={styles.sectionCardTitle}>Users</Text>
      {users.length ? users.slice(0, 12).map((entry) => (
        <View key={entry.id} style={styles.listRow}>
          <Text style={styles.listRowTitle}>{entry.name}</Text>
          <Text style={styles.listRowMeta}>{entry.email} • {entry.role}</Text>
        </View>
      )) : <Text style={styles.helperText}>No users</Text>}
    </Card>
  )

  const renderAcademicCoursesTab = () => (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.md }}>
      <View style={styles.phoneStatGrid}>
        <Card style={styles.phoneStatCard}><Text style={styles.phoneStatLabel}>Courses</Text><Text style={styles.phoneStatValue}>{academicCourses.length}</Text></Card>
        <Card style={styles.phoneStatCard}><Text style={styles.phoneStatLabel}>Faculties</Text><Text style={styles.phoneStatValue}>{faculties.length}</Text></Card>
      </View>
      <Card style={styles.sectionCard}>
        <Text style={styles.sectionCardTitle}>Academic Courses</Text>
        <TextInput value={academicCourseQuery} onChangeText={setAcademicCourseQuery} placeholder="Search academic courses" placeholderTextColor={colors.subtle} style={styles.notifyInput} />
        {filteredAcademicCourses.length ? filteredAcademicCourses.map((item) => (
          <View key={item.id} style={styles.listRow}>
            <Text style={styles.listRowTitle}>{item.code ? `${item.code} — ${item.name || item.title || 'Course'}` : (item.name || item.title || 'Course')}</Text>
            <Text style={styles.listRowMeta}>{item.facultyName || item.facultyId || 'Faculty'} • {item.durationYears || '-'} years</Text>
          </View>
        )) : <Text style={styles.helperText}>No academic courses</Text>}
      </Card>
    </ScrollView>
  )

  const renderReportsTab = () => (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.md }}>
      {renderSummaryCards([
        { label: 'Total Users', value: users.length },
        { label: 'Total Courses', value: courses.length },
        { label: 'Allocations', value: allocations.length },
        { label: 'Room Requests', value: roomRequests.length },
      ])}
      <Card style={styles.sectionCard}>
        <Text style={styles.sectionCardTitle}>System Reports</Text>
        <Text style={styles.helperText}>Mobile now shows the same report data as web in a compact preview.</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
          <Button variant={reportMode === 'allocations' ? 'primary' : 'secondary'} onPress={() => setReportMode('allocations')}>Allocations</Button>
          <Button variant={reportMode === 'users' ? 'primary' : 'secondary'} onPress={() => setReportMode('users')}>Users</Button>
        </View>
        {reportRows.length ? reportRows.slice(0, 20).map((row) => (
          <View key={`${reportMode}-${row.id}`} style={styles.listRow}>
            <Text style={styles.listRowTitle}>{row.title}</Text>
            <Text style={styles.listRowMeta}>{row.meta}</Text>
            <Text style={styles.helperText}>{row.badge}</Text>
          </View>
        )) : <Text style={styles.helperText}>No report data</Text>}
      </Card>
    </ScrollView>
  )

  const renderNotifyTab = () => (
    <Card style={styles.sectionCard}>
      <Text style={styles.sectionCardTitle}>Notify</Text>
      <Text style={styles.helperText}>Use the same notification rules as the web app: lecturers can message assigned modules or other lecturers, and staff can send role- or user-scoped notices.</Text>
      <View style={{ height: spacing.sm }} />
      <Text style={styles.fieldLabel}>Recipient</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.sm }}>
        {notifyRecipientOptions.map((option) => {
          const active = notifyForm.to === option.value
          return (
            <Pressable key={option.value} onPress={() => setNotifyForm((current) => ({ ...current, to: option.value }))} style={[styles.recipientChip, active && styles.recipientChipActive]}>
              <Text style={[styles.recipientChipText, active && styles.recipientChipTextActive]}>{option.label}</Text>
            </Pressable>
          )
        })}
      </ScrollView>
      <Text style={styles.fieldLabel}>Title</Text>
      <TextInput value={notifyForm.title} onChangeText={(text) => setNotifyForm((current) => ({ ...current, title: text }))} style={styles.notifyInput} placeholder="Announcement title" placeholderTextColor={colors.subtle} />
      <Text style={styles.fieldLabel}>Message</Text>
      <TextInput
        value={notifyForm.message}
        onChangeText={(text) => setNotifyForm((current) => ({ ...current, message: text }))}
        style={[styles.notifyInput, styles.notifyMessageInput]}
        placeholder="Write your message"
        placeholderTextColor={colors.subtle}
        multiline
      />
      <View style={{ height: spacing.sm }} />
      <Button variant="primary" onPress={sendNotification} loading={sendingNotification}>Send Notification</Button>
      <View style={{ height: spacing.sm }} />
      <Button variant="secondary" onPress={() => selectTab('notifications')}>Open Notifications</Button>
    </Card>
  )

  const renderAllocationsTab = () => (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.md }}>
      <View style={styles.phoneStatGrid}>
        <Card style={styles.phoneStatCard}><Text style={styles.phoneStatLabel}>Total</Text><Text style={styles.phoneStatValue}>{activeAllocations.length}</Text></Card>
        <Card style={styles.phoneStatCard}><Text style={styles.phoneStatLabel}>Today</Text><Text style={styles.phoneStatValue}>{todayAllocations.length}</Text></Card>
      </View>
      <Card style={styles.sectionCard}>
        <Text style={styles.sectionCardTitle}>Allocations</Text>
        <TextInput value={allocationQuery} onChangeText={setAllocationQuery} placeholder="Search allocations" placeholderTextColor={colors.subtle} style={styles.notifyInput} />
        {filteredAllocations.length ? filteredAllocations.slice(0, 20).map((allocation) => {
          const course = courses.find((entry) => entry.id === allocation.courseId)
          const venue = venues.find((entry) => entry.id === allocation.venueId)
          return (
            <View key={allocation.id} style={styles.listRow}>
              <Text style={styles.listRowTitle}>{course?.code || allocation.courseId || 'Course'}</Text>
              <Text style={styles.listRowMeta}>{allocation.date} {allocation.startTime} - {allocation.endTime} • {venue?.name || allocation.venueId || 'Venue'}</Text>
              <Text style={styles.helperText}>{course?.name || course?.title || 'Module'}</Text>
            </View>
          )
        }) : <Text style={styles.helperText}>No allocations</Text>}
      </Card>
    </ScrollView>
  )

  const renderArchivesTab = () => (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.md }}>
      <View style={styles.phoneStatGrid}>
        <Card style={styles.phoneStatCard}><Text style={styles.phoneStatLabel}>Archived</Text><Text style={styles.phoneStatValue}>{archivedAllocations.length}</Text></Card>
        <Card style={styles.phoneStatCard}><Text style={styles.phoneStatLabel}>Current</Text><Text style={styles.phoneStatValue}>{activeAllocations.length}</Text></Card>
      </View>
      <Card style={styles.sectionCard}>
        <Text style={styles.sectionCardTitle}>Archives</Text>
        <Text style={styles.helperText}>Archived sessions are the past allocations from the timetable history.</Text>
        <TextInput value={archiveQuery} onChangeText={setArchiveQuery} placeholder="Search archived sessions" placeholderTextColor={colors.subtle} style={styles.notifyInput} />
        {filteredArchives.length ? filteredArchives.slice(0, 20).map((allocation) => {
          const course = courses.find((entry) => entry.id === allocation.courseId)
          const venue = venues.find((entry) => entry.id === allocation.venueId)
          return (
            <View key={allocation.id} style={styles.listRow}>
              <Text style={styles.listRowTitle}>{course?.code || allocation.courseId || 'Course'}</Text>
              <Text style={styles.listRowMeta}>{allocation.date} {allocation.startTime} - {allocation.endTime} • {venue?.name || allocation.venueId || 'Venue'}</Text>
            </View>
          )
        }) : <Text style={styles.helperText}>No archived sessions</Text>}
      </Card>
    </ScrollView>
  )

  const renderRoomRequestsTab = () => (
    <Card style={styles.sectionCard}>
      <Text style={styles.sectionCardTitle}>Room Requests</Text>
      {latestRoomRequests.length ? latestRoomRequests.map((request) => (
        <View key={request.id} style={styles.listRow}>
          <Text style={styles.listRowTitle}>{request.module || request.requester}</Text>
          <Text style={styles.listRowMeta}>{request.date} {request.time} • {request.status || 'Pending'}</Text>
        </View>
      )) : <Text style={styles.helperText}>No room requests</Text>}
    </Card>
  )

  const renderRoomRequestFormTab = () => (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.md }}>
      <Card style={styles.sectionCard}>
        <Text style={styles.sectionCardTitle}>Room Request</Text>
        <Text style={styles.helperText}>Submit a room request from mobile using the same backend workflow as web.</Text>
        <View style={{ height: spacing.sm }} />
        <Text style={styles.fieldLabel}>Room Type</Text>
        <TextInput value={roomRequestForm.roomType} onChangeText={(text) => setRoomRequestForm((current) => ({ ...current, roomType: text }))} style={styles.notifyInput} placeholder="Lecture Hall" placeholderTextColor={colors.subtle} />
        <Text style={styles.fieldLabel}>Module</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.sm }}>
          {courses.filter((course) => userHasCourse(user, course)).map((course) => {
            const active = roomRequestForm.module === course.code
            return (
              <Pressable key={course.id} onPress={() => setRoomRequestForm((current) => ({ ...current, module: course.code }))} style={[styles.recipientChip, active && styles.recipientChipActive]}>
                <Text style={[styles.recipientChipText, active && styles.recipientChipTextActive]}>{course.code}</Text>
              </Pressable>
            )
          })}
        </ScrollView>
        <Text style={styles.fieldLabel}>Students</Text>
        <TextInput value={roomRequestForm.students} onChangeText={(text) => setRoomRequestForm((current) => ({ ...current, students: text }))} keyboardType="numeric" style={styles.notifyInput} placeholder="25" placeholderTextColor={colors.subtle} />
        <Text style={styles.fieldLabel}>Date</Text>
        <TextInput value={roomRequestForm.date} onChangeText={(text) => setRoomRequestForm((current) => ({ ...current, date: text }))} style={styles.notifyInput} placeholder="YYYY-MM-DD" placeholderTextColor={colors.subtle} />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.fieldLabel}>Start</Text>
            <TextInput value={roomRequestForm.start} onChangeText={(text) => setRoomRequestForm((current) => ({ ...current, start: text }))} style={styles.notifyInput} placeholder="08:00" placeholderTextColor={colors.subtle} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.fieldLabel}>End</Text>
            <TextInput value={roomRequestForm.end} onChangeText={(text) => setRoomRequestForm((current) => ({ ...current, end: text }))} style={styles.notifyInput} placeholder="10:00" placeholderTextColor={colors.subtle} />
          </View>
        </View>
        <Text style={styles.fieldLabel}>Reason</Text>
        <TextInput value={roomRequestForm.reason} onChangeText={(text) => setRoomRequestForm((current) => ({ ...current, reason: text }))} style={[styles.notifyInput, styles.notifyMessageInput]} multiline placeholder="Why do you need the room?" placeholderTextColor={colors.subtle} />
        <Text style={styles.fieldLabel}>Route To</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
          <Button variant={roomRequestForm.routedTo === 'scheduler' ? 'primary' : 'secondary'} onPress={() => setRoomRequestForm((current) => ({ ...current, routedTo: 'scheduler', manualReceiver: '' }))}>Scheduler</Button>
          <Button variant={roomRequestForm.routedTo === 'lecturer' ? 'primary' : 'secondary'} onPress={() => setRoomRequestForm((current) => ({ ...current, routedTo: 'lecturer' }))}>Lecturer</Button>
        </View>
        {roomRequestForm.routedTo === 'lecturer' && (
          <>
            <Text style={styles.fieldLabel}>Lecturer</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.sm }}>
              {users.filter((entry) => String(entry.role || '').toLowerCase() === 'lecturer' && entry.id !== user?.id).map((lecturer) => {
                const active = roomRequestForm.manualReceiver === lecturer.name
                return (
                  <Pressable key={lecturer.id} onPress={() => setRoomRequestForm((current) => ({ ...current, manualReceiver: lecturer.name }))} style={[styles.recipientChip, active && styles.recipientChipActive]}>
                    <Text style={[styles.recipientChipText, active && styles.recipientChipTextActive]}>{lecturer.name}</Text>
                  </Pressable>
                )
              })}
            </ScrollView>
          </>
        )}
        <Button variant="primary" onPress={submitRoomRequest} loading={roomRequestSubmitting}>Submit Request</Button>
      </Card>
    </ScrollView>
  )

  const renderSettingsTab = () => <Profile user={user} onSignOut={signOut} />

  const renderActiveTab = () => {
    switch (activeTab) {
      case 'overview': return renderOverview()
      case 'venues': return <Venues db={db} user={user} loadDb={loadDb} setDb={setDb} API_BASE={apiBase} />
      case 'users': return <Users db={db} user={user} loadDb={loadDb} setDb={setDb} API_BASE={apiBase} />
      case 'faculties': return <FacultyManagement db={db} setDb={setDb} user={user} API_BASE={apiBase} toast={(message, type) => Alert.alert(type === 'error' ? 'Error' : 'Success', message)} />
      case 'academicCourses': return renderAcademicCoursesTab()
      case 'courses':
      case 'modules': return <Courses db={db} user={user} loadDb={loadDb} API_BASE={apiBase} />
      case 'reports': return renderReportsTab()
      case 'notify': return renderNotifyTab()
      case 'settings': return renderSettingsTab()
      case 'allocations': return renderAllocationsTab()
      case 'archives': return renderArchivesTab()
      case 'room-requests': return renderRoomRequestsTab()
      case 'room-request': return renderRoomRequestFormTab()
      case 'notifications': return <Notifications db={db} user={user} />
      case 'timetable': return <Timetable db={db} API_BASE={apiBase} user={user} loadDb={loadDb} />
      default: return renderOverview()
    }
  }

  const renderPhoneLanding = () => (
    <>
      <View style={styles.phoneHero}>
        <Text style={styles.phoneBrand}>LabSync</Text>
        <Text style={styles.phoneKicker}>Campus resource management platform</Text>
        <Text style={styles.phoneTitle}>Smart scheduling for modern institutions</Text>
        <Text style={styles.phoneSubtitle}>Sign in to access your dashboard, room requests, and timetable tools.</Text>
      </View>

      <Card style={styles.loginCard}>
        <Text style={styles.loginTitle}>Sign In</Text>
        <Text style={styles.loginSubtitle}>Use your institutional email and password.</Text>
        <Text style={styles.label}>Email</Text>
        <TextInput value={email} onChangeText={setEmail} style={styles.input} autoCapitalize="none" keyboardType="email-address" />
        <Text style={styles.label}>Password</Text>
        <TextInput value={password} onChangeText={setPassword} secureTextEntry style={styles.input} />
        <Button variant="primary" onPress={signIn} disabled={loading} style={styles.loginButton}>{loading ? 'Signing In...' : 'Login'}</Button>
      </Card>
    </>
  )

  // If signed in render sidebar + content, else show content full width (login)
  if (user) {
    const activeTabContent = renderActiveTab()
    const shouldScrollActiveTab = activeTab === 'overview'
    const showSidebar = !responsive.isPhone || mobileNavOpen
    return (
      <View style={styles.appRoot}>
        {responsive.isPhone && mobileNavOpen && (
          <Pressable style={styles.drawerBackdrop} onPress={() => setMobileNavOpen(false)} />
        )}
        {showSidebar && (
          <Sidebar
            user={user}
            tabs={tabs}
            active={activeTab}
            onSelect={selectTab}
            onSignOut={signOut}
            mobile={responsive.isPhone}
            isOpen={showSidebar}
            onClose={() => setMobileNavOpen(false)}
          />
        )}
        <Container style={{ flex: 1 }}>
          <StatusBar barStyle="light-content" />
          <View style={styles.mobileTopRow}>
            {responsive.isPhone && (
              <Pressable style={styles.hamburgerButton} onPress={() => setMobileNavOpen(true)}>
                <SystemIcon name="menu" size={20} color={colors.ink} />
              </Pressable>
            )}
            <View style={{ flex: 1 }} />
          </View>
          {shouldScrollActiveTab ? (
            <ScrollView style={styles.tabScroll} contentContainerStyle={styles.scroll}>{activeTabContent}</ScrollView>
          ) : (
            <View style={styles.tabBody}>{activeTabContent}</View>
          )}
        </Container>

        <Modal visible={accountOpen} transparent animationType="fade" onRequestClose={closeAccountCard}>
          <Pressable style={styles.accountBackdrop} onPress={closeAccountCard}>
            <Pressable style={styles.accountCard} onPress={() => {}}>
              <View style={styles.accountHeader}>
                <View style={styles.accountAvatar}><Text style={styles.accountAvatarText}>{userInitials}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.accountName}>{user?.name || 'Student'}</Text>
                  <Text style={styles.accountSub}>Active account</Text>
                </View>
                <Pressable onPress={closeAccountCard} hitSlop={8}><SystemIcon name="close" size={18} color={colors.white} /></Pressable>
              </View>
              <View style={styles.accountBody}>
                <View style={styles.accountRow}><Text style={styles.accountLabel}>Full name</Text><Text style={styles.accountValue}>{user?.name || '—'}</Text></View>
                <View style={styles.accountRow}><Text style={styles.accountLabel}>Student #</Text><Text style={styles.accountValue}>{user?.studentNumber || user?.studentId || user?.id || '—'}</Text></View>
                <View style={styles.accountRow}><Text style={styles.accountLabel}>Qualification</Text><Text style={styles.accountValue}>{user?.qualification || user?.program || '—'}</Text></View>
                <View style={styles.accountRow}><Text style={styles.accountLabel}>Registration type</Text><Text style={styles.accountValue}>{user?.registrationType || user?.studyMode || '—'}</Text></View>
                <View style={styles.accountRow}><Text style={styles.accountLabel}>Campus</Text><Text style={styles.accountValue}>{user?.campus || user?.profile?.campus || '—'}</Text></View>
                <View style={styles.accountRow}><Text style={styles.accountLabel}>Email</Text><Text style={styles.accountValue}>{user?.email || '—'}</Text></View>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </View>
    )
  }

  const isWideLanding = !responsive.isPhone && responsive.width > 820

  if (!user) {
    if (isWideLanding) {
      return (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={styles.leftPanel}>
            <Text style={styles.leftTitle}>Smart scheduling for modern institutions</Text>
            <Text style={styles.leftSubtitle}>LabSync streamlines venue allocation, timetable management, and cross-departmental coordination — giving every role the tools they need to work efficiently.</Text>

            <View style={{ marginTop: spacing.lg }}>
              {FEATURE_CARDS.map((f, i) => (
                <View key={i} style={styles.featureRow}>
                  <View style={styles.featureIcon}><SystemIcon name={['sparkles','mail','home'][i] || 'sparkles'} size={18} color={colors.white} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.white, fontWeight: '700' }}>{f.title}</Text>
                    <Text style={{ color: 'rgba(255,255,255,0.9)' }}>{f.description}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          <Container style={{ flex: 1 }}>
            <StatusBar barStyle="light-content" />
            <ScrollView contentContainerStyle={[styles.scroll, { justifyContent: 'center' }]}>{renderOverview()}</ScrollView>
          </Container>
        </View>
      )
    }

    return (
      <Container>
        <StatusBar barStyle="light-content" />
        <ScrollView contentContainerStyle={styles.phoneScroll}>{renderPhoneLanding()}</ScrollView>
      </Container>
    )
  }
}

const styles = StyleSheet.create({
  appRoot: { flex: 1, flexDirection: 'row', position: 'relative', backgroundColor: colors.background },
  scroll: { flexGrow: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.lg, backgroundColor: colors.background },
  mobileTopRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  hamburgerButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, shadowColor: colors.cardShadow, shadowOpacity: 0.12, shadowOffset: { width: 0, height: 6 }, shadowRadius: 12, elevation: 3 },
  drawerBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(11, 26, 43, 0.35)', zIndex: 20, elevation: 8 },
  tabScroll: { flex: 1 },
  tabBody: { flex: 1, zIndex: 1 },
  phoneScroll: { flexGrow: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.md, backgroundColor: colors.background },
  phoneOverviewTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  phoneOverviewTitle: { color: colors.ink, fontSize: 16, fontWeight: '800', fontFamily: typography.fontHeadingName },
  phoneVisibilityBanner: { backgroundColor: colors.navy, borderRadius: 18, padding: spacing.md, marginBottom: spacing.md },
  phoneVisibilityKicker: { color: 'rgba(255,255,255,0.72)', textTransform: 'uppercase', letterSpacing: 1.1, fontSize: 10, fontWeight: '800', fontFamily: typography.fontBaseName },
  phoneVisibilityTitle: { color: colors.white, fontSize: 18, fontWeight: '800', marginTop: 6, fontFamily: typography.fontHeadingName },
  phoneVisibilitySubtitle: { color: 'rgba(255,255,255,0.9)', marginTop: 6, fontSize: 12, lineHeight: 17, fontFamily: typography.fontBaseName },
  phoneAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  phoneAvatarText: { color: colors.white, fontSize: 11, fontWeight: '800' },
  accountBackdrop: { flex: 1, backgroundColor: 'rgba(4, 15, 31, 0.45)', justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  accountCard: { width: '100%', maxWidth: 360, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.white },
  accountHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.blue, padding: spacing.md },
  accountAvatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  accountAvatarText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  accountName: { color: colors.white, fontSize: 18, fontWeight: '800', fontFamily: typography.fontHeadingName },
  accountSub: { color: 'rgba(255,255,255,0.86)', marginTop: 2, fontSize: 12, fontFamily: typography.fontBaseName },
  accountBody: { padding: spacing.md },
  accountRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  accountLabel: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', flex: 1 },
  accountValue: { color: colors.text, fontSize: 12, fontWeight: '700', flex: 1, textAlign: 'right' },
  phoneHeroCard: { backgroundColor: colors.navy, borderRadius: 18, padding: spacing.md, marginBottom: spacing.md },
  phoneHeroTitle: { color: colors.white, fontSize: 18, fontWeight: '800', fontFamily: typography.fontHeadingName },
  phoneHeroSubtitle: { color: 'rgba(255,255,255,0.9)', marginTop: 6, fontSize: 12, lineHeight: 17 },
  phoneStatGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  phoneStatCard: { width: '48%', paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'flex-start' },
  phoneStatLabel: { color: colors.muted, fontSize: 10, letterSpacing: 0.9, textTransform: 'uppercase', fontFamily: typography.fontBaseName },
  phoneStatValue: { color: colors.ink, fontSize: 25, fontWeight: '800', fontFamily: typography.fontHeadingName, marginTop: 4 },
  phoneCampusValue: { fontSize: 18, lineHeight: 22 },
  studentTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  studentHeroCard: { backgroundColor: colors.navy, borderRadius: 18, padding: spacing.md, marginBottom: spacing.md },
  studentHeroTitle: { color: colors.white, fontSize: 20, fontWeight: '800', fontFamily: typography.fontHeadingName },
  studentHeroSubtitle: { color: 'rgba(255,255,255,0.92)', marginTop: 6, fontSize: 13, lineHeight: 18, fontFamily: typography.fontBaseName },
  studentQuoteCard: { backgroundColor: '#1f5ad6', borderRadius: 18, padding: spacing.md, marginBottom: spacing.md },
  studentQuoteLabel: { color: 'rgba(255,255,255,0.78)', textTransform: 'uppercase', letterSpacing: 1.1, fontSize: 10, fontWeight: '800', fontFamily: typography.fontBaseName },
  studentQuoteText: { color: colors.white, fontSize: 18, fontWeight: '800', lineHeight: 25, marginTop: spacing.sm, fontFamily: typography.fontHeadingName },
  studentQuoteAuthor: { color: 'rgba(255,255,255,0.82)', marginTop: spacing.sm, fontSize: 11, fontFamily: typography.fontBaseName },
  studentScheduleCard: { padding: spacing.md, borderRadius: 18, marginBottom: 0 },
  studentSectionHeader: { marginBottom: spacing.sm },
  studentSectionMeta: { color: colors.muted, fontSize: 12, marginTop: 4, fontFamily: typography.fontBaseName },
  studentSessionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: spacing.sm },
  studentSessionDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  studentSessionIconWrap: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#eef6ff', alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  studentSessionBody: { flex: 1 },
  studentSessionTitle: { color: colors.text, fontWeight: '800', fontSize: 15, fontFamily: typography.fontBaseName },
  studentSessionMeta: { color: colors.muted, fontSize: 12, marginTop: 3, lineHeight: 16, fontFamily: typography.fontBaseName },
  studentEmptyWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.lg },
  studentEmptyTitle: { color: colors.ink, fontWeight: '800', fontSize: 15, marginTop: spacing.sm, textAlign: 'center', fontFamily: typography.fontHeadingName },
  studentEmptySubtitle: { color: colors.muted, fontSize: 12, marginTop: 4, textAlign: 'center', lineHeight: 17, fontFamily: typography.fontBaseName },
  phoneUserCard: { padding: spacing.md, borderRadius: 18, marginBottom: 0 },
  phoneUserHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  phoneUserName: { color: colors.ink, fontSize: 18, fontWeight: '800', fontFamily: typography.fontHeadingName },
  phoneUserRole: { color: colors.muted, fontSize: 13, marginTop: 2, fontFamily: typography.fontBaseName },
  phoneSignOutButton: { minWidth: 112 },
  phoneDivider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
  phoneSectionTitle: { color: colors.ink, fontSize: 17, fontWeight: '800', marginBottom: spacing.sm, fontFamily: typography.fontHeadingName },
  phoneMiniTableCard: { padding: spacing.sm },
  phoneHero: { backgroundColor: colors.navy, borderRadius: 16, padding: spacing.lg, marginBottom: spacing.md },
  phoneBrand: { color: colors.white, fontWeight: '800', fontSize: 24, fontFamily: typography.fontHeadingName },
  phoneKicker: { color: 'rgba(255,255,255,0.7)', marginTop: 4, letterSpacing: 1.1, textTransform: 'uppercase', fontSize: 10, fontFamily: typography.fontBaseName },
  phoneTitle: { color: colors.white, fontWeight: '800', fontSize: 24, lineHeight: 28, marginTop: spacing.md, fontFamily: typography.fontHeadingName },
  phoneSubtitle: { color: 'rgba(255,255,255,0.88)', marginTop: spacing.sm, fontSize: 12, lineHeight: 18, fontFamily: typography.fontBaseName },
  loginCard: { padding: spacing.lg, borderRadius: 18 },
  loginTitle: { color: colors.ink, fontSize: 26, fontWeight: '800', fontFamily: typography.fontHeadingName },
  loginSubtitle: { color: colors.muted, marginTop: 6, marginBottom: spacing.md, fontFamily: typography.fontBaseName },
  banner: { backgroundColor: colors.navy, padding: spacing.lg * 1.1, borderRadius: 12, marginBottom: spacing.md },
  bannerTitle: { color: colors.white, fontWeight: '800', fontSize: 18, fontFamily: typography.fontHeadingName },
  bannerTitlePhone: { fontSize: 16 },
  bannerSubtitle: { color: 'rgba(255,255,255,0.9)', marginTop: 6, fontSize: 13, lineHeight: 18, fontFamily: typography.fontBaseName },
  bannerSubtitlePhone: { fontSize: 11, lineHeight: 15 },
  panel: { padding: spacing.md, borderRadius: 12, backgroundColor: colors.surface },
  label: { color: colors.muted, fontSize: 12, marginTop: spacing.sm },
  input: { marginTop: 6, padding: 10, backgroundColor: '#edf3ff', borderRadius: 8 },
  fieldLabel: { color: colors.ink, fontSize: 12, fontWeight: '800', marginBottom: 6, fontFamily: typography.fontBaseName },
  notifyInput: { backgroundColor: '#edf3ff', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginBottom: spacing.sm, color: colors.text, fontFamily: typography.fontBaseName },
  notifyMessageInput: { minHeight: 120, textAlignVertical: 'top' },
  recipientChip: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 999, backgroundColor: '#eef4ff', borderWidth: 1, borderColor: 'transparent', marginRight: 8 },
  recipientChipActive: { backgroundColor: '#dbeafe', borderColor: colors.blue },
  recipientChipText: { color: colors.ink, fontSize: 12, fontWeight: '700', fontFamily: typography.fontBaseName },
  recipientChipTextActive: { color: colors.blue },
  loginButton: { marginTop: spacing.md },
  footerRow: { marginTop: spacing.md },
  helperText: { color: colors.muted },
  userSummaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  signedInName: { fontWeight: '800', fontSize: 18 },
  signedInNamePhone: { fontSize: 16 },
  sectionTitle: { fontWeight: '800', fontSize: 18, marginBottom: spacing.sm },
  sectionTitlePhone: { fontSize: 16 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  dayLabel: { color: colors.muted, fontSize: 14, fontFamily: typography.fontBaseName },
  dayLabelPhone: { fontSize: 11 },
  dashboardBlock: { marginTop: spacing.md },
  sectionCard: { padding: spacing.md, borderRadius: 18, marginBottom: 0 },
  sectionCardTitle: { fontWeight: '800', fontSize: 17, marginBottom: spacing.sm, color: colors.ink, fontFamily: typography.fontHeadingName },
  sectionCardTitlePhone: { fontSize: 15 },

  moduleTableHeader: { flexDirection: 'row', alignItems: 'flex-start', paddingBottom: spacing.xs },
  moduleTableRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  tableLabel: { color: colors.muted, fontSize: 12, letterSpacing: 1.1, fontWeight: '800', fontFamily: typography.fontBaseName },
  tableLabelPhone: { fontSize: 9, letterSpacing: 0.8 },
  tableValue: { color: colors.text, fontSize: 18, fontWeight: '800', fontFamily: typography.fontBaseName },
  tableValuePhone: { fontSize: 14, lineHeight: 18 },
  cellBlock: { flex: 1, paddingRight: spacing.xs },
  codeColumn: { width: 108, flexGrow: 0, flexShrink: 0 },
  moduleColumn: { flex: 1.25 },
  facultyColumn: { width: 72, flexGrow: 0, flexShrink: 0, alignItems: 'flex-end' },

  utilizationSummary: { backgroundColor: '#f8faff', borderRadius: 14, padding: spacing.md, marginBottom: spacing.md },
  utilizationHeadline: { fontSize: 18, fontWeight: '800', color: colors.ink, fontFamily: typography.fontBaseName },
  utilizationHeadlinePhone: { fontSize: 14 },
  utilizationSubhead: { fontSize: 14, color: colors.muted, marginTop: 6, fontFamily: typography.fontBaseName },
  utilizationSubheadPhone: { fontSize: 11 },
  venueList: { marginTop: spacing.xs },
  venueRowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  venueRow: { paddingVertical: spacing.md },
  venueNamePhone: { fontSize: 14 },
  venueMeta: { color: colors.muted, marginTop: 4, fontFamily: typography.fontBaseName },
  venueMetaPhone: { fontSize: 11, lineHeight: 15 },

  allocationRow: { paddingVertical: spacing.md },
  allocationCode: { fontWeight: '800', fontSize: 16, color: colors.text, fontFamily: typography.fontBaseName },
  allocationCodePhone: { fontSize: 14 },
  allocationMeta: { marginTop: 4, color: colors.muted, fontFamily: typography.fontBaseName },
  allocationMetaPhone: { fontSize: 11, lineHeight: 15 },
  emptyState: { color: colors.muted, fontStyle: 'italic', textAlign: 'center', paddingVertical: spacing.lg },
  actionButton: { width: '100%' },

  statsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.md },
  statsRowPhone: { gap: spacing.sm },
  statCard: { flex: 1, minWidth: 150, marginRight: spacing.sm, paddingVertical: spacing.md, paddingHorizontal: spacing.md, borderRadius: 12, alignItems: 'flex-start' },
  statCardPhone: { flexBasis: '48%', minWidth: '48%', marginRight: 0, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm },
  statLabel: { color: colors.muted, fontSize: 12, marginBottom: 8, fontFamily: typography.fontBaseName },
  statLabelPhone: { fontSize: 9, marginBottom: 6 },
  statValue: { fontSize: 28, fontWeight: '800', color: colors.ink, fontFamily: typography.fontHeadingName },
  statValuePhone: { fontSize: 24, lineHeight: 28 },

  rowSplit: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
  leftColumn: { flex: 2, marginRight: spacing.md },
  rightColumn: { flex: 1 },
  table: { backgroundColor: 'transparent' },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  tableCode: { backgroundColor: '#eef6ff', color: colors.blue, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginRight: 12, fontWeight: '700', fontFamily: typography.fontBaseName },
  tableName: { flex: 1, fontFamily: typography.fontBaseName },
  tableFaculty: { width: 60, textAlign: 'right', color: colors.muted, fontFamily: typography.fontBaseName },

  venueRow: { paddingVertical: 10 },
  venueName: { fontWeight: '700' },
  venueType: { color: colors.muted, marginTop: 6 },
  progressTrack: { height: 8, backgroundColor: '#eef3ff', borderRadius: 6, overflow: 'hidden', marginTop: 6 },
  progressFill: { height: 8, backgroundColor: colors.blue },
  leftPanel: { flex: 1, backgroundColor: colors.navy, padding: spacing.lg * 1.5, justifyContent: 'center' },
  leftTitle: { color: colors.white, fontSize: 28, fontWeight: '800', marginBottom: spacing.md, fontFamily: typography.fontHeadingName },
  leftSubtitle: { color: 'rgba(255,255,255,0.9)', marginBottom: spacing.lg, fontFamily: typography.fontBaseName },
  featureRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: spacing.md },
  featureIcon: { width: 36, height: 36, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  listRow: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  listRowTitle: { fontSize: 14, fontWeight: '800', color: colors.text, fontFamily: typography.fontBaseName },
  listRowMeta: { fontSize: 11, color: colors.muted, marginTop: 3, fontFamily: typography.fontBaseName },
})
