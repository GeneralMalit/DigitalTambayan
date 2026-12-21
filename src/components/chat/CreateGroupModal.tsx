'use client'

import { Profile } from '@/types/database'
import { adminService } from '@/lib/adminService'
import { chatService } from '@/lib/chatService'
import { useEffect, useState } from 'react'

interface CreateGroupModalProps {
    currentUserId: string
    onClose: () => void
    onGroupCreated: (roomId: string) => void
}

export default function CreateGroupModal({
    currentUserId,
    onClose,
    onGroupCreated
}: CreateGroupModalProps) {
    const [groupName, setGroupName] = useState('')
    const [users, setUsers] = useState<Profile[]>([])
    const [selectedUsers, setSelectedUsers] = useState<string[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [searchQuery, setSearchQuery] = useState('')

    useEffect(() => {
        loadUsers()
    }, [])

    const loadUsers = async () => {
        try {
            const allUsers = await adminService.getAllUsersForSearch()
            // Filter out current user
            setUsers(allUsers.filter(u => u.id !== currentUserId))
        } catch (err) {
            console.error('Failed to load users:', err)
        }
    }

    const toggleUserSelection = (userId: string) => {
        setSelectedUsers(prev =>
            prev.includes(userId)
                ? prev.filter(id => id !== userId)
                : [...prev, userId]
        )
    }

    const handleCreate = async () => {
        if (selectedUsers.length === 0) {
            setError('Please select at least one member')
            return
        }

        setLoading(true)
        setError(null)

        try {
            const room = await chatService.createGroupChat(
                groupName.trim() || null,
                selectedUsers,
                currentUserId
            )

            onGroupCreated(room.id)
        } catch (err: any) {
            console.error('Failed to create group:', err)
            setError(err.message || 'Failed to create group')
        } finally {
            setLoading(false)
        }
    }

    // Filter users based on search query
    const filteredUsers = users.filter(user =>
        user.username.toLowerCase().includes(searchQuery.toLowerCase())
    )

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sketch-modal-backdrop transition-all duration-300">
            <div className="w-full max-w-md sketch-modal overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-8 pt-7 pb-2">
                    <h3 className="font-hand text-3xl font-bold leading-none text-pencil">
                        <span className="sketch-highlight">Create group chat</span>
                    </h3>
                    <button
                        onClick={onClose}
                        className="sketch-btn sketch-btn-icon"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M6 6l12 12M18 6L6 18" />
                        </svg>
                    </button>
                </div>

                {/* Content */}
                <div className="p-4 space-y-4">
                    {error && (
                        <div className="p-3 rounded-sketch-sm wash-terracotta border-2 border-dashed border-terracotta text-sm text-terracotta">
                            {error}
                        </div>
                    )}

                    {/* Group Name Input */}
                    <div className="px-8 space-y-2">
                        <label className="sketch-label">
                            Group name (optional)
                        </label>
                        <input
                            type="text"
                            value={groupName}
                            onChange={(e) => setGroupName(e.target.value)}
                            placeholder="Enter group name..."
                            className="sketch-input"
                        />
                    </div>

                    {/* Member Selection */}
                    <div className="px-8 pb-8 space-y-6">
                        <div className="space-y-2">
                            <label className="sketch-label">
                                Select members
                            </label>

                            {/* Search */}
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder="Search users..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="sketch-input py-2.5 pl-10 pr-4"
                                />
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    className="h-4 w-4 text-graphite absolute left-3 top-1/2 -translate-y-1/2"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </div>
                        </div>

                        {/* User List */}
                        <div className="max-h-48 overflow-y-auto sketch-card-dashed custom-scrollbar">
                            {filteredUsers.length === 0 ? (
                                <div className="p-4 text-center font-hand text-lg text-graphite">
                                    No users found
                                </div>
                            ) : (
                                filteredUsers.map((user) => (
                                    <button
                                        key={user.id}
                                        onClick={() => toggleUserSelection(user.id)}
                                        className={`w-full flex items-center gap-3 p-3 text-left border-b-[1.5px] border-dashed border-pencil/20 last:border-b-0 transition-colors hover:bg-paper ${selectedUsers.includes(user.id) ? 'wash-yellow' : ''
                                            }`}
                                    >
                                        {/* Checkbox */}
                                        <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-sketch-sm border-2 border-pencil ${selectedUsers.includes(user.id)
                                            ? 'bg-highlight'
                                            : 'bg-paper-warm'
                                            }`}>
                                            {selectedUsers.includes(user.id) && (
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 text-pencil" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                                                </svg>
                                            )}
                                        </div>

                                        {/* Avatar */}
                                        <div className="sketch-avatar h-8 w-8 text-lg">
                                            {user.username.charAt(0).toUpperCase()}
                                        </div>

                                        {/* Username */}
                                        <span className="text-base text-pencil">{user.username}</span>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Selected Count */}
                    {selectedUsers.length > 0 && (
                        <p className="px-8 font-hand text-lg text-graphite">
                            {selectedUsers.length} member{selectedUsers.length !== 1 ? 's' : ''} selected
                        </p>
                    )}
                </div>

                {/* Footer */}
                <div className="flex gap-3 p-8 pt-4">
                    <button
                        onClick={onClose}
                        className="sketch-btn sketch-btn-ghost flex-1 py-2.5"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleCreate}
                        disabled={loading || selectedUsers.length === 0}
                        className="sketch-btn sketch-btn-primary flex-1 py-2.5"
                    >
                        {loading ? 'Creating...' : 'Create group'}
                    </button>
                </div>
            </div>
        </div>
    )
}
