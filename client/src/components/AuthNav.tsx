import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { logOut } from '../api'
import { useAuth } from '../auth/AuthContext'

export function AuthNav() {
    const { user, loading, setUser } = useAuth()
    const navigate = useNavigate()
    const [loggingOut, setLoggingOut] = useState(false)

    // Render nothing until /me answers, so the header doesn't flash
    // "Log in" for someone who is already logged in.
    if (loading) {
        return null
    }

    async function handleLogout() {
        setLoggingOut(true)
        try {
            await logOut()
            setUser(null)
            navigate('/')
        } catch (err) {
            console.error('Logout failed:', err)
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
