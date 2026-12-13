import { useCallback, useEffect, useMemo, useState } from 'react'
import * as authApi from '../api/auth.js'
import { clearToken, getToken, saveToken } from '../api/client.js'
import { AuthContext } from './authContext.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(getToken()))

  const signIn = useCallback(async (credentials) => {
    const result = await authApi.login(credentials)
    saveToken(result.token)
    setUser(result.user)
    return result.user
  }, [])

  const signUp = useCallback(async (details) => {
    const result = await authApi.register(details)
    saveToken(result.token)
    setUser(result.user)
    return result.user
  }, [])

  const signOut = useCallback(() => {
    clearToken()
    setUser(null)
  }, [])

  useEffect(() => {
    let active = true
    if (!getToken()) {
      return () => { active = false }
    }

    authApi.getCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser)
      })
      .catch(() => {
        if (active) {
          clearToken()
          setUser(null)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [])

  const value = useMemo(
    () => ({ user, loading, signIn, signUp, signOut }),
    [user, loading, signIn, signUp, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
