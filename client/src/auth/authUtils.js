export function homeForRole(role) {
  return role === 'administrator' ? '/admin' : '/student'
}

export function errorMessage(error) {
  return error?.response?.data?.error?.message
    || error?.response?.data?.message
    || error?.message
    || 'Something went wrong. Please try again.'
}
