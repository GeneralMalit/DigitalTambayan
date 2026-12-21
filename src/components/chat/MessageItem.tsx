import { Message } from '@/types/database'
import { chatService } from '@/lib/chatService'
import { useState } from 'react'
import { UI_STRINGS } from '@/config/uiStrings'

interface MessageItemProps {
    message: Message
    isOwn: boolean
    canDelete: boolean
    deletionThresholdMinutes: number
    onDelete?: (messageId: number | string) => void
    nicknames?: Record<string, string>
    avatarUrl?: string
}

export default function MessageItem({ message, isOwn, canDelete, deletionThresholdMinutes, onDelete, nicknames, avatarUrl }: MessageItemProps) {
    const [isHovered, setIsHovered] = useState(false)
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
    const [isDeleting, setIsDeleting] = useState(false)
    const [deleteError, setDeleteError] = useState<string | null>(null)

    const isBot = message.is_bot
    const isSystem = message.is_system

    // Check if message can be deleted based on time threshold
    const canDeleteThisMessage = canDelete && isOwn && !isSystem && !isBot
    const messageAgeMinutes = (Date.now() - new Date(message.created_at).getTime()) / (1000 * 60)
    const isWithinDeletionWindow = messageAgeMinutes <= deletionThresholdMinutes
    const canActuallyDelete = canDeleteThisMessage && isWithinDeletionWindow

    const idText = String(message.id)
    const ownTiltClass = idText.charCodeAt(idText.length - 1) % 2 === 0 ? 'tilt-left-sm' : 'tilt-right-sm'

    const handleDelete = async () => {
        if (!canActuallyDelete) return

        setIsDeleting(true)
        setDeleteError(null)
        try {
            await chatService.deleteMessage(message.id)
            onDelete?.(message.id)
            setShowDeleteConfirm(false)
        } catch (err: unknown) {
            console.error('Failed to delete message:', err)
            setDeleteError(err instanceof Error ? err.message : UI_STRINGS.chat.failedToDelete)
        } finally {
            setIsDeleting(false)
        }
    }

    if (isSystem) {
        return (
            <div className="flex justify-center w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center gap-3 w-full max-w-[80%] py-1">
                    <span className="flex-1 border-t-2 border-dashed border-pencil/25" aria-hidden="true" />
                    <span className="font-hand text-base italic text-graphite text-center px-1">
                        {message.content}
                    </span>
                    <span className="flex-1 border-t-2 border-dashed border-pencil/25" aria-hidden="true" />
                </div>
            </div>
        )
    }

    return (
        <div
            className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} animate-in fade-in slide-in-from-bottom-2 duration-300 relative group`}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => { setIsHovered(false); setShowDeleteConfirm(false); setDeleteError(null) }}
        >
            <div className={`flex items-start gap-2 w-full ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
                {/* Avatar */}
                {!isSystem && (
                    <div className="shrink-0 mt-1">
                        {isBot ? (
                            <div className="w-8 h-8 rounded-sketch-sm wash-sky border-2 border-pencil flex items-center justify-center text-sky shadow-hard-sm">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4" aria-hidden="true">
                                    <rect x="5" y="8" width="14" height="10" rx="2.5" />
                                    <path d="M12 4v4M9.5 13h.01M14.5 13h.01M9 18v2M15 18v2" />
                                </svg>
                            </div>
                        ) : avatarUrl ? (
                            <img
                                src={avatarUrl}
                                alt={message.sender_name}
                                className="w-8 h-8 rounded-full object-cover border-2 border-pencil shadow-hard-sm"
                            />
                        ) : (
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-hand text-base font-bold text-pencil border-2 border-pencil shadow-hard-sm ${isOwn ? 'wash-yellow' : 'wash-sky'}`}>
                                {message.sender_name.charAt(0).toUpperCase()}
                            </div>
                        )}
                    </div>
                )}

                <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} max-w-[85%] min-w-0`}>
                    <div className="flex items-baseline gap-2 mb-1 px-1">
                        <span className={`font-hand text-base font-semibold leading-none ${isBot ? 'text-sky' : 'text-pencil-soft'}`}>
                            {nicknames?.[message.user_id || ''] || message.sender_name}
                        </span>
                        {isBot && (
                            <span className="inline-flex items-center gap-1 font-hand text-sm font-semibold leading-none px-1.5 py-0.5 rounded-sketch-sm border-2 border-pencil bg-sky/20 text-pencil shadow-hard-sm tilt-left-sm">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-sky" aria-hidden="true">
                                    <rect x="5" y="8" width="14" height="10" rx="2.5" />
                                    <path d="M12 4v4M9.5 13h.01M14.5 13h.01M9 18v2M15 18v2" />
                                </svg>
                                bot
                            </span>
                        )}
                        <span className="font-hand text-sm leading-none text-graphite">
                            {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                    </div>

                    <div className={`
                        relative rounded-sketch border-2 border-pencil px-4 py-2.5 text-base leading-relaxed text-pencil
                        transition-all duration-300 break-words shadow-hard-sm
                        ${isBot
                            ? 'wash-sky'
                            : isOwn
                                ? `wash-yellow ${ownTiltClass}`
                                : 'bg-paper-warm'}
                    `}>
                        {message.content}

                        {/* Delete Button - appears on hover for own messages */}
                        {canActuallyDelete && isHovered && (
                            <div className={`absolute -top-3 ${isOwn ? '-left-3' : '-right-3'} z-10`}>
                                {showDeleteConfirm ? (
                                    <div className="sketch-card-flat flex items-center gap-1.5 p-1.5 shadow-hard-sm">
                                        <button
                                            onClick={handleDelete}
                                            disabled={isDeleting}
                                            className="sketch-btn sketch-btn-danger sketch-btn-sm"
                                        >
                                            {isDeleting ? '...' : UI_STRINGS.common.delete}
                                        </button>
                                        <button
                                            onClick={() => setShowDeleteConfirm(false)}
                                            className="sketch-btn sketch-btn-sm"
                                        >
                                            {UI_STRINGS.common.cancel}
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        onClick={() => setShowDeleteConfirm(true)}
                                        className="sketch-btn sketch-btn-ghost sketch-btn-icon p-0 w-6 h-6 text-graphite hover:text-terracotta hover:border-terracotta"
                                        title={UI_STRINGS.chat.deleteMessage}
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="M4 7h16" />
                                            <path d="M9.5 7V4.5h5V7" />
                                            <path d="M6.5 7l.8 12.5h9.4L17.5 7" />
                                            <path d="M10 11v5M14 11v5" />
                                        </svg>
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Delete Error Message */}
                        {deleteError && (
                            <div className="absolute -bottom-7 left-0 right-0 text-center z-20">
                                <span className="font-hand text-sm text-terracotta wash-terracotta border-2 border-dashed border-terracotta rounded-sketch-sm px-2 py-0.5">
                                    {deleteError}
                                </span>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
