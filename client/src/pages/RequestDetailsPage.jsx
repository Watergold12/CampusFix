import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, CalendarDays, MapPin, Paperclip, Save, Send, ShieldCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import AppShell from '../components/AppShell'
import AttachmentUploader from '../components/AttachmentUploader'
import CommentSection from '../components/CommentSection'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingState from '../components/LoadingState'
import ProtectedImage from '../components/ProtectedImage'
import {
  getAdminRequest,
  getStudentRequest,
  updateAdminRequest,
  updateStudentRequest,
  uploadAttachments,
} from '../api/requests'
import { useAuth } from '../auth/useAuth'
import { errorMessage } from '../auth/authUtils'

const statusNames = { submitted: 'Submitted', in_progress: 'In progress', resolved: 'Resolved', rejected: 'Rejected' }
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

export default function RequestDetailsPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const admin = user?.role === 'administrator'
  const [request, setRequest] = useState(null)
  const [form, setForm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadRequest = useCallback(async () => {
    try {
      const result = admin ? await getAdminRequest(id) : await getStudentRequest(id)
      setError('')
      setRequest(result)
      setForm({
        title: result.title,
        description: result.description,
        location: result.location,
        category: result.category,
        status: result.status,
        priority: result.priority,
        note: '',
      })
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [admin, id])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) loadRequest() })
    return () => { active = false }
  }, [loadRequest])

  async function save(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)
    try {
      let updated
      if (admin) {
        const payload = {}
        if (form.status !== request.status) payload.status = form.status
        if (form.priority !== request.priority) payload.priority = form.priority
        if (payload.status && form.note) payload.note = form.note
        if (!Object.keys(payload).length) {
          setNotice('There are no changes to save.')
          return
        }
        updated = await updateAdminRequest(id, payload)
      } else {
        updated = await updateStudentRequest(id, {
          title: form.title,
          description: form.description,
          location: form.location,
          category: form.category,
        })
      }
      setRequest(updated)
      setForm((current) => ({ ...current, ...updated, note: '' }))
      setNotice('Your changes have been saved.')
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function addAttachments(requestId, files) {
    await uploadAttachments(requestId, files)
    const updated = await getStudentRequest(requestId)
    setRequest(updated)
    setNotice('Your images have been uploaded.')
  }

  if (loading) return <AppShell><LoadingState label="Loading request details…" /></AppShell>
  if (error && !request) return <AppShell><ErrorMessage message={error} onRetry={() => { setLoading(true); loadRequest() }} /></AppShell>
  if (!request) return <AppShell><EmptyState title="Request not found" message="This request may no longer be available." /></AppShell>

  const editable = admin || request.status === 'submitted'
  const destination = admin ? '/admin' : '/student'

  return (
    <AppShell>
      <Link className="back-link" to={destination}><ArrowLeft size={15} /> Back to {admin ? 'campus overview' : 'my requests'}</Link>
      <div className="details-heading">
        <div><p className="eyebrow-light">MAINTENANCE REQUEST</p><h1>{request.title}</h1><div className="details-meta"><span><MapPin size={14} />{request.location}</span><span><CalendarDays size={14} />{dateFormat.format(new Date(request.createdAt))}</span></div></div>
        <span className={`status-pill status-${request.status}`}>{statusNames[request.status] || request.status}</span>
      </div>
      {error && <ErrorMessage message={error} />}
      {notice && <p className="success-notice" role="status"><ShieldCheck size={16} />{notice}</p>}
      <div className="details-layout">
        <div className="details-main">
          <form className="request-form-card details-form" onSubmit={save}>
            <div className="form-section-title"><span>01</span><div><h2>Request information</h2><p>{editable ? 'Review or update the details below.' : 'Your request is being worked on.'}</p></div></div>
            <label className="request-field"><span>Title</span><input disabled={!editable || admin} required minLength={3} maxLength={120} value={form.title || ''} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
            <label className="request-field"><span>Details</span><textarea disabled={!editable || admin} required minLength={10} maxLength={5000} rows={5} value={form.description || ''} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
            <div className="form-grid">
              <label className="request-field"><span>Location</span><input disabled={!editable || admin} required value={form.location || ''} onChange={(event) => setForm({ ...form, location: event.target.value })} /></label>
              <label className="request-field"><span>Category</span>{admin ? <input disabled value={form.category || ''} /> : <input disabled={!editable} required value={form.category || ''} onChange={(event) => setForm({ ...form, category: event.target.value })} />}</label>
            </div>
            {admin && (
              <div className="form-grid">
                <label className="request-field"><span>Status</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="submitted">Submitted</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="rejected">Rejected</option></select></label>
                <label className="request-field"><span>Priority</span><select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
                <label className="request-field form-grid-wide"><span>Status note (optional)</span><input maxLength={500} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Add a note about this update" /></label>
              </div>
            )}
            {editable && <div className="request-form-footer"><p>{admin ? 'Status changes are recorded in the request history.' : 'You can edit your request until work begins.'}</p><button className="button button-primary" disabled={saving} type="submit"><Save size={15} />{saving ? 'Saving…' : 'Save changes'}</button></div>}
          </form>
          <section className="request-form-card attachment-section">
            <div className="form-section-title"><span>02</span><div><h2><Paperclip size={16} /> Photos</h2><p>Images help the team understand what needs attention.</p></div></div>
            {request.attachments?.length ? <div className="stored-attachments">{request.attachments.map((attachment) => <ProtectedImage key={attachment._id} requestId={id} attachment={attachment} admin={admin} />)}</div> : <p className="no-attachments">No photos attached to this request.</p>}
            {!admin && request.status === 'submitted' && <AttachmentUploader requestId={id} onUpload={addAttachments} />}
          </section>
          <CommentSection requestId={id} admin={admin} />
        </div>
        <aside className="details-side-card"><span className="side-card-icon"><Send size={17} /></span><h2>Thanks for speaking up.</h2><p>Your report helps keep campus welcoming for everyone. The campus team will update the status as they make progress.</p><div className="side-card-status"><span className={`status-dot status-${request.status}`} />{statusNames[request.status] || request.status}</div></aside>
      </div>
    </AppShell>
  )
}
