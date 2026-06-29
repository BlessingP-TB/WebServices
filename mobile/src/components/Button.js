import React from 'react'
import { Pressable, Text, StyleSheet } from 'react-native'
import { colors, spacing, typography } from '../theme'

export default function Button({ children, variant = 'primary', style, onPress, disabled }) {
  const isPrimary = variant === 'primary'
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.button, isPrimary ? styles.primary : styles.secondary, pressed && styles.pressed, style]}>
      <Text style={[styles.label, isPrimary ? styles.primaryLabel : styles.secondaryLabel]}>{children}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: { borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  primary: { backgroundColor: colors.primary, shadowColor: colors.cardShadow, elevation: 3 },
  secondary: { backgroundColor: '#f8fbff', borderWidth: 1, borderColor: colors.border },
  pressed: { opacity: 0.9, transform: [{ scale: 0.995 }] },
  label: { fontWeight: '800' },
  primaryLabel: { color: colors.white, fontSize: 16 },
  secondaryLabel: { color: colors.text, fontSize: 15 },
})
