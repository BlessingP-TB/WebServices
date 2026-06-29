import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'
import { colors, spacing } from '../theme'

export default function BottomNav({ tabs = [], active, onSelect }) {
  return (
    <View style={styles.nav}>
      {tabs.slice(0, 5).map((t) => (
        <Pressable key={t} onPress={() => onSelect && onSelect(t)} style={styles.item}>
          <Text style={[styles.label, active === t && styles.active]}>{t}</Text>
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md },
  item: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  label: { color: colors.muted, fontSize: 12 },
  active: { color: colors.blue, fontWeight: '800' },
})
