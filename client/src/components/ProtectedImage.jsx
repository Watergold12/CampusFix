import { useEffect, useState } from 'react'
import { getAttachment } from '../api/requests'

export default function ProtectedImage({ requestId, attachment, admin = false }) {
  const [src, setSrc] = useState('')
  const [error, setError] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl = ''
    getAttachment(requestId, attachment.id || attachment._id, admin)
      .then((blob) => {
        if (active) {
          objectUrl = URL.createObjectURL(blob)
          setSrc(objectUrl)
        }
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [admin, attachment.id, attachment._id, requestId])

  if (error) return <div className="protected-image-error" role="img" aria-label={`Unable to load ${attachment.originalName}`}>Image unavailable</div>
  if (!src) return <div className="protected-image-loading" role="status">Loading image…</div>
  return <img className="protected-image" src={src} alt={attachment.originalName} />
}
