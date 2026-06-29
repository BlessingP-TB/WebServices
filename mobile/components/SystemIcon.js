import React from 'react'
import { MaterialIcons } from '@expo/vector-icons'

export default function SystemIcon({ name, size = 18, color = '#000' }) {
  // Wrapper around expo vector icons (MaterialIcons)
  return <MaterialIcons name={name} size={size} color={color} />
}
