import { ArrowUpRight, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'

const statusLabels = {
  submitted: 'Submitted',
  in_progress: 'In progress',
  resolved: 'Resolved',
  rejected: 'Rejected',
}

function formatDate(value) {
  if (!value) return 'Recently'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

export default function RequestCard({ request, admin = false }) {
  return (
    <Link className="request-card" to={`${admin ? '/admin/requests' : '/requests'}/${request._id || request.id}`}>
      <span className={`status-dot status-${request.status}`} aria-hidden="true" />
      <span className="request-card-main">
        <span className="request-card-top">
          <strong>{request.title}</strong>
          <span className={`status-pill status-${request.status}`}>{statusLabels[request.status] || request.status}</span>
        </span>
        <span className="request-card-description">{request.description}</span>
        <span className="request-card-meta">
          {admin && request.requester?.name && <span>{request.requester.name}</span>}
          <span><MapPin size={13} />{request.location}</span>
          <span>{request.category}</span>
          <span>{formatDate(request.createdAt)}</span>
        </span>
      </span>
      <span className={`priority-label priority-${request.priority}`}>{request.priority}</span>
      <ArrowUpRight className="request-arrow" size={17} aria-hidden="true" />
    </Link>
  )
}
