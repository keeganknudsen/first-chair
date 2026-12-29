import type { Request, RequestHandler } from 'express'
import type { User } from '@first-chair/shared'
import { findSessionUser, SESSION_COOKIE } from './sessions.js'

// Tells TypeScript that Express requests can carry a user. It's optional
// because only routes behind requireAuth have one.
declare global {
    namespace Express {
        interface Request {
            user?: User
        }
    }
}

export function sessionToken(req: Request): string | undefined {
    const token: unknown = req.cookies?.[SESSION_COOKIE]
    return typeof token === 'string' ? token : undefined
}

// Authentication: who is asking? Sets req.user, or stops with a 401.
// Added per route rather than app-wide, so public pages skip the session query.
export const requireAuth: RequestHandler = async (req, res, next) => {
    const token = sessionToken(req)
    const user = token ? await findSessionUser(token) : undefined
    if (!user) {
        res.status(401).json({ error: 'Not logged in' })
        return
    }
    req.user = user
    next()
}
