import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { logOut } from '../api'
import { useAuth } from '../auth/AuthContext'

export function AuthNav() {
    const { user, loading, setUser } = useAuth()
    const navigate = useNavigate()
    const [loggingOut, setLoggingOut] = useState(false)
    const [logoutError, setLogoutError] = useState<string | null>(null)

    // Render nothing until /me answers, so the header doesn't flash
    // "Log in" for someone who is already logged in.
    if (loading) {
        return null
    }

    async function handleLogout() {
        setLoggingOut(true)
        setLogoutError(null)
        try {
            await logOut()
            setUser(null)
            navigate('/')
        } catch (err) {
            // Say so out loud: on a shared computer, a silent failure would
            // leave someone believing they had logged out.
            console.error('Logout failed:', err)
            setLogoutError("Couldn't log out. Please try again.")
        } finally {
            setLoggingOut(false)
        }
    }

    if (user) {
        return (
            <nav className="auth-nav">
                {/* React escapes text, so a display name can't inject HTML. */}
                <span>{user.displayName}</span>
                <button type="button" onClick={handleLogout} disabled={loggingOut}>
                    {loggingOut ? 'Logging out...' : 'Log out'}
                </button>
                {logoutError && <p className="field-error" role="alert">{logoutError}</p>}
            </nav>
        )
    }

    return (
        <nav className="auth-nav">
            <Link to="/login">Log in</Link>
            <Link to="/signup">Sign up</Link>
        </nav>
    )
}
