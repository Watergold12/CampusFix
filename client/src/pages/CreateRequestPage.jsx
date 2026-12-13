import { useState } from 'react'
import { ArrowLeft, ArrowRight, ClipboardPlus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import AppShell from '../components/AppShell'
import { createRequest } from '../api/requests'
import { errorMessage } from '../auth/authUtils'

const initialForm = { title: '', description: '', location: '', category: '' }

export default function CreateRequestPage() {
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const created = await createRequest(form)
      navigate(`/requests/${created._id || created.id}`, { replace: true })
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AppShell>
      <Link className="back-link" to="/student"><ArrowLeft size={15} /> Back to my requests</Link>
      <div className="form-page-heading">
        <span className="form-page-icon"><ClipboardPlus size={21} /></span>
        <div><p className="eyebrow-light">LET’S MAKE CAMPUS BETTER</p><h1>New maintenance request</h1><p>Tell us what needs attention and where we can find it.</p></div>
      </div>
      <form className="request-form-card" onSubmit={submit}>
        <div className="form-section-title"><span>01</span><div><h2>What needs fixing?</h2><p>A clear description helps us get the right team on it.</p></div></div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <label className="request-field"><span>Request title</span><input required minLength={3} maxLength={120} value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="e.g. Water fountain not working" /></label>
        <label className="request-field"><span>Details</span><textarea required minLength={10} maxLength={5000} rows={5} value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="Tell us what happened and anything else that might help…" /><small>{form.description.length}/5000</small></label>
        <div className="form-grid">
          <label className="request-field"><span>Location</span><input required maxLength={200} value={form.location} onChange={(event) => update('location', event.target.value)} placeholder="Building, floor, room…" /></label>
          <label className="request-field"><span>Category</span><select required value={form.category} onChange={(event) => update('category', event.target.value)}><option value="" disabled>Select a category</option><option>Electrical</option><option>Plumbing</option><option>Heating & cooling</option><option>Cleaning</option><option>Furniture</option><option>Grounds</option><option>Other</option></select></label>
        </div>
        <div className="request-form-footer"><p>Priority and status will be managed by the campus team.</p><button className="button button-primary" type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit request'}{!submitting && <ArrowRight size={16} />}</button></div>
      </form>
    </AppShell>
  )
}
