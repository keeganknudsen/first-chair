import { z } from 'zod'

// bcrypt only reads the first 72 bytes of a password and silently ignores
// the rest. Measure bytes, not characters: "é" is 1 character but 2 bytes.
export const PASSWORD_MAX_BYTES = 72
export const PASSWORD_MIN_LENGTH = 8

function byteLength(value: string): number {
    return new TextEncoder().encode(value).length
}

// Trim and lowercase first, then check the format, so " Me@Example.com "
// is accepted and stored as "me@example.com".
const emailSchema = z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('Enter a valid email').max(254))

// Never trim passwords: spaces are allowed and count.
function passwordSchema(minLength: number, minMessage: string) {
    return z
        .string()
        .min(minLength, minMessage)
        .refine((value) => byteLength(value) <= PASSWORD_MAX_BYTES, {
            message: `Password must be at most ${PASSWORD_MAX_BYTES} bytes`,
        })
}

export const signupSchema = z.object({
    email: emailSchema,
    displayName: z
        .string()
        .trim()
        .min(1, 'Display name is required')
        .max(50, 'Display name must be at most 50 characters'),
    password: passwordSchema(
        PASSWORD_MIN_LENGTH,
        `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
    ),
})

// Login skips the 8-character minimum: it only compares against a stored
// hash, and if the rules ever change, older accounts must still log in.
export const loginSchema = z.object({
    email: emailSchema,
    password: passwordSchema(1, 'Password is required'),
})

export type SignupInput = z.infer<typeof signupSchema>
export type LoginInput = z.infer<typeof loginSchema>

// What the API sends back about a user. Never includes the password hash.
export const userSchema = z.object({
    id: z.number(),
    email: z.string(),
    displayName: z.string(),
    role: z.enum(['author', 'admin']),
})

export const userResponseSchema = z.object({
    user: userSchema,
})

export type User = z.infer<typeof userSchema>
