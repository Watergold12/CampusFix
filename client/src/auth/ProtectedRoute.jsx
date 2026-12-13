import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './useAuth.js'
import { homeForRole } from './authUtils'

export function ProtectedRoute({ allowedRoles }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <main className="auth-loading" aria-live="polite">
        <span className="loading-mark" aria-hidden="true" />
        <p>Restoring your secure session…</p>
      </main>
    )
  }
  if (!user) {
    return <Navigate to="/login" replace />
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={homeForRole(user.role)} replace />
  }
  return <Outlet />
}
