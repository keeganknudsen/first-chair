import {
    postListResponseSchema,
    postResponseSchema,
    userResponseSchema,
    type CreatePostInput,
    type LoginInput,
    type Post,
    type PostSummary,
    type SignupInput,
    type UpdatePostInput,
    type User,
} from '@first-chair/shared'


// Same-origin paths: the Vite proxy (dev) and the Vercel rewrite (prod) forward
// /api to Express. Same origin means the browser sends the session cookie.

export type { Post, PostSummary, User }

export async function getPosts(signal?: AbortSignal): Promise<PostSummary[]> {
    const res = await fetch('/api/posts', { signal })
    if (!res.ok) {
        throw new Error(`Request failed: ${res.status}`)
    }
    const data = postListResponseSchema.parse(await res.json())
    return data.posts
}

export async function getPost(slug: string, signal?: AbortSignal): Promise<Post | null> {
    const res = await fetch(`/api/posts/${encodeURIComponent(slug)}`, { signal })
    if (res.status === 404) {
        return null
    }
    if (!res.ok) {
        throw new Error(`Request failed: ${res.status}`)
    }
    const data = postResponseSchema.parse(await res.json())
    return data.post
}

export function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day : 'numeric',
        timeZone: 'UTC',
    })
}

export type FieldErrors = Partial<Record<keyof CreatePostInput, string[]>>
export type AuthFieldErrors = Partial<Record<keyof SignupInput, string[]>>

export class ApiError extends Error {
    status: number
    fields: Record<string, string[] | undefined>

    constructor(status: number, message: string, fields: Record<string, string[] | undefined> = {}) {
        super(message)
        this.status = status
        this.fields = fields
    }
}

async function sendPost(url: string, method: 'POST' | 'PATCH', body: unknown): Promise<Post> {
    const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    })

    const data: unknown = await res.json().catch(() => null)

    if (!res.ok) {
        const err = data as { error?: string; fields?: FieldErrors } | null
        throw new ApiError(res.status, err?.error ?? `Request failed: ${res.status}`, err?.fields ?? {})
    }

    return postResponseSchema.parse(data).post
}

export function createPost(input: CreatePostInput): Promise<Post> {
    return sendPost('/api/posts', 'POST', input)
}

export function updatePost(slug: string, input: UpdatePostInput): Promise<Post> {
    return sendPost(`/api/posts/${encodeURIComponent(slug)}`, 'PATCH', input)
}

// Auth. These are same-origin requests, so the browser sends the httpOnly
// session cookie automatically; JavaScript never reads or stores it.

async function sendAuth(url: string, body: unknown): Promise<User> {
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    })

    const data: unknown = await res.json().catch(() => null)

    if (!res.ok) {
        const err = data as { error?: string; fields?: AuthFieldErrors } | null
        throw new ApiError(res.status, err?.error ?? `Request failed: ${res.status}`, err?.fields ?? {})
    }

    return userResponseSchema.parse(data).user
}

export function signUp(input: SignupInput): Promise<User> {
    return sendAuth('/api/auth/signup', input)
}

export function logIn(input: LoginInput): Promise<User> {
    return sendAuth('/api/auth/login', input)
}

export async function logOut(): Promise<void> {
    const res = await fetch('/api/auth/logout', { method: 'POST' })
    if (!res.ok) {
        throw new ApiError(res.status, `Request failed: ${res.status}`)
    }
}

// Who is logged in? Returns null when nobody is (a 401 is the normal
// "logged out" answer here, not an error).
export async function getMe(signal?: AbortSignal): Promise<User | null> {
    const res = await fetch('/api/auth/me', { signal })
    if (res.status === 401) {
        return null
    }
    if (!res.ok) {
        throw new Error(`Request failed: ${res.status}`)
    }
    return userResponseSchema.parse(await res.json()).user
}
