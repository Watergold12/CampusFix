export default function LoadingState({ label = 'Loading your workspace…' }) {
  return (
    <div className="state-card" role="status" aria-live="polite">
      <span className="loading-mark" aria-hidden="true" />
      <p>{label}</p>
    </div>
  )
}
