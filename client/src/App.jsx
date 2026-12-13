import './App.css'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { useAuth } from './auth/useAuth'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { homeForRole } from './auth/authUtils'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import StudentDashboardPage from './pages/StudentDashboardPage'
import AdminDashboardPage from './pages/AdminDashboardPage'
import CreateRequestPage from './pages/CreateRequestPage'
import RequestDetailsPage from './pages/RequestDetailsPage'

function AppRoutes() {
  const { user, loading } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute allowedRoles={['student']} />}>
        <Route path="/student/*" element={<StudentDashboardPage />} />
        <Route path="/requests/new" element={<CreateRequestPage />} />
        <Route path="/requests/:id" element={<RequestDetailsPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={['administrator']} />}>
        <Route path="/admin/*" element={<AdminDashboardPage />} />
        <Route path="/admin/requests/:id" element={<RequestDetailsPage />} />
      </Route>
      <Route
        path="*"
        element={loading ? null : <Navigate to={user ? homeForRole(user.role) : '/login'} replace />}
      />
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
