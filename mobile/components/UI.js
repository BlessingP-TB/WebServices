import React from 'react'
import { TouchableOpacity, Text, View, StyleSheet, ActivityIndicator } from 'react-native'
import { colors, spacing } from '../src/theme'
import SystemIcon from './SystemIcon'

function renderChildren(children) {
  return React.Children.map(children, (child, index) => {
    if (typeof child === 'string' || typeof child === 'number') {
      return <Text key={index} style={styles.textChild}>{child}</Text>
    }
    if (React.isValidElement(child) && child.type === React.Fragment) {
      return <React.Fragment key={index}>{renderChildren(child.props.children)}</React.Fragment>
    }
    return child
  })
}

export function PrimaryButton({ title, onPress, disabled, loading, variant = 'primary', style, icon }) {
  const bg = variant === 'danger' ? colors.danger : colors.primary
  const txtColor = variant === 'ghost' ? colors.primary : '#fff'

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      style={[
        styles.btn,
        { backgroundColor: variant === 'ghost' ? 'transparent' : bg, borderColor: variant === 'ghost' ? colors.border : 'transparent' },
        disabled ? { opacity: 0.6 } : {},
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={txtColor} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {icon ? <SystemIcon name={icon} size={18} color={txtColor} /> : null}
          {icon ? <View style={{ width: 8 }} /> : null}
          <Text style={[styles.label, { color: txtColor }]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  )
}

export function Card({ children, style }) {
  return (
    <View style={[styles.card, style]}>{renderChildren(children)}</View>
  )
}

const styles = StyleSheet.create({
  btn: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: colors.radius || 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    minHeight: 44,
    paddingHorizontal: 18,
  },
  label: { fontWeight: '700', color: colors.white },
  card: {
    backgroundColor: colors.surface,
    borderRadius: colors.radius || 10,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    marginBottom: spacing.sm,
  },
  textChild: { color: colors.text },
})

export default { PrimaryButton, Card }
