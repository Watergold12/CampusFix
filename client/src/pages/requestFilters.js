export function filterStudentRequests(requests, { search = '', status = 'all' } = {}) {
  const needle = search.trim().toLowerCase()
  return requests.filter((request) => {
    const matchesStatus = status === 'all' || request.status === status
    const matchesSearch = !needle || [
      request.title,
      request.description,
      request.location,
      request.category,
    ].some((value) => value?.toLowerCase().includes(needle))
    return matchesStatus && matchesSearch
  })
}

export function summarizeStudentRequests(requests) {
  return {
    total: requests.length,
    active: requests.filter((request) => ['submitted', 'in_progress'].includes(request.status)).length,
    resolved: requests.filter((request) => request.status === 'resolved').length,
  }
}
