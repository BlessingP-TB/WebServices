import React, { useMemo, useState } from 'react'
import { View, Text, StyleSheet, TextInput, Alert, Pressable, ScrollView, FlatList, Modal } from 'react-native'
import { PrimaryButton, Card } from '../components/UI'
import ScreenWrapper from '../components/ScreenWrapper'
import { colors, spacing, typography } from '../src/theme'
import useResponsive from '../src/hooks/useResponsive'

const EMPTY_FORM = { name: '', email: '', role: 'Scheduler', password: '', courses: [] }
const ROLE_OPTIONS = ['Admin', 'Scheduler', 'Lecturer', 'Student']
const STAFF_ROLE_OPTIONS = ['Admin', 'Scheduler', 'Lecturer']

function initials(name) {
  return String(name || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || '?'
}

function roleBadgeStyle(role) {
  const value = String(role || '').toLowerCase()
  if (value === 'admin') return { container: styles.roleAdmin, text: styles.roleAdminText }
  if (value === 'scheduler') return { container: styles.roleScheduler, text: styles.roleSchedulerText }
  if (value === 'lecturer') return { container: styles.roleLecturer, text: styles.roleLecturerText }
  return { container: styles.roleStudent, text: styles.roleStudentText }
}

export default function Users({ db, user, loadDb, setDb, API_BASE }) {
  const users = db?.users || []
  const courses = db?.courses || []
  const responsive = useResponsive()
  const [query, setQuery] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [formVisible, setFormVisible] = useState(false)

  const filteredUsers = useMemo(() => {
    const q = String(query || '').trim().toLowerCase()
    if (!q) return users
    return users.filter((entry) => {
      const name = String(entry.name || '').toLowerCase()
      const email = String(entry.email || '').toLowerCase()
      const role = String(entry.role || '').toLowerCase()
      return name.includes(q) || email.includes(q) || role.includes(q)
    })
  }, [users, query])

  const roleOptions = editingId ? ROLE_OPTIONS : STAFF_ROLE_OPTIONS

  const lecturerCourseSummary = useMemo(() => {
    return users
      .filter((entry) => entry.role === 'Lecturer')
      .map((lecturer) => {
        const lecturerCourses = courses.filter((course) => (lecturer.courses || []).includes(course.id))
        const taughtCourseIds = new Set(lecturerCourses.map((course) => course.id))
        const linkedStudents = users.filter((entry) => entry.role === 'Student' && (entry.courses || []).some((courseId) => taughtCourseIds.has(courseId)))
        return {
          id: lecturer.id,
          lecturer,
          lecturerCourses,
          linkedStudents,
        }
      })
  }, [courses, users])

  const reset = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
  }

  const openCreate = () => {
    reset()
    setFormVisible(true)
  }

  const openEdit = (entry) => {
    setEditingId(entry.id)
    setForm({ name: entry.name || '', email: entry.email || '', role: entry.role || 'Scheduler', password: '', courses: Array.isArray(entry.courses) ? entry.courses : [] })
    setFormVisible(true)
  }

  const closeForm = () => {
    setFormVisible(false)
  }

  const refreshUsers = async () => {
    const response = await fetch(`${API_BASE}/api/admin/users`)
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(payload.error || 'Failed to load users')
    }
    setDb((current) => ({
      ...current,
      users: Array.isArray(payload.users) ? payload.users : [],
    }))
  }

  const save = async () => {
    if (!form.name || !form.email || !form.role) {
      Alert.alert('Validation', 'Fill all fields.')
      return
    }
    if (!editingId && !form.password) {
      Alert.alert('Validation', 'Password is required for new users.')
      return
    }
    if (!editingId && form.role === 'Student') {
      Alert.alert('Validation', 'Students must self-register via Sign Up.')
      return
    }

    const isStaff = ['Admin', 'Scheduler', 'Lecturer'].includes(form.role)
    const emailLower = form.email.toLowerCase()
    if (isStaff && !emailLower.endsWith('@tut.ac.za')) {
      Alert.alert('Validation', 'Staff email must end with @tut.ac.za')
      return
    }
    if (form.role === 'Student' && !emailLower.endsWith('@tut4life.ac.za')) {
      Alert.alert('Validation', 'Student email must end with @tut4life.ac.za')
      return
    }

    setSaving(true)
    try {
      const endpoint = editingId ? `${API_BASE}/api/admin/users/${editingId}` : `${API_BASE}/api/admin/users`
      const method = editingId ? 'PUT' : 'POST'
      const selectedCourses = form.role === 'Lecturer' ? form.courses : []
      const body = editingId
        ? { name: form.name, email: form.email, role: form.role, courses: selectedCourses, ...(form.password ? { password: form.password } : {}) }
        : { name: form.name, email: form.email, role: form.role, password: form.password, courses: selectedCourses }

      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to save user')
      }

      await refreshUsers()
      reset()
      setFormVisible(false)
      Alert.alert('Success', editingId ? 'User updated.' : 'User added.')
    } catch (error) {
      Alert.alert('Save failed', error.message || String(error))
    } finally {
      setSaving(false)
    }
  }

  const edit = (entry) => {
    openEdit(entry)
  }

  const del = async (id) => {
    Alert.alert('Confirm', 'Remove this user?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setSaving(true)
          try {
            const response = await fetch(`${API_BASE}/api/admin/users/${id}`, { method: 'DELETE' })
            const payload = await response.json().catch(() => ({}))
            if (!response.ok) {
              throw new Error(payload.error || 'Failed to delete user')
            }
            await refreshUsers()
            Alert.alert('Success', 'User removed.')
          } catch (error) {
            Alert.alert('Delete failed', error.message || String(error))
          } finally {
            setSaving(false)
          }
        },
      },
    ])
  }

  const addCourse = (courseId) => {
    if (!courseId) return
    setForm((current) => ({ ...current, courses: [...new Set([...(current.courses || []), courseId])] }))
  }

  const removeCourse = (courseId) => {
    setForm((current) => ({ ...current, courses: (current.courses || []).filter((entry) => entry !== courseId) }))
  }

  const renderForm = () => (
    <Card style={[styles.panel, responsive.isPhone && styles.panelPhone]}>
      <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} contentContainerStyle={styles.formScrollContent}>
        <View style={[styles.panelHeader, responsive.isPhone && styles.panelHeaderPhone]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sectionTitle, responsive.isPhone && styles.sectionTitlePhone]}>{editingId ? 'Edit User' : 'Add User'}</Text>
            <Text style={[styles.sectionSubtitle, responsive.isPhone && styles.sectionSubtitlePhone]}>Use the same create, update, and delete flow as the web admin page.</Text>
          </View>
          {editingId ? (
            <Pressable onPress={reset} hitSlop={10}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.formGrid}>
          <View style={styles.fieldCard}>
            <Text style={styles.fieldLabel}>Full name</Text>
            <TextInput placeholder="Enter full name" value={form.name} onChangeText={(text) => setForm((current) => ({ ...current, name: text }))} style={[styles.input, responsive.isPhone && styles.inputPhone]} placeholderTextColor={colors.subtle} />
          </View>
          <View style={styles.fieldCard}>
            <Text style={styles.fieldLabel}>Email</Text>
            <TextInput placeholder="Enter email address" value={form.email} onChangeText={(text) => setForm((current) => ({ ...current, email: text }))} style={[styles.input, responsive.isPhone && styles.inputPhone]} placeholderTextColor={colors.subtle} autoCapitalize="none" keyboardType="email-address" />
          </View>
          <View style={styles.fieldCard}>
            <Text style={styles.fieldLabel}>Role</Text>
            <View style={[styles.roleRow, responsive.isPhone && styles.roleRowPhone]}>
            {roleOptions.map((role) => {
              const active = form.role === role
              return (
                <Pressable key={role} onPress={() => setForm((current) => ({ ...current, role }))} style={[styles.roleChip, active && styles.roleChipActive, responsive.isPhone && styles.roleChipPhone]}>
                  <Text style={[styles.roleChipText, active && styles.roleChipTextActive]}>{role}</Text>
                </Pressable>
              )
            })}
            </View>
          </View>
          <View style={styles.fieldCard}>
            <Text style={styles.fieldLabel}>Password</Text>
            <TextInput
              placeholder={editingId ? 'New password (optional)' : 'Password'}
              value={form.password}
              onChangeText={(text) => setForm((current) => ({ ...current, password: text }))}
              style={[styles.input, responsive.isPhone && styles.inputPhone]}
              placeholderTextColor={colors.subtle}
              secureTextEntry
            />
          </View>
        </View>

        {form.role === 'Lecturer' && (
          <View style={styles.moduleBox}>
            <Text style={styles.sectionLabel}>Assigned modules</Text>
            <Text style={styles.moduleHelper}>Add modules the lecturer teaches. Tap a chip to remove it.</Text>
            <View style={styles.coursePickerRow}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.coursePickerScroll}>
                {courses
                  .filter((course) => !(form.courses || []).includes(course.id))
                  .map((course) => (
                    <Pressable key={course.id} onPress={() => addCourse(course.id)} style={styles.coursePickerChip}>
                      <Text style={styles.coursePickerText}>{course.code} — {course.name}</Text>
                    </Pressable>
                  ))}
              </ScrollView>
            </View>
            <View style={styles.assignedWrap}>
              {(form.courses || []).length ? (form.courses || []).map((courseId) => {
                const course = courses.find((entry) => entry.id === courseId)
                if (!course) return null
                return (
                  <Pressable key={courseId} onPress={() => removeCourse(courseId)} style={styles.assignedChip}>
                    <Text style={styles.assignedChipText}>{course.code} <Text style={styles.assignedChipX}>×</Text></Text>
                  </Pressable>
                )
              }) : <Text style={styles.helperText}>No modules selected.</Text>}
            </View>
          </View>
        )}

        <PrimaryButton icon="save" title={editingId ? 'Update User' : 'Add User'} onPress={save} disabled={saving} style={styles.submitButton} />
      </ScrollView>
    </Card>
  )

  const renderUserCard = (entry) => {
    const lecturerSummary = lecturerCourseSummary.find((item) => item.id === entry.id)
    const courseCodes = lecturerSummary?.lecturerCourses?.map((course) => course.code).join(', ')
    const linkedStudents = lecturerSummary?.linkedStudents?.length || 0
    const roleStyles = roleBadgeStyle(entry.role)

    return (
      <Card key={entry.id} style={[styles.userCard, responsive.isPhone && styles.userCardPhone]}>
        <View style={styles.userHeader}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{initials(entry.name)}</Text></View>
          <View style={styles.userTextBlock}>
              <Text style={[styles.userName, responsive.isPhone && styles.userNamePhone]}>{entry.name}</Text>
              <Text style={[styles.userEmail, responsive.isPhone && styles.userEmailPhone]}>{entry.email}</Text>
          </View>
          <View style={[styles.roleBadge, roleStyles.container]}>
              <Text style={[styles.roleBadgeText, roleStyles.text, responsive.isPhone && styles.roleBadgeTextPhone]}>{entry.role}</Text>
          </View>
        </View>

        <View style={styles.userMetaRow}>
          <Text style={styles.userMetaLabel}>Modules / Students</Text>
          <View style={styles.userMetaValueWrap}>
            {entry.role === 'Lecturer' ? (
              <>
                <Text style={styles.metaTitle}>{courseCodes || 'No modules'}</Text>
                <Text style={styles.metaSubtitle}>{linkedStudents} linked student{linkedStudents === 1 ? '' : 's'}</Text>
              </>
            ) : (
              <Text style={styles.metaMuted}>—</Text>
            )}
          </View>
        </View>

        <View style={styles.actionRow}>
          <PrimaryButton style={styles.actionButton} icon="edit" title="Edit" onPress={() => edit(entry)} disabled={saving} />
          <View style={{ width: 8 }} />
          <PrimaryButton style={styles.actionButton} icon="delete" variant="danger" title="Remove" onPress={() => del(entry.id)} disabled={saving} />
        </View>
      </Card>
    )
  }

  return (
    <ScreenWrapper title="Users">
      {user?.role === 'Admin' && (
        <View style={styles.mobileActionRow}>
          <PrimaryButton icon="add" title="Add User" onPress={openCreate} style={styles.mobileAddButton} />
        </View>
      )}

      <Card style={[styles.listCard, responsive.isPhone && styles.listCardPhone]}>
        <View style={styles.listHeaderRow}>
          <Text style={[styles.listTitle, responsive.isPhone && styles.listTitlePhone]}>All Users ({filteredUsers.length})</Text>
          <Text style={styles.listHint}>{users.length} total</Text>
        </View>
        <View style={[styles.summaryRow, responsive.isPhone && styles.summaryRowPhone]}>
          <Card style={[styles.summaryCard, responsive.isPhone && styles.summaryCardPhone]}>
            <Text style={[styles.summaryValue, responsive.isPhone && styles.summaryValuePhone]}>{users.length}</Text>
            <Text style={styles.summaryLabel}>Total Users</Text>
          </Card>
          <Card style={[styles.summaryCard, responsive.isPhone && styles.summaryCardPhone]}>
            <Text style={[styles.summaryValue, responsive.isPhone && styles.summaryValuePhone]}>{users.filter((entry) => entry.role === 'Lecturer').length}</Text>
            <Text style={styles.summaryLabel}>Lecturers</Text>
          </Card>
        </View>

        {!responsive.isPhone && (
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.nameColumn]}>Name</Text>
            <Text style={[styles.tableHeaderText, styles.emailColumn]}>Email</Text>
            <Text style={[styles.tableHeaderText, styles.roleColumn]}>Role</Text>
            <Text style={[styles.tableHeaderText, styles.moduleColumn]}>Modules / Students</Text>
            <Text style={[styles.tableHeaderText, styles.actionsColumn]}>Actions</Text>
          </View>
        )}
      </Card>

      <TextInput placeholder="Search by name, email or role" value={query} onChangeText={setQuery} style={[styles.searchInput, responsive.isPhone && styles.searchInputPhone]} placeholderTextColor={colors.subtle} />

      <FlatList
        data={filteredUsers}
        keyExtractor={(item) => String(item.id || item.email || Math.random())}
        renderItem={({ item }) => renderUserCard(item)}
        ListEmptyComponent={() => <Text style={styles.empty}>No users</Text>}
        contentContainerStyle={[styles.listContent, responsive.isPhone && styles.listContentPhone]}
        keyboardShouldPersistTaps="handled"
      />

      <Modal visible={formVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeForm}>
        <ScreenWrapper title={editingId ? 'Edit User' : 'Add User'} style={styles.modalScreen}>
          {renderForm()}
          <View style={styles.modalFooter}>
            <PrimaryButton variant="ghost" title="Close" onPress={closeForm} style={styles.modalButton} />
          </View>
        </ScreenWrapper>
      </Modal>
    </ScreenWrapper>
  )
}

