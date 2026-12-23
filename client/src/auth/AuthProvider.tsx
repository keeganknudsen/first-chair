import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { User } from '@first-chair/shared'
import { getMe } from '../api'
import { AuthContext } from './AuthContext'

// Asks the server once, on page load, who is logged in. The cookie is
// httpOnly, so the client can't check it directly; /api/auth/me is the
// only way to know.
export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const controller = new AbortController()
        getMe(controller.signal)
            .then(setUser)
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

    const value = useMemo(() => ({ user, loading, setUser }), [user, loading])

    return <AuthContext value={value}>{children}</AuthContext>
}
