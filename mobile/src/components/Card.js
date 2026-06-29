import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { colors, spacing } from '../theme'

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

export default function Card({ children, style }) {
  return <View style={[styles.card, style]}>{renderChildren(children)}</View>
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: spacing.md,
    borderWidth: 0,
    borderColor: 'transparent',
    shadowColor: '#0b2a5c',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 4,
  },
  textChild: { color: colors.text },
})
