import React, { useMemo } from 'react'
import { View, Text, StyleSheet, FlatList } from 'react-native'
import { colors } from '../src/theme'
import ScreenWrapper from '../components/ScreenWrapper'
import SystemIcon from '../components/SystemIcon'

export default function Notifications({ db, user }) {
  const notifications = db?.notifications || []
  const visible = useMemo(() => {
    if (!user) return notifications.filter((item) => !String(item.title || item.message || '').toLowerCase().includes('timetable published'))

    return notifications.filter((item) => {
      const audienceMatches = item.toRole === 'All' || item.toRole === user.role || item.toUserId === user.id
      const hiddenSystemNotice = String(item.title || item.message || '').toLowerCase().includes('timetable published')
      return audienceMatches && !hiddenSystemNotice
    })
  }, [notifications, user])

  return (
    <ScreenWrapper title="Notifications">
      <FlatList
        data={visible}
        keyExtractor={(item) => String(item.id || Math.random())}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <SystemIcon name={item.read ? 'notifications' : 'notifications-active'} size={18} color={item.read ? colors.subtle : colors.primary} />
                <Text style={[styles.itemTitle, { marginLeft: 8 }]}>{item.message}</Text>
              </View>
              <Text style={styles.itemMeta}>{item.read ? 'Read' : 'Unread'}</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={() => <Text style={styles.empty}>No notifications</Text>}
      />
    </ScreenWrapper>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 8, color: colors.text },
  item: { padding: 12, borderRadius: 8, backgroundColor: colors.surface, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  itemTitle: { fontWeight: '700', color: colors.text },
  itemMeta: { color: colors.subtle },
  empty: { color: colors.subtle },
})
