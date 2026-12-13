import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, Plus, Search, SlidersHorizontal, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import AppShell from '../components/AppShell'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingState from '../components/LoadingState'
import RequestCard from '../components/RequestCard'
import { listStudentRequests } from '../api/requests'
import { errorMessage } from '../auth/authUtils'
import { filterStudentRequests, summarizeStudentRequests } from './requestFilters'

const pageSize = 100

export default function StudentDashboardPage() {
  const [requests, setRequests] = useState([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadRequests = useCallback(async () => {
    try {
      let page = 1
      let pages = 1
      const allRequests = []
      while (page <= pages) {
        const result = await listStudentRequests({ page, pageSize })
        allRequests.push(...result.data.requests)
        pages = result.pagination.pages
        page += 1
      }
      setError('')
      setRequests(allRequests)
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) loadRequests()
    })
    return () => { active = false }
  }, [loadRequests])
  const retry = useCallback(() => {
    setLoading(true)
    loadRequests()
  }, [loadRequests])

  const filtered = useMemo(
    () => filterStudentRequests(requests, { search, status }),
    [requests, search, status],
  )
  const summary = useMemo(() => summarizeStudentRequests(requests), [requests])

  return (
    <AppShell>
      <div className="page-heading">
        <div>
          <p className="eyebrow-light"><Sparkles size={14} /> YOUR CAMPUS, YOUR VOICE</p>
          <h1>Good to see you.</h1>
          <p>Keep an eye on the little things that make campus feel like home.</p>
        </div>
        <Link className="button button-primary heading-action" to="/requests/new"><Plus size={17} /> New request</Link>
      </div>
      <section className="welcome-banner">
        <div><span className="banner-kicker">SMALL FIXES. BIG DIFFERENCE.</span><h2>Every better campus starts with a report.</h2><p>Share what needs attention and stay in the loop while we take care of it.</p></div>
        <div className="banner-orbit" aria-hidden="true"><span><Sparkles size={23} /></span></div>
      </section>
      <section className="metric-grid" aria-label="Request summary">
        <article className="metric-card"><span className="metric-label">All requests</span><strong>{loading ? '—' : summary.total}</strong><small>Submitted by you</small><span className="metric-icon metric-icon-green"><SlidersHorizontal size={17} /></span></article>
        <article className="metric-card"><span className="metric-label">In progress</span><strong>{loading ? '—' : summary.active}</strong><small>Being taken care of</small><span className="metric-icon metric-icon-amber"><ArrowRight size={17} /></span></article>
        <article className="metric-card"><span className="metric-label">Resolved</span><strong>{loading ? '—' : summary.resolved}</strong><small>Campus made better</small><span className="metric-icon metric-icon-blue"><Sparkles size={17} /></span></article>
      </section>
      <section className="list-section">
        <div className="section-heading"><div><h2>Your requests</h2><p>Track the progress of the things you’ve reported.</p></div><span className="count-chip">{filtered.length} total</span></div>
        <div className="filter-toolbar">
          <label className="search-control"><Search size={17} /><span className="sr-only">Search your requests</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search requests…" /></label>
          <label className="select-control"><span className="sr-only">Filter by status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option><option value="submitted">Submitted</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="rejected">Rejected</option></select></label>
        </div>
        {loading ? <LoadingState label="Gathering your requests…" /> : error ? <ErrorMessage message={error} onRetry={retry} /> : filtered.length ? (
          <div className="request-list">{filtered.map((item) => <RequestCard key={item._id} request={item} />)}</div>
        ) : requests.length ? (
          <EmptyState title="No matches just yet" message="Try a different search or status filter." />
        ) : (
          <EmptyState title="Nothing reported yet" message="Noticed something that could be better? Let the campus team know." action={<Link className="button button-primary" to="/requests/new"><Plus size={16} /> Create a request</Link>} />
        )}
      </section>
    </AppShell>
  )
}
