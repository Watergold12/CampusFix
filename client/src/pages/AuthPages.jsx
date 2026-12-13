import { useState } from 'react'
import { ArrowRight, Building2, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import { errorMessage, homeForRole } from '../auth/authUtils'

function AuthLayout({ children, mode }) {
  return (
    <main className="auth-page">
      <section className="auth-story" aria-label="CampusFix introduction">
        <Link className="brand brand-light" to="/">
          <span className="brand-icon"><Building2 size={21} /></span>
          <span>Campus<span>Fix</span></span>
        </Link>
        <div className="story-content">
          <div className="eyebrow"><span /> CAMPUS CARE, CONNECTED</div>
          <h1>A better campus<br />starts with <em>being heard.</em></h1>
          <p>Report what needs attention. Follow every fix. Help make the place you call home a little better.</p>
          <div className="story-note">
            <span className="note-icon"><ShieldCheck size={18} /></span>
            <span><strong>Here for your campus</strong><small>One simple place to make things better.</small></span>
          </div>
        </div>
        <div className="story-footer">A more caring campus, one request at a time.</div>
      </section>
      <section className="auth-panel">
        <div className="mobile-brand">
          <Link className="brand" to="/">
            <span className="brand-icon"><Building2 size={21} /></span>
            <span>Campus<span>Fix</span></span>
          </Link>
        </div>
        <div className="auth-card">
          {children}
          <p className="auth-switch">
            {mode === 'login' ? 'New to CampusFix?' : 'Already have an account?'}
            {' '}
            <Link to={mode === 'login' ? '/register' : '/login'}>
              {mode === 'login' ? 'Create an account' : 'Sign in'}
            </Link>
          </p>
        </div>
        <footer className="auth-legal">© 2026 CampusFix <span>·</span> Made for campus communities</footer>
      </section>
    </main>
  )
}

function AuthField({ icon: Icon, label, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <span className="field-control">
        <Icon size={17} aria-hidden="true" />
        <input {...props} />
      </span>
    </label>
  )
}

export function LoginPage() {
  const { signIn, user, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user) return <Navigate to={homeForRole(user.role)} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const currentUser = await signIn(form)
      navigate(location.state?.from?.pathname || homeForRole(currentUser.role), { replace: true })
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout mode="login">
      <div className="auth-heading">
        <span className="form-kicker">WELCOME BACK</span>
        <h2>Sign in to your space</h2>
        <p>Keep your campus moving forward.</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error && <div className="form-error" role="alert">{error}</div>}
        <AuthField
          icon={Mail}
          label="Campus email"
          type="email"
          autoComplete="email"
          placeholder="you@university.edu"
          required
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
        />
        <AuthField
          icon={LockKeyhole}
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          required
          value={form.password}
          onChange={(event) => setForm({ ...form, password: event.target.value })}
        />
        <button className="button button-primary auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
          {!submitting && <ArrowRight size={17} />}
        </button>
      </form>
    </AuthLayout>
  )
}

export function RegisterPage() {
  const { signUp, user, loading } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user) return <Navigate to={homeForRole(user.role)} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const currentUser = await signUp(form)
      navigate(homeForRole(currentUser.role), { replace: true })
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout mode="register">
      <div className="auth-heading">
        <span className="form-kicker">JOIN YOUR COMMUNITY</span>
        <h2>Create your account</h2>
        <p>Be part of a campus that takes care of itself.</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error && <div className="form-error" role="alert">{error}</div>}
        <AuthField
          icon={UserRound}
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Your name"
          minLength={2}
          maxLength={80}
          required
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
        />
        <AuthField
          icon={Mail}
          label="Campus email"
          type="email"
          autoComplete="email"
          placeholder="you@university.edu"
          required
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
        />
        <AuthField
          icon={LockKeyhole}
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 10 characters"
          minLength={10}
          maxLength={128}
          required
          value={form.password}
          onChange={(event) => setForm({ ...form, password: event.target.value })}
        />
        <button className="button button-primary auth-submit" type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create student account'}
          {!submitting && <ArrowRight size={17} />}
        </button>
        <p className="privacy-note"><ShieldCheck size={15} /> Your account is private and secure.</p>
      </form>
    </AuthLayout>
  )
}
