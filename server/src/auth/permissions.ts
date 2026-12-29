import type { User } from '@first-chair/shared'

// Authorization: is this user allowed to edit or delete this post?
// Unowned posts (authorId null) never match a user id, so only admins can.
export function canModifyPost(
    user: Pick<User, 'id' | 'role'>,
    post: { authorId: number | null },
): boolean {
    return user.role === 'admin' || post.authorId === user.id
}
