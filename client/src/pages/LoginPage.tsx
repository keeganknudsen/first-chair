import { useState, type ChangeEvent, type SubmitEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { z } from 'zod'
import { loginSchema } from '@first-chair/shared'
import { ApiError, logIn, type AuthFieldErrors } from '../api'
import { useAuth } from '../auth/AuthContext'

export function LoginPage() {
    const { user, setUser } = useAuth()
    const navigate = useNavigate()
    const [values, setValues] = useState({ email: '', password: '' })
    const [errors, setErrors] = useState<AuthFieldErrors>({})
    const [formError, setFormError] = useState<string | null>(null)
    const [submitting, setSubmitting] = useState(false)

    if (user) {
        return <Navigate to="/" replace />
    }

    function handleChange(e: ChangeEvent<HTMLInputElement>) {
        const { name, value } = e.target
        setValues((prev) => ({ ...prev, [name]: value }))
    }

    async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        setFormError(null)

        const parsed = loginSchema.safeParse(values)
        if (!parsed.success) {
            setErrors(z.flattenError(parsed.error).fieldErrors)
            return
        }

        setErrors({})
        setSubmitting(true)
        try {
            setUser(await logIn(parsed.data))
            navigate('/')
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                // The server sends one message for both "no account" and
                // "wrong password"; show it as-is so this page doesn't leak
                // the difference either.
                setFormError(err.message)
            } else if (err instanceof ApiError) {
                setErrors(err.fields)
                setFormError(err.message)
            } else {
                console.error('Login failed:', err)
                setFormError('Something went wrong. Please try again.')
            }
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div>
            <h2>Log in</h2>
            <form onSubmit={handleSubmit} className="auth-form" noValidate>
                <label>
                    Email
                    <input name="email" type="email" autoComplete="email" value={values.email} onChange={handleChange} />
                </label>
                {errors.email && <p className="field-error">{errors.email[0]}</p>}

                <label>
                    Password
                    <input name="password" type="password" autoComplete="current-password" value={values.password} onChange={handleChange} />
                </label>
                {errors.password && <p className="field-error">{errors.password[0]}</p>}

                {formError && <p className="field-error">{formError}</p>}

                <button type="submit" disabled={submitting}>
                    {submitting ? 'Logging in...' : 'Log in'}
                </button>
            </form>
            <p className="muted">
                New here? <Link to="/signup">Sign up</Link>
            </p>
        </div>
    )
}
