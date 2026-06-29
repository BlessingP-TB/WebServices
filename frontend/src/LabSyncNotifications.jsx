import { useState } from "react";
import { SystemIcon } from "./lib/SystemIcon.jsx";

const fmt = (iso) => {
  try {
    return new Date(iso).toLocaleString([], { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  } catch (e) {
    return String(iso || "");
  }
};

const initialNotifications = [
  {
    id: 1,
    type: "system",
    title: "Welcome to LabSync",
    message: "The new scheduling platform is now live. Please familiarise yourself with the room booking and timetable features.",
    from: "Sam Dube",
    time: "May 18, 09:13 AM",
    unread: true,
  },
  {
    id: 2,
    type: "system",
    title: "Semester 1 Timetable Published",
    message: "Semester 1 timetables are now available. Please review your allocated time slots and confirm any discrepancies with the scheduling office.",
    from: "Leila Moyo",
    time: "May 18, 09:13 AM",
    unread: true,
  },
  {
    id: 3,
    type: "message",
    title: "Room Request RRRR1 – Status Update",
    message: "Your room request RRRR1 has been reviewed and approved by the scheduler. The booking is now confirmed for the specified time slot.",
    from: "Sam Dube",
    time: "May 18, 03:06 PM",
    unread: false,
  },
  {
    id: 4,
    type: "message",
    title: "New Room Request: MAT210 – Discrete Mathematics",
    message: "Dr Dlamini has submitted room request RRRR1 for MAT210 – Discrete Mathematics scheduled for Wednesday, 20 May (08:30–10:30). Please review and respond.",
    from: "Dr Dlamini",
    time: "May 18, 03:08 PM",
    unread: false,
  },
  {
    id: 5,
    type: "message",
    title: "Room Request RRRR1 – Approved",
    message: "Dr Ndlovu has approved your room request RRRR1. The venue is available for your use during the requested time. No further action is required.",
    from: "Dr Ndlovu",
    time: "May 18, 03:12 PM",
    unread: false,
  },
];

const BellIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
    <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
  </svg>
);

const ChatIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
  </svg>
);

