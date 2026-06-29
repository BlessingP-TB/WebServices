import React, { useRef, useState, useEffect } from 'react'
import { View, Text, StyleSheet, Pressable, Animated, Dimensions } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { colors, spacing, typography, breakpoints } from '../theme'
import SystemIcon from '../lib/SystemIcon'

const ICON_MAP = {
  overview: 'overview',
  venues: 'location',
  users: 'users',
  faculties: 'building2',
  academicCourses: 'books',
  courses: 'books',
  reports: 'chart',
  notify: 'megaphone',
  settings: 'gear',
  allocations: 'clipboard',
  archives: 'archive',
  'room-requests': 'door',
  notifications: 'bell',
  modules: 'books',
  'room-request': 'door',
  timetable: 'timetable',
}

const SIDEBAR_KEY = 'labconnect_sidebar_collapsed'

export default function Sidebar({ user, tabs = [], active, onSelect, onSignOut, isOpen = true, onClose, mobile = false }) {
  const [collapsed, setCollapsed] = useState(false)
  const widthAnim = useRef(new Animated.Value(220)).current
  const drawerWidth = mobile ? 288 : collapsed ? 72 : 220

  // load persisted state
  useEffect(() => {
    if (mobile) return undefined
    let mounted = true
    AsyncStorage.getItem(SIDEBAR_KEY).then((v) => {
      if (!mounted) return
      if (v === '1') setCollapsed(true)
      else setCollapsed(false)
    }).catch(() => {})
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    Animated.timing(widthAnim, { toValue: drawerWidth, duration: 200, useNativeDriver: false }).start()
    // persist
    if (!mobile) AsyncStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0').catch(() => {})
  }, [collapsed, drawerWidth, mobile])

  const showLabel = mobile || !collapsed
  const drawerHidden = mobile && !isOpen

  return (
    <Animated.View
      pointerEvents={drawerHidden ? 'none' : 'auto'}
      style={[
        styles.sidebar,
        mobile && styles.mobileSidebar,
        {
          width: widthAnim,
          transform: [{ translateX: drawerHidden ? -drawerWidth : 0 }],
          opacity: drawerHidden ? 0.01 : 1,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.brandMark}><Text style={styles.brandMarkText}>L</Text></View>
        {showLabel && <Text style={styles.brandText}>LabSync</Text>}
        {mobile && (
          <Pressable onPress={onClose} hitSlop={8} style={styles.closeButton}>
            <SystemIcon name="close" size={18} color={colors.white} />
          </Pressable>
        )}
      </View>

      <View style={styles.userRow}>{showLabel && <Text style={styles.userName}>{user?.name || 'User'}</Text>}</View>

      <View style={styles.menu}>
        {tabs.map((tab) => {
          const isActive = active === tab
          return (
            <Pressable key={tab} onPress={() => onSelect && onSelect(tab)} style={[styles.menuItem, isActive && styles.menuItemActive]}>
              <SystemIcon name={ICON_MAP[tab] || 'menu'} size={18} color={isActive ? '#ffffff' : '#9fb0d9'} />
              {showLabel && <Text style={[styles.menuLabel, isActive && styles.menuLabelActive]}>{(tab && (tab in TAB_LABELS_GLOBAL ? TAB_LABELS_GLOBAL[tab] : tab)) || tab}</Text>}
            </Pressable>
          )
        })}
      </View>

      <View style={styles.footer}>
        {showLabel && <Pressable style={styles.signOut} onPress={() => onSignOut && onSignOut()}><Text style={styles.signOutText}>Sign Out</Text></Pressable>}
        {!mobile && (
          <Pressable style={styles.collapseHandle} onPress={() => setCollapsed((c) => !c)}>
            <Text style={{ color: colors.white, fontSize: 18 }}>{collapsed ? '›' : '‹'}</Text>
          </Pressable>
        )}
      </View>
    </Animated.View>
  )
}

// TAB_LABELS is defined in App.js; provide a safe fallback mapping here for the Sidebar file
const TAB_LABELS_GLOBAL = {
  overview: 'Overview',
  venues: 'Venues',
  users: 'Users',
  faculties: 'Faculty Management',
  academicCourses: 'Academic Courses',
  courses: 'Module Management',
  reports: 'Reports',
  notify: 'Notify',
  settings: 'Settings',
  allocations: 'Allocations',
  archives: 'Archives',
  'room-requests': 'Room Requests',
  notifications: 'Notifications',
  modules: 'Modules',
  'room-request': 'Room Request',
  timetable: 'Timetable',
}

const styles = StyleSheet.create({
  sidebar: {
    height: '100%',
    backgroundColor: colors.navy,
    paddingTop: spacing.lg,
    paddingHorizontal: 12,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.04)'
  },
  mobileSidebar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    zIndex: 30,
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.24,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: spacing.md },
  brandMark: { width: 36, height: 36, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center' },
  brandMarkText: { color: colors.white, fontWeight: '800' },
  brandText: { color: colors.white, fontWeight: '800', marginLeft: 8 },
  closeButton: { marginLeft: 'auto', padding: 6 },
  userRow: { paddingVertical: 8, paddingBottom: 12 },
  userName: { color: 'rgba(255,255,255,0.9)', fontWeight: '700', marginBottom: 6, fontFamily: typography.fontBaseName },
  menu: { marginTop: 6, flex: 1 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 8, borderRadius: 8, marginBottom: 6 },
  menuItemActive: { backgroundColor: 'rgba(255,255,255,0.06)' },
  menuLabel: { color: '#9fb0d9', marginLeft: 12, fontFamily: typography.fontBaseName },
  menuLabelActive: { color: colors.white, fontWeight: '700', fontFamily: typography.fontBaseName },
  footer: { paddingVertical: spacing.sm, alignItems: 'center' },
  signOut: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  signOutText: { color: 'rgba(255,255,255,0.9)', fontWeight: '700' },
  collapseHandle: { marginTop: 8, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blue },
})
