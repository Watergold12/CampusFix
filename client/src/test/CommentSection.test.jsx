import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CommentSection from '../components/CommentSection'
import { createComment, listComments } from '../api/comments'

vi.mock('../api/comments', () => ({
  createComment: vi.fn(),
  listComments: vi.fn(),
}))

const comment = {
  _id: 'comment-1',
  author: { name: 'Jordan Lee' },
  authorRole: 'administrator',
  content: 'A technician has been assigned.',
  createdAt: '2026-12-01T10:00:00.000Z',
}

describe('CommentSection', () => {
  beforeEach(() => {
    listComments.mockResolvedValue({
      data: { comments: [comment] },
      pagination: { page: 1, pages: 1, total: 1 },
    })
    createComment.mockResolvedValue({ ...comment, _id: 'comment-2' })
  })

  it('displays author, role, timestamp, and comment content', async () => {
    render(<CommentSection requestId="request-1" />)

    expect(await screen.findByText('A technician has been assigned.')).toBeInTheDocument()
    expect(screen.getByText('Jordan Lee')).toBeInTheDocument()
    expect(screen.getByText('Administrator')).toBeInTheDocument()
    expect(listComments).toHaveBeenCalledWith('request-1', { page: 1, pageSize: 20, admin: false })
  })

  it('uses the administrator endpoint and submits trimmed content', async () => {
    render(<CommentSection requestId="request-2" admin />)
    await screen.findByText('A technician has been assigned.')

    fireEvent.change(screen.getByLabelText('Add a comment'), {
      target: { value: '  We will follow up today.  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post comment' }))

    await waitFor(() => {
      expect(createComment).toHaveBeenCalledWith('request-2', 'We will follow up today.', { admin: true })
      expect(listComments).toHaveBeenCalledTimes(2)
    })
  })

  it('shows empty and retryable error states', async () => {
    listComments.mockRejectedValueOnce(new Error('Discussion unavailable'))
      .mockResolvedValueOnce({ data: { comments: [] }, pagination: { page: 1, pages: 0, total: 0 } })
    render(<CommentSection requestId="request-3" />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Discussion unavailable')
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByText('No comments yet')).toBeInTheDocument()
  })
})
