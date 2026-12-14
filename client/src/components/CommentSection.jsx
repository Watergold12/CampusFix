import { useCallback, useEffect, useState } from 'react'
import { MessageCircle, Send } from 'lucide-react'
import { createComment, listComments } from '../api/comments'
import { errorMessage } from '../auth/authUtils'
import EmptyState from './EmptyState'
import ErrorMessage from './ErrorMessage'
import LoadingState from './LoadingState'

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

export default function CommentSection({ requestId, admin = false }) {
  const [comments, setComments] = useState([])
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const loadComments = useCallback(async (nextPage = 1) => {
    setLoading(true)
    setLoadError('')
    try {
      const result = await listComments(requestId, { page: nextPage, pageSize: 20, admin })
      setComments(result.data.comments)
      setPage(result.pagination.page)
      setPages(result.pagination.pages)
    } catch (error) {
      setLoadError(errorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [admin, requestId])

  useEffect(() => {
    queueMicrotask(() => loadComments(1))
  }, [loadComments])

  async function submit(event) {
    event.preventDefault()
    const trimmed = content.trim()
    if (!trimmed) {
      setSubmitError('Comment cannot be empty.')
      return
    }

    setSaving(true)
    setSubmitError('')
    try {
      await createComment(requestId, trimmed, { admin })
      setContent('')
      await loadComments(1)
    } catch (error) {
      setSubmitError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="request-form-card comment-section" aria-labelledby="comments-heading">
      <div className="form-section-title">
        <span>03</span>
        <div>
          <h2 id="comments-heading"><MessageCircle size={16} /> Discussion</h2>
          <p>Keep updates and questions about this request in one place.</p>
        </div>
      </div>

      <form className="comment-form" onSubmit={submit}>
        <label className="request-field" htmlFor="comment-content">
          <span>Add a comment</span>
          <textarea
            id="comment-content"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Write an update or ask a question…"
            required
          />
        </label>
        {submitError && <p className="comment-error" role="alert">{submitError}</p>}
        <div className="comment-form-footer">
          <small>{content.length}/2000 characters</small>
          <button className="button button-primary" type="submit" disabled={saving || !content.trim()}>
            <Send size={14} />{saving ? 'Posting…' : 'Post comment'}
          </button>
        </div>
      </form>

      <div className="comment-list" aria-live="polite">
        {loading ? <LoadingState label="Loading discussion…" /> : loadError ? (
          <ErrorMessage message={loadError} onRetry={() => loadComments(page)} />
        ) : comments.length === 0 ? (
          <EmptyState title="No comments yet" message="Start the discussion with a question or update." />
        ) : comments.map((comment) => (
          <article className="comment-item" key={comment._id || comment.id}>
            <div className="comment-avatar" aria-hidden="true">
              {(comment.author?.name || 'U').slice(0, 1).toUpperCase()}
            </div>
            <div className="comment-body">
              <div className="comment-meta">
                <strong>{comment.author?.name || 'CampusFix user'}</strong>
                <span className="comment-role">{comment.authorRole === 'administrator' ? 'Administrator' : 'Student'}</span>
                <time dateTime={comment.createdAt}>{dateFormat.format(new Date(comment.createdAt))}</time>
              </div>
              <p>{comment.content}</p>
            </div>
          </article>
        ))}
      </div>
      {!loading && !loadError && pages > 1 && (
        <nav className="comment-pagination" aria-label="Comment pages">
          <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => loadComments(page - 1)}>
            Previous
          </button>
          <span>Page {page} of {pages}</span>
          <button className="button button-secondary" type="button" disabled={page >= pages} onClick={() => loadComments(page + 1)}>
            Next
          </button>
        </nav>
      )}
    </section>
  )
}
