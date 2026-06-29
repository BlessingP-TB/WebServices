import React, { useMemo, useState } from 'react'
import { View, Text, StyleSheet, FlatList, TextInput, Alert, Pressable, Modal } from 'react-native'
import { PrimaryButton, Card } from '../components/UI'
import ScreenWrapper from '../components/ScreenWrapper'
import { colors, typography } from '../src/theme'
import useResponsive from '../src/hooks/useResponsive'

const VENUE_TYPES = ['Computer LAB', 'Lecture Hall', 'Seminar Room']

function createEmptyForm() {
  return {
    name: '',
    capacity: '',
    type: VENUE_TYPES[0],
    faculties: [],
    hasProjector: false,
    hasSmartScreen: false,
  }
}

function resolveFacultyLabel(faculty) {
  return faculty?.name || faculty?.label || faculty?.abbreviation || faculty?.code || 'Faculty'
}

function normalizeFacultyId(value) {
  if (value == null) return null
  return String(value)
}

export default function Venues({ db, user, loadDb, setDb, API_BASE }) {
  const venues = db?.venues || []
  const faculties = useMemo(() => (Array.isArray(db?.faculties) ? db.faculties : []), [db])
  const responsive = useResponsive()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(createEmptyForm())
  const [formVisible, setFormVisible] = useState(false)

  const filteredVenues = useMemo(() => {
    const q = String(query || '').trim().toLowerCase()
    if (!q) return venues
    return venues.filter((venue) => {
      const name = String(venue.name || '').toLowerCase()
      const type = String(venue.type || '').toLowerCase()
      const capacity = String(venue.capacity || '').toLowerCase()
      return name.includes(q) || type.includes(q) || capacity.includes(q)
    })
  }, [venues, query])

  function openCreate() {
    setEditing(null)
    setForm(createEmptyForm())
    setFormVisible(true)
  }

  function openEdit(venue) {
    setEditing(venue)
    setForm({
      name: venue.name || '',
      capacity: String(venue.capacity || ''),
      type: venue.type || VENUE_TYPES[0],
      faculties: Array.isArray(venue.faculties) ? venue.faculties.map(normalizeFacultyId).filter(Boolean) : [],
      hasProjector: venue.hasProjector ?? Boolean(venue.hasComputers),
      hasSmartScreen: venue.hasSmartScreen ?? false,
    })
    setFormVisible(true)
  }

  function resetForm() {
    setEditing(null)
    setForm(createEmptyForm())
  }

  function closeForm() {
    setFormVisible(false)
  }

  function toggleFaculty(facultyId) {
    const normalized = normalizeFacultyId(facultyId)
    setForm((current) => ({
      ...current,
      faculties: current.faculties.includes(normalized)
        ? current.faculties.filter((id) => id !== normalized)
        : [...current.faculties, normalized],
    }))
  }

  function syncVenue(nextVenue, replaceId) {
    if (typeof setDb === 'function') {
      setDb((current) => {
        if (!current) return current
        const currentVenues = Array.isArray(current.venues) ? current.venues : []
        const updatedVenues = replaceId
          ? currentVenues.map((venue) => (venue.id === replaceId ? { ...venue, ...nextVenue } : venue))
          : [...currentVenues, nextVenue]
        return { ...current, venues: updatedVenues }
      })
    } else {
      loadDb?.()
    }
  }

  async function save() {
    try {
      if (!form.name.trim() || !form.capacity.trim()) {
        throw new Error('Venue name and capacity are required')
      }
      if (form.faculties.length === 0) {
        throw new Error('Select at least one faculty')
      }

      const payload = {
        name: form.name.trim(),
        capacity: Number.parseInt(form.capacity, 10) || 0,
        type: form.type,
        faculties: form.faculties,
        hasComputers: Boolean(form.hasProjector || form.hasSmartScreen),
        hasProjector: Boolean(form.hasProjector),
        hasSmartScreen: Boolean(form.hasSmartScreen),
      }

      const endpoint = editing ? `${API_BASE}/api/admin/venues/${editing.id}` : `${API_BASE}/api/admin/venues`
      const method = editing ? 'PUT' : 'POST'
      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const response = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(response.error || 'Failed')

      const savedVenue = {
        ...(response.venue || payload),
        id: response.venue?.id || editing?.id || String(Date.now()),
        faculties: form.faculties,
        hasProjector: form.hasProjector,
        hasSmartScreen: form.hasSmartScreen,
      }

      syncVenue(savedVenue, editing?.id)
      resetForm()
      setFormVisible(false)
    } catch (err) {
      Alert.alert('Save failed', err.message || String(err))
    }
  }

  async function removeVenue(venue) {
    Alert.alert('Confirm', 'Delete this venue?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await fetch(`${API_BASE}/api/admin/venues/${venue.id}`, { method: 'DELETE' })
            const response = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(response.error || 'Delete failed')

            if (typeof setDb === 'function') {
              setDb((current) => {
                if (!current) return current
                const currentVenues = Array.isArray(current.venues) ? current.venues : []
                const currentAllocations = Array.isArray(current.allocations) ? current.allocations : []
                return {
                  ...current,
                  venues: currentVenues.filter((item) => item.id !== venue.id),
                  allocations: currentAllocations.filter((allocation) => allocation.venueId !== venue.id),
                }
              })
            } else {
              await loadDb?.()
            }

            if (editing?.id === venue.id) resetForm()
          } catch (err) {
            Alert.alert('Delete failed', err.message || String(err))
          }
        },
      },
    ])
  }

  const renderForm = () => (
    <Card style={[styles.formCard, responsive.isPhone && styles.formCardPhone]}>
      <View style={styles.formHeader}>
        <View>
          <Text style={[styles.formTitle, responsive.isPhone && styles.formTitlePhone]}>{editing ? 'Edit Venue' : 'Add Venue'}</Text>
          <Text style={[styles.formSubTitle, responsive.isPhone && styles.formSubTitlePhone]}>Keep the phone layout compact, but expose the same venue settings as the web app.</Text>
        </View>
        {editing ? (
          <Pressable onPress={resetForm} hitSlop={10}>
            <Text style={styles.cancelLink}>Cancel</Text>
          </Pressable>
        ) : null}
      </View>

      <TextInput
        placeholder="Venue name"
        value={form.name}
        onChangeText={(text) => setForm((current) => ({ ...current, name: text }))}
        style={[styles.input, responsive.isPhone && styles.inputPhone]}
        placeholderTextColor={colors.subtle}
      />
      <TextInput
        placeholder="Capacity"
        value={form.capacity}
        onChangeText={(text) => setForm((current) => ({ ...current, capacity: text }))}
        style={[styles.input, responsive.isPhone && styles.inputPhone]}
        placeholderTextColor={colors.subtle}
        keyboardType="numeric"
      />

      <Text style={styles.sectionLabel}>Venue Type</Text>
      <View style={styles.chipWrap}>
        {VENUE_TYPES.map((typeLabel) => {
          const active = form.type === typeLabel
          return (
            <Pressable
              key={typeLabel}
              onPress={() => setForm((current) => ({ ...current, type: typeLabel }))}
              style={[styles.typeChip, active && styles.typeChipActive]}
            >
              <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>{typeLabel}</Text>
            </Pressable>
          )
        })}
      </View>

      <Text style={styles.sectionLabel}>Assigned Faculties</Text>
      <View style={styles.facultyWrap}>
        {faculties.length ? faculties.map((faculty) => {
          const selected = form.faculties.includes(normalizeFacultyId(faculty.id))
          return (
            <Pressable
              key={faculty.id}
              onPress={() => toggleFaculty(faculty.id)}
              style={[styles.facultyChip, selected && styles.facultyChipActive]}
            >
              <Text style={[styles.facultyChipText, selected && styles.facultyChipTextActive]}>{resolveFacultyLabel(faculty)}</Text>
            </Pressable>
          )
        }) : <Text style={styles.helperText}>No faculties available.</Text>}
      </View>

      <View style={styles.featureRow}>
        <View style={styles.featureBlock}>
          <Text style={styles.sectionLabel}>Projector</Text>
          <View style={styles.toggleRow}>
            <Pressable onPress={() => setForm((current) => ({ ...current, hasProjector: true }))} style={[styles.toggleOption, form.hasProjector && styles.toggleOptionActive]}>
              <Text style={[styles.toggleText, form.hasProjector && styles.toggleTextActive]}>Yes</Text>
            </Pressable>
            <Pressable onPress={() => setForm((current) => ({ ...current, hasProjector: false }))} style={[styles.toggleOption, !form.hasProjector && styles.toggleOptionActive]}>
              <Text style={[styles.toggleText, !form.hasProjector && styles.toggleTextActive]}>No</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.featureBlock}>
          <Text style={styles.sectionLabel}>Smart screen</Text>
          <View style={styles.toggleRow}>
            <Pressable onPress={() => setForm((current) => ({ ...current, hasSmartScreen: true }))} style={[styles.toggleOption, form.hasSmartScreen && styles.toggleOptionActive]}>
              <Text style={[styles.toggleText, form.hasSmartScreen && styles.toggleTextActive]}>Yes</Text>
            </Pressable>
            <Pressable onPress={() => setForm((current) => ({ ...current, hasSmartScreen: false }))} style={[styles.toggleOption, !form.hasSmartScreen && styles.toggleOptionActive]}>
              <Text style={[styles.toggleText, !form.hasSmartScreen && styles.toggleTextActive]}>No</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <PrimaryButton icon="save" title={editing ? 'Update Venue' : 'Add Venue'} onPress={save} style={styles.submitButton} />
    </Card>
  )

  return (
    <ScreenWrapper title="Venues">
      {user?.role === 'Admin' && (
        <View style={styles.mobileActionRow}>
          <PrimaryButton icon="add" title={editing ? 'Editing Venue' : 'Add Venue'} onPress={openCreate} style={styles.topActionButton} />
        </View>
      )}

      <TextInput
        placeholder="Search venues by name, type or capacity"
        value={query}
        onChangeText={setQuery}
        style={[styles.searchInput, responsive.isPhone && styles.searchInputPhone]}
        placeholderTextColor={colors.subtle}
      />

      <FlatList
        data={filteredVenues}
        keyExtractor={(item) => String(item.id || item._id || item.name || Math.random())}
        contentContainerStyle={[styles.listContent, responsive.isPhone && styles.listContentPhone]}
        renderItem={({ item }) => {
          const venueFacultyIds = Array.isArray(item.faculties) ? item.faculties : []
          return (
            <Card style={[styles.venueCard, responsive.isPhone && styles.venueCardPhone]}>
              <View style={styles.venueHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemTitle, responsive.isPhone && styles.itemTitlePhone]}>{item.name}</Text>
                  <Text style={[styles.itemMeta, responsive.isPhone && styles.itemMetaPhone]}>{item.type} • Capacity {item.capacity || '-'}</Text>
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.hasComputers || item.hasProjector || item.hasSmartScreen ? 'Equipped' : 'Basic'}</Text>
                </View>
              </View>

              <View style={styles.facultyPreviewWrap}>
                {venueFacultyIds.length ? venueFacultyIds.map((facultyId) => {
                  const faculty = faculties.find((entry) => normalizeFacultyId(entry.id) === normalizeFacultyId(facultyId))
                  return (
                    <View key={`${item.id}-${facultyId}`} style={styles.facultyPreviewChip}>
                      <Text style={styles.facultyPreviewText}>{resolveFacultyLabel(faculty)}</Text>
                    </View>
                  )
                }) : <Text style={styles.helperText}>All faculties</Text>}
              </View>

              <View style={styles.equipmentRow}>
                <View style={[styles.equipmentPill, item.hasProjector && styles.equipmentPillActive]}>
                  <Text style={[styles.equipmentText, item.hasProjector && styles.equipmentTextActive]}>Projector {item.hasProjector ? 'Yes' : 'No'}</Text>
                </View>
                <View style={[styles.equipmentPill, item.hasSmartScreen && styles.equipmentPillActive]}>
                  <Text style={[styles.equipmentText, item.hasSmartScreen && styles.equipmentTextActive]}>Smart screen {item.hasSmartScreen ? 'Yes' : 'No'}</Text>
                </View>
              </View>

              {user?.role === 'Admin' && (
                <View style={styles.actionRow}>
                  <PrimaryButton style={{ flex: 1 }} icon="edit" title="Edit" onPress={() => openEdit(item)} />
                  <View style={{ width: 8 }} />
                  <PrimaryButton style={{ flex: 1 }} icon="delete" variant="danger" title="Delete" onPress={() => removeVenue(item)} />
                </View>
              )}
            </Card>
          )
        }}
        ListEmptyComponent={() => <Text style={styles.empty}>No venues</Text>}
      />

      <Modal visible={formVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeForm}>
        <ScreenWrapper title={editing ? 'Edit Venue' : 'Add Venue'} style={styles.modalScreen}>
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
  modalFooter: { marginTop: 12 },
  modalButton: { width: '100%' },
  mobileActionRow: { marginBottom: 10 },
  topActionButton: { width: '100%' },
  searchInput: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 12,
  },
  searchInputPhone: { paddingVertical: 9, borderRadius: 10 },
  formCard: { marginBottom: 12, padding: 14, backgroundColor: '#ffffff' },
  formCardPhone: { padding: 12 },
  formHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10, gap: 12 },
  formTitle: { fontSize: 17, fontWeight: '800', color: colors.text, fontFamily: typography.fontHeadingName },
  formTitlePhone: { fontSize: 16 },
  formSubTitle: { marginTop: 4, color: colors.subtle, fontSize: 11, lineHeight: 15 },
  formSubTitlePhone: { fontSize: 10, lineHeight: 13 },
  cancelLink: { color: colors.blue, fontWeight: '800', fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 10,
    backgroundColor: '#f8fbff',
    color: colors.text,
  },
  inputPhone: { paddingVertical: 9, borderRadius: 10 },
  sectionLabel: { fontSize: 12, fontWeight: '800', color: colors.muted, letterSpacing: 0.7, marginBottom: 8, textTransform: 'uppercase' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  typeChip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: '#f8fbff' },
  typeChipActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  typeChipText: { fontSize: 12, fontWeight: '700', color: colors.text },
  typeChipTextActive: { color: colors.white },
  facultyWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  facultyChip: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 999, backgroundColor: '#f8fbff', borderWidth: 1, borderColor: colors.border },
  facultyChipActive: { backgroundColor: '#e8f1ff', borderColor: colors.sky },
  facultyChipText: { fontSize: 12, color: colors.text, fontWeight: '700' },
  facultyChipTextActive: { color: colors.blue },
  featureRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  featureBlock: { flex: 1 },
  toggleRow: { flexDirection: 'row', gap: 8 },
  toggleOption: { flex: 1, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: '#f8fbff', alignItems: 'center' },
  toggleOptionActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  toggleText: { fontSize: 12, fontWeight: '800', color: colors.text },
  toggleTextActive: { color: colors.white },
  submitButton: { marginTop: 2 },
  venueCard: { marginBottom: 10, padding: 14, backgroundColor: '#ffffff' },
  venueCardPhone: { padding: 12 },
  venueHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  itemTitle: { fontSize: 16, fontWeight: '800', color: colors.text, fontFamily: typography.fontBaseName },
  itemTitlePhone: { fontSize: 15 },
  itemMeta: { color: colors.subtle, marginTop: 4, fontSize: 12 },
  itemMetaPhone: { fontSize: 11 },
  badge: { alignSelf: 'flex-start', backgroundColor: '#eaf7f4', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  badgeText: { color: colors.teal, fontSize: 11, fontWeight: '800' },
  facultyPreviewWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  facultyPreviewChip: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999, backgroundColor: '#eef4ff' },
  facultyPreviewText: { color: colors.blue, fontSize: 11, fontWeight: '700' },
  equipmentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  equipmentPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#f5f7fb' },
  equipmentPillActive: { backgroundColor: '#eef6ff' },
  equipmentText: { fontSize: 11, color: colors.subtle, fontWeight: '700' },
  equipmentTextActive: { color: colors.blue },
  actionRow: { flexDirection: 'row', marginTop: 12 },
  empty: { color: colors.subtle, textAlign: 'center', marginTop: 12 },
  helperText: { color: colors.subtle, fontSize: 12 },
})
