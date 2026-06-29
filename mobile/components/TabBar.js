import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'
import { colors } from '../src/theme'
import SystemIcon from './SystemIcon'

export default function TabBar({ tabs, active, onChange }) {
  return (
    <View style={styles.bar}>
      {tabs.map((tab) => (
        <Pressable key={tab.key} onPress={() => onChange(tab.key)} style={styles.tab}>
          {tab.icon && <SystemIcon name={tab.icon} size={22} color={active === tab.key ? colors.primary : colors.muted} />}
          <Text style={[styles.label, active === tab.key && styles.active]}>{tab.label}</Text>
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', height: 56, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, shadowColor: colors.cardShadow, shadowOffset: { width:0, height:-2 }, shadowOpacity: 0.04, shadowRadius: 6 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: { color: colors.mutedText },
  active: { color: colors.primary, fontWeight: '700' },
})
