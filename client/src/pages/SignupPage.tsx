import { useState, type ChangeEvent, type SubmitEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { z } from 'zod'
import { signupSchema } from '@first-chair/shared'
import { ApiError, signUp, type AuthFieldErrors } from '../api'
import { useAuth } from '../auth/AuthContext'

export function SignupPage() {
    const { user, setUser } = useAuth()
    const navigate = useNavigate()
    const [values, setValues] = useState({ email: '', displayName: '', password: '' })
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

        // Same schema the server uses, so the rules can't drift apart.
        const parsed = signupSchema.safeParse(values)
        if (!parsed.success) {
            setErrors(z.flattenError(parsed.error).fieldErrors)
            return
        }

        setErrors({})
        setSubmitting(true)
        try {
            setUser(await signUp(parsed.data))
            navigate('/')
        } catch (err) {
            if (err instanceof ApiError && err.status === 409) {
                setErrors({ email: [err.message] })
            } else if (err instanceof ApiError) {
                setErrors(err.fields)
                setFormError(err.message)
            } else {
                console.error('Signup failed:', err)
                setFormError('Something went wrong. Please try again.')
            }
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div>
            <h2>Sign up</h2>
            <form onSubmit={handleSubmit} className="auth-form" noValidate>
                <label>
                    Email
                    <input name="email" type="email" autoComplete="email" value={values.email} onChange={handleChange} />
                </label>
                {errors.email && <p className="field-error">{errors.email[0]}</p>}

                <label>
                    Display name
                    <input name="displayName" autoComplete="nickname" value={values.displayName} onChange={handleChange} />
                </label>
                {errors.displayName && <p className="field-error">{errors.displayName[0]}</p>}

                <label>
                    Password
                    <input name="password" type="password" autoComplete="new-password" value={values.password} onChange={handleChange} />
                </label>
                {errors.password && <p className="field-error">{errors.password[0]}</p>}

                {formError && <p className="field-error">{formError}</p>}

                <button type="submit" disabled={submitting}>
                    {submitting ? 'Creating account...' : 'Sign up'}
                </button>
            </form>
            <p className="muted">
                Already have an account? <Link to="/login">Log in</Link>
            </p>
        </div>
    )
}
