import { createContext, useContext } from 'react'
import type { User } from '@first-chair/shared'

export type AuthState = {
    // null means logged out. Only meaningful once loading is false.
    user: User | null
    // True until the first /api/auth/me answer arrives.
    loading: boolean
    setUser: (user: User | null) => void
}

export const AuthContext = createContext<AuthState | null>(null)

// Any component can call useAuth() to read the current user, as long as
// it is inside <AuthProvider>.
export function useAuth(): AuthState {
    const auth = useContext(AuthContext)
    if (!auth) {
        throw new Error('useAuth must be used inside <AuthProvider>')
    }
    return auth
}
