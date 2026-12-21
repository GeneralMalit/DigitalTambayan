'use client'

import { useState, useEffect } from 'react'
import { adminService } from '@/lib/adminService'
import { Profile } from '@/types/database'
import { getErrorMessage } from '@/lib/errors'

interface UserManagerProps {
    currentUserId?: string
    onRefresh?: () => void
}

export default function UserManager({ currentUserId, onRefresh }: UserManagerProps) {
    const [users, setUsers] = useState<Profile[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [deleting, setDeleting] = useState<string | null>(null)

    const loadUsers = async () => {
        setLoading(true)
        setError(null)
        try {
            const data = await adminService.getAllUsers()
            setUsers(data)
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'Failed to load users'))
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        let active = true
        adminService.getAllUsers()
            .then((data) => {
                if (active) setUsers(data)
            })
            .catch((err: unknown) => {
                if (active) setError(getErrorMessage(err, 'Failed to load users'))
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [])

    const handleDeleteUser = async (user: Profile) => {
        if (!confirm(`Are you sure you want to delete user "${user.username}"? This will remove both their profile AND auth account. This action cannot be undone.`)) {
            return
        }

        // Double confirmation for extra safety
        if (!confirm(`Really delete "${user.username}"? This is permanent!`)) {
            return
        }

        setDeleting(user.id)
        setError(null)
        try {
            await adminService.deleteUser(user.id)
            await loadUsers()
            onRefresh?.()
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'Failed to delete user'))
        } finally {
            setDeleting(null)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center gap-3 py-8 font-hand text-xl text-graphite">
                <span
                    aria-hidden="true"
                    className="h-5 w-5 animate-spin rounded-full border-2 border-dashed border-terracotta"
                />
                Loading users...
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Error Display */}
            {error && (
                <div className="rounded-sketch-sm border-2 border-dashed border-terracotta wash-terracotta p-3 font-hand text-lg text-terracotta">
                    {error}
                </div>
            )}

            {/* User List */}
            <div className="space-y-3">
                <h4 className="font-hand text-xl font-bold text-pencil-soft">
                    All Users ({users.length})
                </h4>
                <div className="sketch-card-flat max-h-[400px] overflow-y-auto custom-scrollbar">
                    {users.length === 0 ? (
                        <div className="py-4 text-center font-hand text-lg text-graphite">No users found</div>
                    ) : (
                        users.map((user) => (
                            <div
                                key={user.id}
                                className="flex items-center justify-between gap-3 border-b-2 border-dashed border-pencil/15 p-3 last:border-b-0"
                            >
                                <div className="flex min-w-0 flex-col">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-medium text-pencil">{user.username}</span>
                                        {user.is_admin && (
                                            <span className="sketch-tag text-sm">Admin</span>
                                        )}
                                        {user.id === currentUserId && (
                                            <span className="sketch-tag bg-sage/20 text-sm">You</span>
                                        )}
                                    </div>
                                    <span className="truncate text-sm text-graphite">{user.id}</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleDeleteUser(user)}
                                    disabled={deleting === user.id || user.id === currentUserId}
                                    className="sketch-btn sketch-btn-danger sketch-btn-sm shrink-0"
                                    title={user.id === currentUserId ? "Cannot delete yourself" : "Delete user"}
                                >
                                    {deleting === user.id ? 'Deleting...' : 'Delete'}
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    )
}
