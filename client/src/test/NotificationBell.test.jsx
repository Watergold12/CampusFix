import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import NotificationBell from '../components/NotificationBell'
import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications'

vi.mock('../api/notifications', () => ({
  getUnreadNotificationCount: vi.fn(),
  listNotifications: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
}))

const notification = {
  _id: 'notification-1',
  request: { _id: 'request-1' },
  message: 'New comment on: Broken sink',
  createdAt: '2026-12-01T10:00:00.000Z',
  readAt: null,
}

function renderBell(admin = false) {
  return render(
    <MemoryRouter>
      <NotificationBell admin={admin} />
    </MemoryRouter>,
  )
}

describe('NotificationBell', () => {
  afterEach(() => vi.useRealTimers())

  beforeEach(() => {
    getUnreadNotificationCount.mockResolvedValue(1)
    listNotifications.mockResolvedValue({ data: { notifications: [notification] } })
    markNotificationRead.mockResolvedValue({ ...notification, readAt: '2026-12-02T10:00:00.000Z' })
    markAllNotificationsRead.mockResolvedValue(1)
  })

  it('shows unread count and loads notification links for the current role', async () => {
    renderBell(true)

    const trigger = await screen.findByRole('button', { name: 'Notifications, 1 unread' })
    expect(trigger.querySelector('.notification-badge')).toHaveTextContent('1')
    fireEvent.click(trigger)
    expect(await screen.findByText('New comment on: Broken sink')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /New comment on: Broken sink/ })).toHaveAttribute(
      'href',
      '/admin/requests/request-1',
    )
    expect(listNotifications).toHaveBeenCalledWith({ page: 1, pageSize: 10 })
  })

  it('marks individual and all notifications as read', async () => {
    renderBell()
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }))
    await screen.findByText('New comment on: Broken sink')

    fireEvent.click(screen.getByRole('button', {
      name: 'Mark notification as read: New comment on: Broken sink',
    }))
    await waitFor(() => expect(markNotificationRead).toHaveBeenCalledWith('notification-1'))

    fireEvent.click(screen.getByRole('button', { name: /mark all read/i }))
    await waitFor(() => expect(markAllNotificationsRead).toHaveBeenCalledOnce())
  })

  it('preserves the populated request link when the mark-read response has only an ID', async () => {
    listNotifications.mockResolvedValueOnce({ data: { notifications: [notification] } })
      .mockRejectedValueOnce(new Error('Refresh unavailable'))
    markNotificationRead.mockResolvedValue({
      ...notification,
      request: 'request-1',
      readAt: '2026-12-02T10:00:00.000Z',
    })
    renderBell()
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }))

    fireEvent.click(await screen.findByRole('button', {
      name: 'Mark notification as read: New comment on: Broken sink',
    }))

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /New comment on: Broken sink/ })).toHaveAttribute(
        'href',
        '/requests/request-1',
      )
    })
  })

  it('shows empty and retryable error states', async () => {
    listNotifications.mockRejectedValueOnce(new Error('Notifications unavailable'))
    listNotifications.mockResolvedValue({ data: { notifications: [] } })
    renderBell()

    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Notifications unavailable')
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByText('You’re all caught up.')).toBeInTheDocument()
  })

  it('refreshes unread counts every 30 seconds', async () => {
    vi.useFakeTimers()
    renderBell()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    getUnreadNotificationCount.mockClear()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000)
    })

    expect(getUnreadNotificationCount).toHaveBeenCalledOnce()
  })
})
