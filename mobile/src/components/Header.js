import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { colors, spacing, typography } from '../theme'

export default function Header({ title = 'LabSync' }) {
  return (
    <View style={styles.header}>
      <Text style={styles.brand}>LabSync</Text>
      <Text style={styles.title}>{title}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  header: { marginBottom: spacing.md },
  brand: { color: colors.navy, fontWeight: '800', fontSize: 18 },
  title: { color: colors.muted, fontSize: 13 },
})
