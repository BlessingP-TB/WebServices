import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { colors } from '../src/theme'
import ScreenWrapper from '../components/ScreenWrapper'
import SystemIcon from '../components/SystemIcon'

export default function Overview({ db, user }) {
  const counts = {
    users: db?.users?.length || 0,
    courses: db?.courses?.length || 0,
    venues: db?.venues?.length || 0,
    allocations: db?.allocations?.length || 0,
  }

  return (
    <ScreenWrapper title="Overview">
      <Text style={styles.subtitle}>Welcome {user?.name || user?.email}</Text>
      <View style={styles.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <SystemIcon name="group" size={20} color={colors.primary} />
            <Text style={[styles.cardTitle, { marginLeft: 8 }]}>Users</Text>
          </View>
          <Text style={styles.cardCount}>{counts.users}</Text>
        </View>
      </View>
      <View style={styles.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <SystemIcon name="menu-book" size={20} color={colors.primary} />
            <Text style={[styles.cardTitle, { marginLeft: 8 }]}>Courses</Text>
          </View>
          <Text style={styles.cardCount}>{counts.courses}</Text>
        </View>
      </View>
      <View style={styles.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <SystemIcon name="location-on" size={20} color={colors.primary} />
            <Text style={[styles.cardTitle, { marginLeft: 8 }]}>Venues</Text>
          </View>
          <Text style={styles.cardCount}>{counts.venues}</Text>
        </View>
      </View>
      <View style={styles.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <SystemIcon name="event" size={20} color={colors.primary} />
            <Text style={[styles.cardTitle, { marginLeft: 8 }]}>Allocations</Text>
          </View>
          <Text style={styles.cardCount}>{counts.allocations}</Text>
        </View>
      </View>
    </ScreenWrapper>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 4, color: colors.text },
  subtitle: { fontSize: 14, color: colors.subtle, marginBottom: 12 },
  card: { padding: 12, borderRadius: 8, backgroundColor: colors.surface, marginBottom: 8, borderWidth: 1, borderColor: colors.border, shadowColor: colors.cardShadow, shadowOffset: { width:0, height:6 }, shadowOpacity: 0.06, shadowRadius: 12 },
  cardTitle: { fontSize: 12, color: colors.subtle },
  cardCount: { fontSize: 18, fontWeight: '700', color: colors.text },
})
