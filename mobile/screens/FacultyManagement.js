import React, { useCallback, useMemo, useState } from 'react'
import { View, Text, StyleSheet, TextInput, Alert, Pressable, FlatList, Modal, ScrollView } from 'react-native'
import Constants from 'expo-constants'
import { PrimaryButton, Card } from '../components/UI'
import ScreenWrapper from '../components/ScreenWrapper'
import useResponsive from '../src/hooks/useResponsive'
import { colors, spacing, typography } from '../src/theme'

function getApiBase() {
  const envBase = process.env.EXPO_PUBLIC_API_BASE_URL
  if (envBase) return envBase
  const hostUri = Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoGo?.debuggerHost || Constants.manifest?.debuggerHost
  const host = hostUri?.split(':')?.[0]
  if (host) return `http://${host}:3001`
  return 'http://localhost:3001'
}

const API_BASE = getApiBase()

async function readJson(response) {
  const text = await response.text()
  return text ? JSON.parse(text) : {}
}

export default function FacultyManagement({ db, setDb, toast }) {
  const responsive = useResponsive()
  const faculties = Array.isArray(db?.faculties) ? db.faculties : []
  const academicCourses = Array.isArray(db?.academicCourses) ? db.academicCourses : []
  const [searchTerm, setSearchTerm] = useState('')
  const [isFormVisible, setIsFormVisible] = useState(false)
  const [editingFaculty, setEditingFaculty] = useState(null)
  const [formData, setFormData] = useState({ abbreviation: '', name: '' })
  const [isLoading, setIsLoading] = useState(false)

  const notify = useCallback((message, type = 'success') => {
    if (typeof toast === 'function') {
      toast(message, type)
      return
    }
    Alert.alert(type === 'error' ? 'Error' : 'Success', message)
  }, [toast])

  const formatTimestamp = useCallback((value) => {
    if (!value) return '—'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '—'
    return date.toLocaleString([], {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }, [])

  const refreshDb = useCallback(async () => {
    const response = await fetch(`${API_BASE}/api/db`)
    const payload = await readJson(response)
    if (!response.ok) {
      throw new Error(payload.error || 'Failed to refresh faculties')
    }
    setDb(payload)
  }, [setDb])

  const filteredFaculties = useMemo(() => {
    const term = searchTerm.toLowerCase().trim()
    return faculties.filter((faculty) => {
      const abbreviation = String(faculty?.abbreviation || faculty?.code || faculty?.id || '').toLowerCase()
      const name = String(faculty?.name || faculty?.label || '').toLowerCase()
      return !term || abbreviation.includes(term) || name.includes(term)
    })
  }, [faculties, searchTerm])

  const courseCountByFaculty = useMemo(() => {
    const map = new Map()
    academicCourses.forEach((course) => {
      const facultyId = String(course?.facultyId || '').trim()
      if (!facultyId) return
      map.set(facultyId, (map.get(facultyId) || 0) + 1)
    })
    return map
  }, [academicCourses])

  const resetForm = useCallback(() => {
    setFormData({ abbreviation: '', name: '' })
    setEditingFaculty(null)
    setIsFormVisible(false)
  }, [])

  const openCreate = useCallback(() => {
    setFormData({ abbreviation: '', name: '' })
    setEditingFaculty(null)
    setIsFormVisible(true)
  }, [])

  const handleEdit = useCallback((faculty) => {
    setEditingFaculty(faculty)
    setFormData({
      abbreviation: faculty.abbreviation || faculty.code || faculty.id || '',
      name: faculty.name || faculty.label || '',
    })
    setIsFormVisible(true)
  }, [])

  const handleSubmit = useCallback(async () => {
    if (!formData.abbreviation.trim() || !formData.name.trim()) {
      notify('Please fill in all fields', 'error')
      return
    }

    const abbreviation = formData.abbreviation.trim().toUpperCase()
    const facultyName = formData.name.trim()

    const duplicateFaculty = faculties.find((faculty) => {
      if (editingFaculty && faculty.id === editingFaculty.id) return false
      const facultyAbbr = String(faculty.abbreviation || faculty.code || faculty.id || '').toUpperCase()
      const facultyLabel = String(faculty.name || faculty.label || '').toLowerCase()
      return facultyAbbr === abbreviation || facultyLabel === facultyName.toLowerCase()
    })

    if (duplicateFaculty) {
      notify('Faculty abbreviation or name already exists', 'error')
      return
    }

    setIsLoading(true)
    try {
      const endpoint = editingFaculty ? `${API_BASE}/api/admin/faculties/${editingFaculty.id}` : `${API_BASE}/api/admin/faculties`
      const method = editingFaculty ? 'PUT' : 'POST'
      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ abbreviation, name: facultyName }),
      })
      const result = await readJson(response)

      if (!response.ok) {
        notify(result.error || 'Operation failed', 'error')
        return
      }

      await refreshDb()
      notify(editingFaculty ? 'Faculty updated' : 'Faculty created', 'success')
      resetForm()
    } catch (error) {
      notify('Failed to save faculty', 'error')
    } finally {
      setIsLoading(false)
    }
  }, [API_BASE, editingFaculty, faculties, formData.abbreviation, formData.name, notify, refreshDb, resetForm])

  const handleDelete = useCallback((faculty) => {
    Alert.alert(
      'Delete Faculty',
      `Delete faculty "${faculty.name || faculty.label || faculty.abbreviation}"? Associated courses cannot be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setIsLoading(true)
            try {
              const response = await fetch(`${API_BASE}/api/admin/faculties/${faculty.id}`, { method: 'DELETE' })
              const result = await readJson(response)
              if (!response.ok) {
                notify(result.error || 'Delete failed', 'error')
                return
              }

              await refreshDb()
              notify('Faculty deleted', 'success')
            } catch (error) {
              notify('Failed to delete faculty', 'error')
            } finally {
              setIsLoading(false)
            }
          },
        },
      ]
    )
  }, [API_BASE, notify, refreshDb])

  const renderForm = () => (
    <Card style={[styles.formCard, responsive.isPhone && styles.formCardPhone]}>
      <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} contentContainerStyle={styles.formScrollContent}>
        <View style={[styles.formHeader, responsive.isPhone && styles.formHeaderPhone]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.formTitle, responsive.isPhone && styles.formTitlePhone]}>{editingFaculty ? 'Edit Faculty' : 'Add Faculty'}</Text>
            <Text style={[styles.formSubtitle, responsive.isPhone && styles.formSubtitlePhone]}>Create or update a faculty using the same fields as the web app.</Text>
          </View>
          {editingFaculty ? (
            <Pressable onPress={resetForm} hitSlop={10}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.fieldCard}>
          <Text style={styles.fieldLabel}>Faculty Abbreviation *</Text>
          <TextInput
            placeholder="e.g. ICT"
            value={formData.abbreviation}
            onChangeText={(value) => setFormData((current) => ({ ...current, abbreviation: value }))}
            maxLength={10}
            style={[styles.input, responsive.isPhone && styles.inputPhone]}
            placeholderTextColor={colors.subtle}
            autoCapitalize="characters"
          />
        </View>

        <View style={styles.fieldCard}>
          <Text style={styles.fieldLabel}>Faculty Name *</Text>
          <TextInput
            placeholder="e.g. Information and Communication Technology"
            value={formData.name}
            onChangeText={(value) => setFormData((current) => ({ ...current, name: value }))}
            style={[styles.input, responsive.isPhone && styles.inputPhone]}
            placeholderTextColor={colors.subtle}
          />
        </View>

        <View style={styles.formActions}>
          <PrimaryButton
            title={isLoading ? 'Saving...' : editingFaculty ? 'Update Faculty' : 'Create Faculty'}
            onPress={handleSubmit}
            disabled={isLoading}
            icon="save"
            style={styles.actionButton}
          />
          <View style={{ height: spacing.xs }} />
          <PrimaryButton
            title="Reset"
            variant="ghost"
            onPress={resetForm}
            disabled={isLoading}
            style={styles.actionButton}
          />
        </View>
      </ScrollView>
    </Card>
  )

  const renderFacultyItem = ({ item }) => {
    const abbreviation = item.abbreviation || item.code || item.id || '—'
    const name = item.name || item.label || 'Faculty'
    const updated = formatTimestamp(item.updatedAt || item.createdAt)
    const created = formatTimestamp(item.createdAt)
    const courseCount = courseCountByFaculty.get(String(item.id)) || 0

    return (
      <Card style={[styles.rowCard, responsive.isPhone && styles.rowCardPhone]}>
        <View style={styles.rowTop}>
          <View style={styles.abbrPill}>
            <Text style={styles.abbrText}>{abbreviation}</Text>
          </View>
          <View style={styles.rowContent}>
            <Text style={[styles.rowName, responsive.isPhone && styles.rowNamePhone]}>{name}</Text>
            <Text style={styles.rowMeta}>Courses linked: {courseCount}</Text>
          </View>
        </View>

        <View style={styles.metaGrid}>
          <View style={styles.metaBlock}>
            <Text style={styles.metaLabel}>Created</Text>
            <Text style={styles.metaValue}>{created}</Text>
          </View>
          <View style={styles.metaBlock}>
            <Text style={styles.metaLabel}>Updated</Text>
            <Text style={styles.metaValue}>{updated}</Text>
          </View>
        </View>

        <View style={styles.rowActions}>
          <PrimaryButton icon="edit" title="Edit" onPress={() => handleEdit(item)} disabled={isLoading} style={styles.rowActionButton} />
          <View style={{ width: 8 }} />
          <PrimaryButton icon="delete" variant="danger" title="Delete" onPress={() => handleDelete(item)} disabled={isLoading} style={styles.rowActionButton} />
        </View>
      </Card>
    )
  }

  return (
    <ScreenWrapper title="Faculty Management">
      <View style={[styles.pageHeader, responsive.isPhone && styles.pageHeaderPhone]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.pageTitle}>Faculty Management</Text>
          <Text style={styles.pageSubtitle}>Create, edit, and delete faculties with the same rules as the web app.</Text>
        </View>
        <PrimaryButton title={isFormVisible ? 'Add Faculty' : '+ Add Faculty'} onPress={() => (isFormVisible ? resetForm() : setIsFormVisible(true))} disabled={isLoading} style={[styles.addButton, responsive.isPhone && styles.addButtonPhone]} />
      </View>

      {!responsive.isPhone && isFormVisible ? renderForm() : null}

      <Card style={[styles.searchCard, responsive.isPhone && styles.searchCardPhone]}>
        <TextInput
          placeholder="Search by abbreviation or name..."
          value={searchTerm}
          onChangeText={setSearchTerm}
          style={[styles.searchInput, responsive.isPhone && styles.searchInputPhone]}
          placeholderTextColor={colors.subtle}
        />
      </Card>

      <Card style={[styles.listHeaderCard, responsive.isPhone && styles.listHeaderCardPhone]}>
        <View style={[styles.summaryRow, responsive.isPhone && styles.summaryRowPhone]}>
          <View style={[styles.summaryCard, responsive.isPhone && styles.summaryCardPhone]}>
            <Text style={[styles.summaryValue, responsive.isPhone && styles.summaryValuePhone]}>{faculties.length}</Text>
            <Text style={styles.summaryLabel}>Faculties</Text>
          </View>
          <View style={[styles.summaryCard, responsive.isPhone && styles.summaryCardPhone]}>
            <Text style={[styles.summaryValue, responsive.isPhone && styles.summaryValuePhone]}>{academicCourses.length}</Text>
            <Text style={styles.summaryLabel}>Academic Courses</Text>
          </View>
        </View>
      </Card>

      {filteredFaculties.length === 0 ? (
        <Card style={styles.emptyState}>
          <Text style={styles.emptyText}>No faculties found</Text>
        </Card>
      ) : (
        <FlatList
          data={filteredFaculties}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderFacultyItem}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          ListFooterComponent={<View style={{ height: spacing.md }} />}
        />
      )}

      <Modal visible={isFormVisible && responsive.isPhone} animationType="slide" presentationStyle="pageSheet" onRequestClose={resetForm}>
        <ScreenWrapper title={editingFaculty ? 'Edit Faculty' : 'Add Faculty'} style={styles.modalScreen}>
          {renderForm()}
          <View style={styles.modalFooter}>
            <PrimaryButton title="Close" variant="ghost" onPress={resetForm} style={styles.modalButton} />
          </View>
        </ScreenWrapper>
      </Modal>
    </ScreenWrapper>
  )
}

const styles = StyleSheet.create({
  pageHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.md },
  pageHeaderPhone: { flexDirection: 'column', alignItems: 'stretch' },
  pageTitle: { color: colors.text, fontSize: 18, fontWeight: '800', fontFamily: typography.fontHeadingName },
  pageSubtitle: { color: colors.subtle, fontSize: 12, marginTop: 4, lineHeight: 16 },
  addButton: { minWidth: 140 },
  addButtonPhone: { width: '100%' },
  searchCard: { marginBottom: spacing.md, padding: spacing.md, backgroundColor: '#ffffff' },
  searchCardPhone: { padding: spacing.sm },
  searchInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: '#f8fbff', color: colors.text, paddingHorizontal: 12, paddingVertical: 10 },
  searchInputPhone: { paddingVertical: 9, borderRadius: 10 },
  listHeaderCard: { marginBottom: spacing.md, padding: spacing.md, backgroundColor: '#ffffff' },
  listHeaderCardPhone: { padding: spacing.sm },
  summaryRow: { flexDirection: 'row', gap: spacing.sm },
  summaryRowPhone: { flexDirection: 'column' },
  summaryCard: { flex: 1, padding: 12, borderRadius: 12, backgroundColor: '#f8fbff', alignItems: 'center' },
  summaryCardPhone: { paddingVertical: 10 },
  summaryValue: { color: colors.text, fontSize: 22, fontWeight: '800' },
  summaryValuePhone: { fontSize: 18 },
  summaryLabel: { color: colors.subtle, fontSize: 11, marginTop: 4, textTransform: 'uppercase', letterSpacing: 0.7 },
  formCard: { marginBottom: spacing.md, backgroundColor: '#ffffff', padding: spacing.md },
  formCardPhone: { padding: spacing.xs },
  formScrollContent: { gap: 10, paddingBottom: spacing.xs },
  formHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.md },
  formHeaderPhone: { flexDirection: 'column', alignItems: 'stretch' },
  formTitle: { color: colors.text, fontSize: 18, fontWeight: '800', fontFamily: typography.fontHeadingName },
  formTitlePhone: { fontSize: 16 },
  formSubtitle: { color: colors.subtle, fontSize: 12, marginTop: 4, lineHeight: 16 },
  formSubtitlePhone: { fontSize: 11, lineHeight: 14 },
  cancelText: { color: colors.blue, fontWeight: '800' },
  fieldCard: { backgroundColor: '#f8fbff', borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: spacing.sm },
  fieldLabel: { fontSize: 12, fontWeight: '800', color: colors.muted, letterSpacing: 0.7, marginBottom: 6, textTransform: 'uppercase' },
  sectionLabel: { fontSize: 12, fontWeight: '800', color: colors.muted, letterSpacing: 0.7, marginTop: 8, marginBottom: 6, textTransform: 'uppercase' },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: '#f8fbff', color: colors.text, paddingHorizontal: 12, paddingVertical: 10 },
  inputPhone: { paddingVertical: 9, borderRadius: 10 },
  formActions: { marginTop: spacing.md },
  actionButton: { width: '100%' },
  listContent: { paddingBottom: spacing.lg },
  rowCard: { marginBottom: spacing.sm, padding: spacing.md, backgroundColor: '#ffffff' },
  rowCardPhone: { padding: 12 },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  abbrPill: { minWidth: 56, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 999, backgroundColor: '#e8f1ff', alignItems: 'center', justifyContent: 'center' },
  abbrText: { color: colors.blue, fontSize: 13, fontWeight: '800' },
  rowContent: { flex: 1 },
  rowName: { color: colors.text, fontSize: 16, fontWeight: '800', fontFamily: typography.fontBaseName },
  rowNamePhone: { fontSize: 15 },
  rowMeta: { color: colors.subtle, fontSize: 12, marginTop: 2 },
  metaGrid: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  metaBlock: { flex: 1, padding: 10, borderRadius: 12, backgroundColor: '#f8fbff', borderWidth: 1, borderColor: colors.border },
  metaLabel: { color: colors.muted, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.7, fontWeight: '800' },
  metaValue: { color: colors.text, fontSize: 12, marginTop: 4 },
  rowActions: { flexDirection: 'row', marginTop: spacing.md },
  rowActionButton: { flex: 1 },
  emptyState: { padding: spacing.lg, backgroundColor: '#ffffff' },
  emptyText: { textAlign: 'center', color: colors.subtle, fontSize: 13 },
  modalScreen: { backgroundColor: colors.background },
  modalFooter: { marginTop: spacing.sm },
  modalButton: { width: '100%' },
})