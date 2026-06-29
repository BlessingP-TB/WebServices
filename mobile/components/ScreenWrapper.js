import React from 'react'
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native'
import { colors, spacing } from '../src/theme'

function renderChildren(children) {
  return React.Children.map(children, (child, index) => {
    if (typeof child === 'string' || typeof child === 'number') {
      return <Text key={index} style={styles.bodyText}>{child}</Text>
    }
    if (React.isValidElement(child) && child.type === React.Fragment) {
      return <React.Fragment key={index}>{renderChildren(child.props.children)}</React.Fragment>
    }
    return child
  })
}

export default function ScreenWrapper({ title, children, style }) {
  return (
    <View style={[styles.container, style]}>
      {title ? (
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{title}</Text>
        </View>
      ) : null}
      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={12}
      >
        <View style={styles.bodyInner}>{renderChildren(children)}</View>
      </KeyboardAvoidingView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { padding: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderColor: colors.border },
  headerTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  body: { flex: 1 },
  bodyInner: { flex: 1, padding: spacing.md },
  bodyText: { color: colors.text },
})
