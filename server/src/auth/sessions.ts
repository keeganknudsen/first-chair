import crypto from 'node:crypto'
import type { CookieOptions } from 'express'
import { and, eq, gt } from 'drizzle-orm'
import { db } from '../db.js'
import { sessions, users } from '../schema.js'

export const SESSION_COOKIE = 'sid'
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days

// httpOnly: page JavaScript can't read the cookie, so an XSS bug can't steal it.
// secure: only sent over HTTPS (browsers also allow http://localhost).
// sameSite 'lax': not sent on cross-site POSTs, which blocks most CSRF.
export const sessionCookieOptions: CookieOptions = {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
}

// The cookie holds the raw token; the database holds only its hash.
function hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex')
}

export async function createSession(userId: number) {
    const token = crypto.randomBytes(32).toString('base64url')
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
    await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt })
    // maxAge matches expiresAt, so the browser drops the cookie when the row expires.
    return { token, cookieOptions: { ...sessionCookieOptions, maxAge: SESSION_TTL_MS } }
}

// Returns the logged-in user, or undefined if the token is unknown or expired.
export async function findSessionUser(token: string) {
    const [row] = await db
        .select({
            id: users.id,
            email: users.email,
            displayName: users.displayName,
            role: users.role,
        })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())))
        .limit(1)
    return row
}

export async function deleteSession(token: string) {
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)))
}
