import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { sql } from 'drizzle-orm'
import { loginSchema, signupSchema, type User } from '@first-chair/shared'
import { db, pgErrorCode } from '../db.js'
import { users } from '../schema.js'
import { hashPassword, verifyPassword } from '../auth/passwords.js'
import {
    createSession,
    deleteSession,
    findSessionUser,
    SESSION_COOKIE,
    sessionCookieOptions,
} from '../auth/sessions.js'

export const authRouter = Router()

// Auth responses are per-user. no-store tells browsers and any CDN in front
// of the API (like the Vercel rewrite) never to cache or reuse them.
authRouter.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
})

// Compared against when the email doesn't exist, so a missing account takes
// as long as a wrong password. Otherwise response time reveals which emails
// are registered. Started when the server boots, so even the first login
// doesn't pay for hashing it.
const dummyHash = hashPassword('not-a-real-password')

function sendValidationError(res: Response, error: z.ZodError) {
    res.status(400).json({
        error: 'Invalid request',
        fields: z.flattenError(error).fieldErrors,
    })
}

function sessionToken(req: Request): string | undefined {
    const token: unknown = req.cookies?.[SESSION_COOKIE]
    return typeof token === 'string' ? token : undefined
}

// Drops any session this browser already had, then issues a fresh token.
// Reusing a token the browser arrived with would allow session fixation.
async function startSession(req: Request, res: Response, userId: number) {
    const oldToken = sessionToken(req)
    if (oldToken) await deleteSession(oldToken)
    const { token, cookieOptions } = await createSession(userId)
    res.cookie(SESSION_COOKIE, token, cookieOptions)
}

function toUser(row: User): User {
    return { id: row.id, email: row.email, displayName: row.displayName, role: row.role }
}

authRouter.post('/signup', async (req, res) => {
    const parsed = signupSchema.safeParse(req.body)
    if (!parsed.success) {
        sendValidationError(res, parsed.error)
        return
    }
    const { email, displayName, password } = parsed.data

    const passwordHash = await hashPassword(password)
    let user: User
    try {
        const [row] = await db.insert(users).values({ email, displayName, passwordHash }).returning()
        user = toUser(row)
    } catch (err) {
        if (pgErrorCode(err) === '23505') {
            // Known, accepted leak (FIR-12): this 409 reveals that the email is
            // registered, unlike login. Hiding it needs an email-verification
            // flow, since a duplicate signup can't be logged in as the existing
            // user. Revisit together with rate limiting.
            res.status(409).json({ error: 'An account with that email already exists' })
            return
        }
        throw err
    }

    await startSession(req, res, user.id)
    res.status(201).json({ user })
})

authRouter.post('/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) {
        sendValidationError(res, parsed.error)
        return
    }
    const { email, password } = parsed.data

    // lower() matches the users_email_lower_key index from migration 002.
    const [row] = await db
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = ${email}`)
        .limit(1)

    // Always run bcrypt once, whether or not the account exists.
    const passwordMatches = await verifyPassword(password, row?.passwordHash ?? (await dummyHash))
    if (!row || !passwordMatches) {
        // Same message for both cases, so it doesn't reveal which emails exist.
        res.status(401).json({ error: 'Invalid email or password' })
        return
    }

    await startSession(req, res, row.id)
    res.json({ user: toUser(row) })
})

authRouter.post('/logout', async (req, res) => {
    const token = sessionToken(req)
    if (token) await deleteSession(token)
    // clearCookie needs the same path and flags the cookie was set with.
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions)
    res.status(204).end()
})

authRouter.get('/me', async (req, res) => {
    const token = sessionToken(req)
    const user = token ? await findSessionUser(token) : undefined
    if (!user) {
        res.status(401).json({ error: 'Not logged in' })
        return
    }
    res.json({ user })
})
