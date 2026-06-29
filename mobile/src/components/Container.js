import React from 'react'
import { View, Text, StyleSheet, Dimensions, SafeAreaView } from 'react-native'
import { spacing, colors } from '../theme'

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

export default function Container({ children, style }) {
  const { width } = Dimensions.get('window')
  const horizontal = width > 900 ? spacing.lg * 3 : width > 600 ? spacing.lg * 2 : spacing.md

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={[styles.container, { paddingHorizontal: horizontal }, style]}>
        <View style={[styles.inner, width > 1100 ? { width: 1100 } : { width: '100%' }]}>{renderChildren(children)}</View>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, paddingVertical: spacing.lg, alignItems: 'center' },
  inner: { width: '100%', flex: 1 },
  textChild: { color: colors.text },
})
