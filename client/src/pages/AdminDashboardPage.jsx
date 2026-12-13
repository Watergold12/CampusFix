import { useCallback, useEffect, useState } from 'react'
import { Activity, CheckCircle2, Clock3, Search, ShieldCheck, SlidersHorizontal, Wrench } from 'lucide-react'
import AppShell from '../components/AppShell'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingState from '../components/LoadingState'
import RequestCard from '../components/RequestCard'
import { getAdminStats, listAdminRequests } from '../api/requests'
import { errorMessage } from '../auth/authUtils'

const initialStats = { total: 0, byStatus: {}, byPriority: {} }

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(initialStats)
  const [requests, setRequests] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [filters, setFilters] = useState({ search: '', status: '', priority: '' })
  const [appliedFilters, setAppliedFilters] = useState(filters)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    try {
      const [statsResult, requestResult] = await Promise.all([
        getAdminStats(),
        listAdminRequests({ ...appliedFilters, page: pagination.page, pageSize: 10 }),
      ])
      setError('')
      setStats(statsResult)
      setRequests(requestResult.data.requests)
      setPagination(requestResult.pagination)
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [appliedFilters, pagination.page])

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) loadData()
    })
    return () => { active = false }
  }, [loadData])
  const retry = useCallback(() => {
    setLoading(true)
    loadData()
  }, [loadData])

  function applyFilters(event) {
    event.preventDefault()
    setLoading(true)
    setPagination((current) => ({ ...current, page: 1 }))
    setAppliedFilters(filters)
  }

  return (
    <AppShell>
      <div className="page-heading admin-heading">
        <div><p className="eyebrow-light"><ShieldCheck size={14} /> CAMPUS OPERATIONS</p><h1>Campus overview</h1><p>Every report is a chance to make campus work a little better.</p></div>
        <span className="admin-badge"><span /> Admin workspace</span>
      </div>
      <section className="metric-grid admin-metrics" aria-label="Campus request statistics">
        <article className="metric-card"><span className="metric-label">Total requests</span><strong>{loading ? '—' : stats.total}</strong><small>Across campus</small><span className="metric-icon metric-icon-green"><Activity size={17} /></span></article>
        <article className="metric-card"><span className="metric-label">Awaiting attention</span><strong>{loading ? '—' : stats.byStatus?.submitted || 0}</strong><small>Newly submitted</small><span className="metric-icon metric-icon-amber"><Clock3 size={17} /></span></article>
        <article className="metric-card"><span className="metric-label">Being resolved</span><strong>{loading ? '—' : stats.byStatus?.in_progress || 0}</strong><small>Currently in progress</small><span className="metric-icon metric-icon-blue"><Wrench size={17} /></span></article>
        <article className="metric-card"><span className="metric-label">Resolved</span><strong>{loading ? '—' : stats.byStatus?.resolved || 0}</strong><small>Completed fixes</small><span className="metric-icon metric-icon-green"><CheckCircle2 size={17} /></span></article>
      </section>
      <section className="list-section">
        <div className="section-heading"><div><h2>Maintenance requests</h2><p>Search and prioritize campus needs.</p></div><span className="count-chip">{pagination.total} total</span></div>
        <form className="filter-toolbar admin-filters" onSubmit={applyFilters}>
          <label className="search-control"><Search size={17} /><span className="sr-only">Search all requests</span><input value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="Search title, details, location…" /></label>
          <label className="select-control"><span className="sr-only">Filter requests by status</span><select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All statuses</option><option value="submitted">Submitted</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="rejected">Rejected</option></select></label>
          <label className="select-control"><span className="sr-only">Filter requests by priority</span><select value={filters.priority} onChange={(event) => setFilters({ ...filters, priority: event.target.value })}><option value="">All priorities</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
          <button className="button button-primary filter-submit" type="submit"><SlidersHorizontal size={15} /> Filter</button>
        </form>
        {loading ? <LoadingState label="Loading campus requests…" /> : error ? <ErrorMessage message={error} onRetry={retry} /> : requests.length ? (
          <>
            <div className="request-list">{requests.map((item) => <RequestCard key={item._id} request={item} admin />)}</div>
            {pagination.pages > 1 && <div className="pagination"><button className="button button-secondary" type="button" disabled={pagination.page <= 1} onClick={() => { setLoading(true); setPagination({ ...pagination, page: pagination.page - 1 }) }}>Previous</button><span>Page {pagination.page} of {pagination.pages}</span><button className="button button-secondary" type="button" disabled={pagination.page >= pagination.pages} onClick={() => { setLoading(true); setPagination({ ...pagination, page: pagination.page + 1 }) }}>Next</button></div>}
          </>
        ) : <EmptyState title="No requests found" message="Try adjusting the filters or check back when new reports arrive." />}
      </section>
    </AppShell>
  )
}
