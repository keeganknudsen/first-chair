import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { User } from '@first-chair/shared'
import { getMe } from '../api'
import { AuthContext } from './AuthContext'

// Asks the server once, on page load, who is logged in. The cookie is
// httpOnly, so the client can't check it directly; /api/auth/me is the
// only way to know.
export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUserState] = useState<User | null>(null)
    const [loading, setLoading] = useState(true)
    // Set once a page (login, signup, logout) reports the user directly.
    // From then on that answer is newer than whatever /me returns.
    const knownFromPage = useRef(false)

    const setUser = useCallback((next: User | null) => {
        knownFromPage.current = true
        setUserState(next)
        setLoading(false)
    }, [])

    useEffect(() => {
        const controller = new AbortController()
        getMe(controller.signal)
            .then((me) => {
                // A slow /me must not overwrite a login that finished first.
                if (!knownFromPage.current) {
                    setUserState(me)
                }
            })
            .catch((err) => {
                if (!controller.signal.aborted) {
                    console.error('Failed to load the current user:', err)
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false)
                }
            })
        return () => controller.abort()
    }, [])

    const value = useMemo(() => ({ user, loading, setUser }), [user, loading, setUser])

    return <AuthContext value={value}>{children}</AuthContext>
}
