import { ClipboardList } from 'lucide-react'

export default function EmptyState({ title, message, action }) {
  return (
    <div className="state-card empty-state">
      <span className="empty-icon"><ClipboardList size={23} /></span>
      <h3>{title}</h3>
      <p>{message}</p>
      {action}
    </div>
  )
}