const styles = StyleSheet.create({
  listContent: { paddingBottom: 24 },
  listContentPhone: { paddingBottom: 32 },
  modalScreen: { backgroundColor: colors.background },
  modalFooter: { marginTop: spacing.sm },
  modalButton: { width: '100%' },
  mobileActionRow: { marginBottom: spacing.sm },
  mobileAddButton: { width: '100%' },
  listCard: { marginBottom: spacing.md, padding: spacing.md, backgroundColor: '#ffffff' },
  listCardPhone: { padding: spacing.sm },
  listHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: spacing.sm },
  listTitle: { color: colors.text, fontSize: 18, fontWeight: '800', fontFamily: typography.fontHeadingName },
  listTitlePhone: { fontSize: 16 },
  listHint: { color: colors.subtle, fontSize: 12 },
  panel: { padding: spacing.md, marginBottom: spacing.md, backgroundColor: '#ffffff' },
  panelPhone: { padding: spacing.sm },
  panelHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.sm },
  panelHeaderPhone: { flexDirection: 'column', alignItems: 'stretch' },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '800', fontFamily: typography.fontHeadingName },
  sectionTitlePhone: { fontSize: 16 },
  sectionSubtitle: { color: colors.subtle, fontSize: 12, lineHeight: 16, marginTop: 4 },
  sectionSubtitlePhone: { fontSize: 11, lineHeight: 14 },
  cancelText: { color: colors.blue, fontWeight: '800' },
  formScrollContent: { gap: 10, paddingBottom: spacing.xs },
  formGrid: { gap: 10 },
  fieldCard: { backgroundColor: '#f8fbff', borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: spacing.sm },
  fieldLabel: { fontSize: 12, fontWeight: '800', color: colors.muted, letterSpacing: 0.7, marginBottom: 6, textTransform: 'uppercase' },
  input: { borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: '#f8fbff', color: colors.text },
  inputPhone: { paddingVertical: 9, borderRadius: 10 },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  roleRowPhone: { gap: 6 },
  roleChip: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 999, backgroundColor: '#f8fbff', borderWidth: 1, borderColor: colors.border },
  roleChipPhone: { paddingHorizontal: 10, paddingVertical: 8 },
  roleChipActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  roleChipText: { fontSize: 12, fontWeight: '800', color: colors.text },
  roleChipTextActive: { color: colors.white },
  moduleBox: { marginTop: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, backgroundColor: '#f8fbff' },
  sectionLabel: { fontSize: 12, fontWeight: '800', color: colors.muted, letterSpacing: 0.7, marginBottom: 8, textTransform: 'uppercase' },
  moduleHelper: { color: colors.subtle, fontSize: 12, marginBottom: 8 },
  coursePickerRow: { marginBottom: 10 },
  coursePickerScroll: { gap: 8, paddingRight: 8 },
  coursePickerChip: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  coursePickerText: { fontSize: 12, fontWeight: '700', color: colors.text },
  assignedWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  assignedChip: { backgroundColor: '#eef4ff', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center' },
  assignedChipText: { color: colors.blue, fontSize: 11, fontWeight: '800' },
  assignedChipX: { color: colors.blue, fontSize: 11, fontWeight: '900' },
  submitButton: { marginTop: 4 },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  summaryRowPhone: { flexDirection: 'column' },
  summaryCard: { flex: 1, padding: 12, alignItems: 'center', backgroundColor: '#f8fbff' },
  summaryCardPhone: { paddingVertical: 10 },
  summaryValue: { fontSize: 22, fontWeight: '800', color: colors.text },
  summaryValuePhone: { fontSize: 20 },
  summaryLabel: { fontSize: 11, color: colors.subtle, marginTop: 4, textTransform: 'uppercase', letterSpacing: 0.7 },
  searchInput: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, color: colors.text, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, marginBottom: 12 },
  searchInputPhone: { paddingVertical: 9, borderRadius: 10 },
  userCard: { marginBottom: 10, padding: 14, backgroundColor: '#ffffff' },
  userCardPhone: { padding: 12 },
  userHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.white, fontWeight: '800', fontSize: 12 },
  userTextBlock: { flex: 1 },
  userName: { color: colors.text, fontSize: 16, fontWeight: '800', fontFamily: typography.fontBaseName },
  userNamePhone: { fontSize: 15 },
  userEmail: { color: colors.subtle, fontSize: 12, marginTop: 2 },
  userEmailPhone: { fontSize: 11 },
  roleBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1 },
  roleBadgeText: { fontSize: 11, fontWeight: '800' },
  roleBadgeTextPhone: { fontSize: 10 },
  roleAdmin: { backgroundColor: '#fff1f2', borderColor: '#fecdd3' },
  roleScheduler: { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
  roleLecturer: { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' },
  roleStudent: { backgroundColor: '#ecfdf5', borderColor: '#bbf7d0' },
  roleAdminText: { color: '#e11d48' },
  roleSchedulerText: { color: '#d97706' },
  roleLecturerText: { color: '#2563eb' },
  roleStudentText: { color: '#059669' },
  userMetaRow: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border },
  userMetaLabel: { color: colors.muted, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, fontWeight: '800' },
  userMetaValueWrap: { marginTop: 6 },
  metaBlock: { marginTop: 10 },
  metaTitle: { color: colors.text, fontWeight: '800', fontSize: 13 },
  metaSubtitle: { color: colors.subtle, marginTop: 4, fontSize: 11 },
  metaMuted: { color: colors.subtle, fontSize: 12 },
  actionRow: { flexDirection: 'row', marginTop: 12 },
  actionButton: { flex: 1 },
  tableHeader: { flexDirection: 'row', alignItems: 'center', paddingTop: 6, paddingBottom: 2, gap: 8 },
  tableHeaderText: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  nameColumn: { flex: 1.05 },
  emailColumn: { flex: 1.35 },
  roleColumn: { width: 76 },
  moduleColumn: { flex: 1.1 },
  actionsColumn: { width: 116, textAlign: 'right' },
  empty: { color: colors.subtle, textAlign: 'center', marginTop: 12 },
  helperText: { color: colors.subtle, fontSize: 12 },
})
