import { useState } from 'react'
import { Activity, Building2, ClipboardList, LayoutDashboard, LogOut, Menu, Plus, ShieldCheck, X } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { homeForRole } from '../auth/authUtils'
import NotificationBell from './NotificationBell'

export default function AppShell({ children }) {
  const { user, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()
  const admin = user?.role === 'administrator'
  const dashboardPath = homeForRole(user?.role)

  function logout() {
    signOut()
    navigate('/login', { replace: true })
  }

  const links = admin
    ? [{ to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true }, { to: '/admin/requests', label: 'All requests', icon: ClipboardList }]
    : [{ to: '/student', label: 'My requests', icon: LayoutDashboard, end: true }]

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <Link className="brand shell-brand" to={dashboardPath} onClick={() => setMenuOpen(false)}>
          <span className="brand-icon"><Building2 size={20} /></span>
          <span>Campus<span>Fix</span></span>
        </Link>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              end={end}
              to={to}
              className={({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={18} /><span>{label}</span>
            </NavLink>
          ))}
          {!admin && (
            <NavLink
              to="/requests/new"
              className={({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              <Plus size={18} /><span>New request</span>
            </NavLink>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="campus-note">{admin ? <ShieldCheck size={17} /> : <Activity size={17} />}<span><strong>{admin ? 'Campus operations' : 'Campus care'}</strong><small>Better, together.</small></span></div>
          <button className="nav-link logout-button" type="button" onClick={logout}>
            <LogOut size={18} /><span>Sign out</span>
          </button>
        </div>
      </aside>
      {menuOpen && <button className="sidebar-scrim" type="button" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <section className="workspace">
        <header className="topbar">
          <button className="mobile-menu-button" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <span className="topbar-context">{admin ? 'Administrator portal' : 'Student portal'}</span>
          <NotificationBell admin={admin} />
          <div className="topbar-user">
            <span className="avatar">{(user?.name || 'U').slice(0, 1).toUpperCase()}</span>
            <span className="user-label"><strong>{user?.name}</strong><small>{admin ? 'Administrator' : 'Student'}</small></span>
          </div>
        </header>
        <main className="workspace-content">{children}</main>
      </section>
    </div>
  )
}
