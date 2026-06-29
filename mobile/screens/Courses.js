import React, { useState } from 'react'
import { View, Text, StyleSheet, FlatList, Modal, TextInput, Alert } from 'react-native'
import { PrimaryButton, Card } from '../components/UI'
import ScreenWrapper from '../components/ScreenWrapper'
import { colors } from '../src/theme'

export default function Courses({ db, user, loadDb, API_BASE }) {
  const courses = db?.courses || []
  const [query, setQuery] = React.useState('')
  const [modalVisible, setModalVisible] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ code: '', name: '', faculty: '' })

  function openCreate() {
    setEditing(null)
    setForm({ code: '', name: '', faculty: '' })
    setModalVisible(true)
  }

  function openEdit(course) {
    setEditing(course)
    setForm({ code: course.code || '', name: course.name || '', faculty: course.faculty || course.facultyName || '' })
    setModalVisible(true)
  }

  async function save() {
    try {
      const endpoint = editing ? `${API_BASE}/api/admin/courses/${editing.id}` : `${API_BASE}/api/admin/courses`
      const method = editing ? 'PUT' : 'POST'
      const res = await fetch(endpoint, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const payload = await res.json()
      if (!res.ok) throw new Error(payload.error || 'Failed')
      setModalVisible(false)
      await loadDb()
    } catch (err) {
      Alert.alert('Save failed', err.message || String(err))
    }
  }

  async function removeCourse(course) {
    Alert.alert('Confirm', 'Delete this course?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          const res = await fetch(`${API_BASE}/api/admin/courses/${course.id}`, { method: 'DELETE' })
          const payload = await res.json()
          if (!res.ok) throw new Error(payload.error || 'Delete failed')
          await loadDb()
        } catch (err) {
          Alert.alert('Delete failed', err.message || String(err))
        }
      } }
    ])
  }

  return (
    <ScreenWrapper title="Courses">
      {user?.role === 'Admin' && <PrimaryButton icon="add" title="Add Course" onPress={openCreate} />}
      <TextInput placeholder="Search courses by code or name" value={query} onChangeText={setQuery} style={styles.input} />
      <FlatList
        data={courses.filter((c) => {
          if (!query) return true
          const q = String(query).toLowerCase()
          return String(c.code || '').toLowerCase().includes(q) || String(c.name || '').toLowerCase().includes(q)
        })}
        keyExtractor={(item) => String(item.id || item._id || item.code || Math.random())}
        renderItem={({ item }) => (
          <Card>
            <Text style={styles.itemTitle}>{item.code} — {item.name}</Text>
            <Text style={styles.itemMeta}>{item.faculty || item.facultyName}</Text>
            {user?.role === 'Admin' && (
              <View style={{ flexDirection: 'row', marginTop: 8 }}>
                <PrimaryButton style={{ flex: 1 }} icon="edit" title="Edit" onPress={() => openEdit(item)} />
                <View style={{ width: 8 }} />
                <PrimaryButton style={{ flex: 1 }} icon="delete" variant="danger" title="Delete" onPress={() => removeCourse(item)} />
              </View>
            )}
          </Card>
        )}
        ListEmptyComponent={() => <Text style={styles.empty}>No courses</Text>}
      />

      <Modal visible={modalVisible} animationType="slide">
          <View style={{ flex: 1, padding: 16, backgroundColor: colors.background }}>
          <Text style={{ fontWeight: '700', fontSize: 18, color: colors.text }}>{editing ? 'Edit Course' : 'Add Course'}</Text>
          <TextInput placeholder="Code" value={form.code} onChangeText={(t) => setForm((s) => ({ ...s, code: t }))} style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border }]} />
          <TextInput placeholder="Name" value={form.name} onChangeText={(t) => setForm((s) => ({ ...s, name: t }))} style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border }]} />
          <TextInput placeholder="Faculty" value={form.faculty} onChangeText={(t) => setForm((s) => ({ ...s, faculty: t }))} style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border }]} />
          <PrimaryButton icon="save" color={colors.primary} title="Save" onPress={save} />
          <View style={{ height: 8 }} />
          <PrimaryButton icon="close" variant="ghost" title="Cancel" onPress={() => setModalVisible(false)} />
        </View>
      </Modal>
    </ScreenWrapper>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  item: { padding: 12, borderRadius: 8, backgroundColor: '#fff', marginBottom: 8, borderWidth: 1, borderColor: '#eee' },
  itemTitle: { fontWeight: '700' },
  itemMeta: { color: '#666' },
  empty: { color: '#666' },
  input: { borderWidth: 1, borderColor: '#ccc', padding: 8, marginVertical: 8, borderRadius: 6 },
})