export default function LabSyncNotifications({ db, setDb, user, toast }) {
  const activeNav = "Notifications";
  const [selectedNotificationId, setSelectedNotificationId] = useState(null);

  const raw = (db && db.notifications) || [];
  const notifications = raw.map((n) => ({
    id: n.id,
    type: n.type || (n.fromUserId ? "message" : "system"),
    title: n.title,
    message: n.message,
    from: (db && db.users && db.users.find((u) => u.id === n.fromUserId)?.name) || "System",
    time: n.createdAt ? fmt(n.createdAt) : "",
    unread: !(n.readBy || []).includes(user?.id),
  }));

  const unreadCount = notifications.filter((n) => n.unread).length;

  const toggleRead = (id) => {
    if (!setDb || !user) return;
    setDb((d) => {
      const list = (d.notifications || []).map((nn) => {
        if (nn.id !== id) return nn;
        const rb = new Set(nn.readBy || []);
        if (rb.has(user.id)) rb.delete(user.id);
        else rb.add(user.id);
        return { ...nn, readBy: Array.from(rb) };
      });
      return { ...d, notifications: list };
    });
  };

  // Mark notification as read when opening detail view
  const openNotification = (id) => {
    setSelectedNotificationId(id);
    const notification = raw.find((n) => n.id === id);
    if (notification && !notification.readBy?.includes(user?.id)) {
      // Mark as read when opening
      if (!setDb || !user) return;
      setDb((d) => {
        const list = (d.notifications || []).map((nn) => {
          if (nn.id !== id) return nn;
          const rb = new Set(nn.readBy || []);
          rb.add(user.id);
          return { ...nn, readBy: Array.from(rb) };
        });
        return { ...d, notifications: list };
      });
    }
  };

  const closeNotification = () => {
    setSelectedNotificationId(null);
  };

  const markAllRead = () => {
    if (!setDb || !user) {
      toast?.("All notifications marked as read.", "success");
      return;
    }
    const visibleIds = (raw || []).filter((n) => n.toRole === "All" || n.toRole === user.role || n.toUserId === user.id).map((n) => n.id);
    setDb((d) => ({
      ...d,
      notifications: (d.notifications || []).map((n) => visibleIds.includes(n.id) ? { ...n, readBy: Array.from(new Set([...(n.readBy||[]), user.id])) } : n),
    }));
    toast?.("All notifications marked as read.", "success");
  };

  const navItems = [
    { label: "Overview" },
    { label: "Modules" },
    { label: "Room Request" },
    { label: "Notifications" },
    { label: "Notify" },
    { label: "Settings" },
  ];

  return (
    <>
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .notif-close-btn:hover {
          background: #f1f5f9 !important;
          color: #475569 !important;
        }
        .notif-modal-close-btn:hover {
          background: #1e40af !important;
        }
      `}</style>
      <div style={{ padding: 0, minHeight: "100vh", width: "100%", background: "#f6f8fb" }}>
        <div style={{ ...s.card, width: "100%", maxWidth: "none", margin: 0, minHeight: "100vh", borderRadius: 0 }}>
        <div style={{ ...s.cardHeader, padding: "24px 32px" }}>
          <div style={s.inboxRow}>
            <span style={s.inboxLabel}>Inbox</span>
            {unreadCount > 0 && (
              <span style={s.newBadge}>{unreadCount} new</span>
            )}
          </div>
          <button
            style={{ ...s.markAllBtn, padding: "8px 16px", fontSize: 14 }}
            onClick={markAllRead}
            disabled={unreadCount === 0}
          >
            Mark all read
          </button>
        </div>

        <div>
          {notifications.map((n, idx) => (
            <div
              key={`${n.id}-${idx}`}
              onClick={() => openNotification(n.id)}
              title="Click to view message"
              style={{
                ...s.row,
                backgroundColor: n.unread ? "#f0f4ff" : "#ffffff",
                borderTop: idx === 0 ? "1px solid #e8eaf0" : "1px solid #e8eaf0",
                cursor: "pointer",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = n.unread ? "#e4ecff" : "#f8f9fc";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = n.unread ? "#f0f4ff" : "#ffffff";
              }}
            >
              <div style={{
                ...s.rowIcon,
                backgroundColor: n.type === "system" ? "#fff8e1" : "#e8f4fd",
                color: n.type === "system" ? "#f59e0b" : "#1a73e8",
              }}>
                {n.type === "system" ? <BellIcon /> : <ChatIcon />}
              </div>

              <div style={{ ...s.rowBody, paddingRight: 18 }}>
                <div style={s.rowTop}>
                  <span style={{
                    ...s.rowTitle,
                    fontWeight: n.unread ? 700 : 500,
                    color: n.unread ? "#0f172a" : "#475569",
                  }}>
                    {n.title}
                  </span>
                  {n.unread && <span style={s.unreadDot} />}
                </div>
                <p style={{
                  ...s.rowMsg,
                  color: n.unread ? "#334155" : "#94a3b8",
                }}>
                  {n.message}
                </p>
                <span style={s.rowMeta}>From: {n.from} · {n.time}</span>
              </div>

              <div style={{
                ...s.statusPill,
                backgroundColor: n.unread ? "#dbeafe" : "#f1f5f9",
                color: n.unread ? "#1d4ed8" : "#94a3b8",
              }}>
                {n.unread ? "Unread" : "Read"}
              </div>
            </div>
          ))}
        </div>

        <div style={s.hint}>
          Click a notification to open and read the full message
        </div>

        {/* Notification Detail Modal */}
        {selectedNotificationId && (() => {
          const selected = notifications.find((n) => n.id === selectedNotificationId);
          if (!selected) return null;
          return (
            <div style={s.modalOverlay} onClick={closeNotification}>
              <div style={s.modalContent} onClick={(e) => e.stopPropagation()}>
                <div style={s.modalHeader}>
                  <div style={{display: "flex", alignItems: "center", gap: 12}}>
                    <div style={{
                      ...s.rowIcon,
                      backgroundColor: selected.type === "system" ? "#fff8e1" : "#e8f4fd",
                      color: selected.type === "system" ? "#f59e0b" : "#1a73e8",
                      width: 44,
                      height: 44,
                    }}>
                      {selected.type === "system" ? <BellIcon /> : <ChatIcon />}
                    </div>
                    <div>
                      <h2 style={s.modalTitle}>{selected.title}</h2>
                      <p style={s.modalMeta}>From: <strong>{selected.from}</strong> · {selected.time}</p>
                    </div>
                  </div>
                  <button
                    onClick={closeNotification}
                    style={s.closeButton}
                    title="Close message"
                  >
                    <SystemIcon name="x" size={14} />
                  </button>
                </div>

                <div style={s.modalBody}>
                  <p style={s.modalMessage}>{selected.message}</p>
                </div>

                <div style={s.modalFooter}>
                  <div style={{display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#475569"}}>
                    <span style={{width: 8, height: 8, borderRadius: "50%", background: "#22c55e"}}></span>
                    Message has been marked as read
                  </div>
                  <button
                    onClick={closeNotification}
                    style={s.modalCloseBtn}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
        </div>
      </div>
    </>
  );
}

const s = {
  shell: {
    display: "flex",
    height: "100vh",
    fontFamily: "'Segoe UI', 'Helvetica Neue', sans-serif",
    background: "#f0f2f8",
    overflow: "hidden",
  },

  /* Sidebar */
  sidebar: {
    width: 195,
    minWidth: 195,
    background: "#0f2044",
    display: "flex",
    flexDirection: "column",
    padding: "0 0 16px",
    position: "relative",
  },
  logo: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "20px 20px 16px",
  },
  logoIcon: {
    width: 28,
    height: 28,
    borderRadius: 6,
    background: "#1e40af",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    color: "#ffffff",
    fontWeight: 700,
    fontSize: 15,
    letterSpacing: "0.3px",
  },
  divider: {
    border: "none",
    borderTop: "1px solid rgba(255,255,255,0.1)",
    margin: "0 0 16px",
  },
  userBlock: {
    padding: "0 20px 20px",
  },
  userName: {
    color: "#ffffff",
    fontWeight: 600,
    fontSize: 14,
  },
  userRole: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 12,
    marginTop: 2,
  },
  nav: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    padding: "0 10px",
    flex: 1,
  },
  navItem: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "9px 12px",
    borderRadius: 8,
    border: "none",
    background: "none",
    cursor: "pointer",
    fontSize: 13.5,
    fontFamily: "inherit",
    textAlign: "left",
    position: "relative",
    transition: "background 0.15s",
  },
  navItemActive: {
    background: "rgba(255,255,255,0.12)",
  },
  navIcon: {
    display: "flex",
    alignItems: "center",
  },
  navBadge: {
    marginLeft: "auto",
    background: "#ef4444",
    color: "#fff",
    borderRadius: 99,
    fontSize: 10,
    fontWeight: 700,
    padding: "1px 6px",
    minWidth: 18,
    textAlign: "center",
  },
  signOut: {
    margin: "16px 10px 0",
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid rgba(255,255,255,0.15)",
    background: "none",
    color: "rgba(255,255,255,0.6)",
    fontSize: 13,
    cursor: "pointer",
    fontFamily: "inherit",
    textAlign: "left",
  },

  /* Main */
  main: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },
  topbar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "16px 32px",
    background: "#ffffff",
    borderBottom: "1px solid #e2e8f0",
  },
  pageTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 600,
    color: "#0f172a",
  },
  topbarRight: {
    display: "flex",
    alignItems: "center",
    gap: 16,
  },
  bellWrap: {
    position: "relative",
    color: "#64748b",
    cursor: "pointer",
  },
  bellBadge: {
    position: "absolute",
    top: -6,
    right: -6,
    background: "#ef4444",
    color: "#fff",
    borderRadius: 99,
    fontSize: 9,
    fontWeight: 700,
    padding: "1px 5px",
    minWidth: 16,
    textAlign: "center",
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: "50%",
    background: "#1d4ed8",
    color: "#fff",
    fontWeight: 700,
    fontSize: 12,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  },

  /* Content */
  content: {
    flex: 1,
    overflowY: "auto",
    padding: "28px 32px",
  },
  card: {
    background: "#ffffff",
    borderRadius: 12,
    border: "1px solid #e2e8f0",
    overflow: "hidden",
    boxShadow: "0 1px 6px rgba(0,0,0,0.05)",
    paddingBottom: 24,
  },
  cardHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "18px 24px",
    borderBottom: "1px solid #e8eaf0",
  },
  inboxRow: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },
  inboxLabel: {
    fontWeight: 800,
    fontSize: 20,
    color: "#0f172a",
  },
  newBadge: {
    background: "#fee2e2",
    color: "#dc2626",
    fontSize: 11,
    fontWeight: 700,
    padding: "2px 9px",
    borderRadius: 99,
  },
  markAllBtn: {
    background: "none",
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    padding: "6px 14px",
    fontSize: 12.5,
    color: "#475569",
    cursor: "pointer",
    fontFamily: "inherit",
    fontWeight: 500,
    transition: "all 0.15s",
  },

  /* Row */
  row: {
    display: "flex",
    alignItems: "flex-start",
    gap: 14,
    padding: "15px 24px",
    transition: "background-color 0.15s",
    userSelect: "none",
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  rowTop: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 3,
  },
  rowTitle: {
    fontSize: 18,
    lineHeight: 1.25,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: "50%",
    background: "#1d4ed8",
    flexShrink: 0,
  },
  rowMsg: {
    margin: "0 0 8px",
    fontSize: 16,
    lineHeight: 1.6,
  },
  rowMeta: {
    fontSize: 13.5,
    color: "#94a3b8",
  },
  statusPill: {
    flexShrink: 0,
    fontSize: 11,
    fontWeight: 600,
    padding: "3px 10px",
    borderRadius: 99,
    alignSelf: "center",
    letterSpacing: "0.2px",
  },

  /* Hint */
  hint: {
    padding: "12px 24px",
    fontSize: 11.5,
    color: "#b0bac9",
    textAlign: "center",
    borderTop: "1px solid #f1f5f9",
    fontStyle: "italic",
  },

  /* Modal */
  modalOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(15, 23, 42, 0.7)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
    animation: "fadeIn 0.2s ease-out",
  },
  modalContent: {
    background: "#ffffff",
    borderRadius: 16,
    boxShadow: "0 20px 60px rgba(0, 0, 0, 0.3)",
    maxWidth: 600,
    minWidth: 400,
    maxHeight: "85vh",
    display: "flex",
    flexDirection: "column",
    animation: "slideUp 0.3s ease-out",
  },
  modalHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
    padding: "28px 32px",
    borderBottom: "1px solid #e2e8f0",
  },
  modalTitle: {
    margin: 0,
    fontSize: 20,
    fontWeight: 700,
    color: "#0f172a",
    lineHeight: 1.3,
  },
  modalMeta: {
    margin: "6px 0 0",
    fontSize: 13,
    color: "#64748b",
    lineHeight: 1.4,
  },
  closeButton: {
    background: "none",
    border: "none",
    fontSize: 24,
    color: "#94a3b8",
    cursor: "pointer",
    padding: 0,
    width: 32,
    height: 32,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    transition: "all 0.15s",
  },
  modalBody: {
    flex: 1,
    padding: "24px 32px",
    overflowY: "auto",
  },
  modalMessage: {
    margin: 0,
    fontSize: 15,
    lineHeight: 1.8,
    color: "#334155",
    whiteSpace: "pre-wrap",
    wordWrap: "break-word",
  },
  modalFooter: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "20px 32px",
    borderTop: "1px solid #e2e8f0",
    background: "#f8fafc",
    borderRadius: "0 0 16px 16px",
  },
  modalCloseBtn: {
    background: "#1d4ed8",
    color: "#ffffff",
    border: "none",
    borderRadius: 8,
    padding: "8px 20px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    transition: "all 0.15s",
  },
};
