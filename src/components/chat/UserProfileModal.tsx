'use client'

import { Profile } from '@/types/database'
import { chatService } from '@/lib/chatService'
import { useState } from 'react'

interface UserProfileModalProps {
    user: Profile
    currentUserId: string
    onClose: () => void
    onChatCreated: (roomId: string) => void
}

export default function UserProfileModal({
    user,
    currentUserId,
    onClose,
    onChatCreated
}: UserProfileModalProps) {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const handleStartChat = async () => {
        setLoading(true)
        setError(null)

        try {
            const room = await chatService.getOrCreatePersonalChat(currentUserId, user.id)
            onChatCreated(room.id)
            onClose()
        } catch (err: any) {
            console.error('Failed to start chat:', err)
            setError(err.message || 'Failed to start chat')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sketch-modal-backdrop transition-all duration-300">
            <div className="w-full max-w-sm sketch-modal overflow-hidden">
                {/* Close Button */}
                <div className="flex justify-end p-4">
                    <button
                        onClick={onClose}
                        className="sketch-btn sketch-btn-icon"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M6 6l12 12M18 6L6 18" />
                        </svg>
                    </button>
                </div>

                {/* Profile Content */}
                <div className="flex flex-col items-center px-6 pb-6">
                    {/* Avatar */}
                    <div className="sketch-avatar w-20 h-20 text-4xl mb-4">
                        {user.username.charAt(0).toUpperCase()}
                    </div>

                    {/* Username */}
                    <h3 className="font-hand text-3xl font-bold leading-none text-pencil mb-2">{user.username}</h3>

                    {/* Status Badge */}
                    {user.is_admin && (
                        <span className="wash-sky inline-block px-2.5 py-0.5 mb-4 border-[1.5px] border-pencil rounded-sketch-sm font-hand text-base font-bold text-pencil">
                            Admin
                        </span>
                    )}

                    {error && (
                        <div className="w-full p-3 mb-4 rounded-sketch-sm wash-terracotta border-2 border-dashed border-terracotta text-sm text-terracotta">
                            {error}
                        </div>
                    )}

                    {/* Action Button */}
                    <button
                        onClick={handleStartChat}
                        disabled={loading}
                        className="sketch-btn sketch-btn-primary w-full py-2.5"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M4 6.5c0-1.1.9-2 2-2h12c1.1 0 2 .9 2 2v8c0 1.1-.9 2-2 2h-7l-4.5 3.5V16.5H6c-1.1 0-2-.9-2-2v-8z" />
                        </svg>
                        {loading ? 'Starting...' : 'Send message'}
                    </button>
                </div>
            </div>
        </div>
    )
}
