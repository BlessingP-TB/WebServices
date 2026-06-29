import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { PrimaryButton } from '../components/UI'
import ScreenWrapper from '../components/ScreenWrapper'
import { colors } from '../src/theme'

export default function Profile({ user, onSignOut }) {
  return (
    <ScreenWrapper title="Profile">
      <Text style={styles.field}>Name: {user?.name}</Text>
      <Text style={styles.field}>Email: {user?.email}</Text>
      <Text style={styles.field}>Role: {user?.role}</Text>
      <View style={{ height: 12 }} />
      <PrimaryButton icon="logout" variant="danger" title="Sign Out" onPress={onSignOut} />
    </ScreenWrapper>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  field: { marginBottom: 6 },
})
