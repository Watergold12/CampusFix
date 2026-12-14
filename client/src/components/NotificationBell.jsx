import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, Check, CheckCheck, LoaderCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications'
import { errorMessage } from '../auth/authUtils'

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

function requestPath(request, admin) {
  const id = request?._id || request?.id
  if (!id) return admin ? '/admin' : '/student'
  return `${admin ? '/admin/requests' : '/requests'}/${encodeURIComponent(id)}`
}

export default function NotificationBell({ admin = false }) {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [markingAll, setMarkingAll] = useState(false)
  const panelRef = useRef(null)
  const openRef = useRef(open)

  useEffect(() => {
    openRef.current = open
  }, [open])

  const refresh = useCallback(async (includeList = false) => {
    setError('')
    try {
      const [count, list] = await Promise.all([
        getUnreadNotificationCount(),
        includeList ? listNotifications({ page: 1, pageSize: 10 }) : Promise.resolve(null),
      ])
      setUnreadCount(count)
      if (list) setNotifications(list.data.notifications)
    } catch (refreshError) {
      setError(errorMessage(refreshError))
    }
  }, [])

  useEffect(() => {
    queueMicrotask(() => refresh(false))
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh(openRef.current)
    }, 30000)
    const refreshOnFocus = () => refresh(openRef.current)
    const refreshOnVisibility = () => {
      if (document.visibilityState === 'visible') refresh(openRef.current)
    }
    window.addEventListener('focus', refreshOnFocus)
    document.addEventListener('visibilitychange', refreshOnVisibility)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshOnFocus)
      document.removeEventListener('visibilitychange', refreshOnVisibility)
    }
  }, [refresh])

  useEffect(() => {
    if (!open) return undefined
    function closeOutside(event) {
      if (!panelRef.current?.contains(event.target)) setOpen(false)
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  async function markRead(id) {
    try {
      const updated = await markNotificationRead(id)
      setNotifications((current) => current.map((item) => (
        (item._id || item.id) === id ? { ...item, ...updated, request: item.request } : item
      )))
      await refresh(true)
    } catch (markError) {
      setError(errorMessage(markError))
    }
  }

  async function markAllRead() {
    setMarkingAll(true)
    try {
      await markAllNotificationsRead()
      setUnreadCount(0)
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })))
    } catch (markError) {
      setError(errorMessage(markError))
    } finally {
      setMarkingAll(false)
    }
  }

  function toggleOpen() {
    if (!open) {
      setLoading(true)
      refresh(true).finally(() => setLoading(false))
    }
    setOpen((current) => !current)
  }

  return (
    <div className="notification-wrap" ref={panelRef}>
      <button
        className="notification-trigger"
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={open}
        aria-controls="notification-panel"
        onClick={toggleOpen}
      >
        <Bell size={18} />
        {unreadCount > 0 && <span className="notification-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && (
        <section className="notification-panel" id="notification-panel" aria-label="Notifications">
          <header className="notification-panel-heading">
            <div><h2>Notifications</h2><span>{unreadCount} unread</span></div>
            <button type="button" className="notification-mark-all" onClick={markAllRead} disabled={!unreadCount || markingAll}>
              <CheckCheck size={14} />{markingAll ? 'Marking…' : 'Mark all read'}
            </button>
          </header>
          {error && <p className="notification-error" role="alert">{error}</p>}
          {loading ? (
            <p className="notification-state" role="status"><LoaderCircle size={16} className="notification-spinner" /> Loading notifications…</p>
          ) : notifications.length === 0 ? (
            <p className="notification-state">You’re all caught up.</p>
          ) : (
            <ul className="notification-list">
              {notifications.map((item) => {
                const id = item._id || item.id
                const unread = !item.readAt
                return (
                  <li className={`notification-item${unread ? ' notification-unread' : ''}`} key={id}>
                    <Link to={requestPath(item.request, admin)} onClick={() => setOpen(false)}>
                      <strong>{item.message}</strong>
                      <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
                    </Link>
                    {unread && (
                      <button
                        type="button"
                        className="notification-mark-one"
                        aria-label={`Mark notification as read: ${item.message}`}
                        onClick={() => markRead(id)}
                      >
                        <Check size={14} />
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          {error && <button className="notification-retry" type="button" onClick={() => refresh(true)}>Try again</button>}
        </section>
      )}
    </div>
  )
}
