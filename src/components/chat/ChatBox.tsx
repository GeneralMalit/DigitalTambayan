import { Message } from '@/types/database'
import MessageItem from './MessageItem'
import { useEffect, useRef, useLayoutEffect } from 'react'
import { chatService } from '@/lib/chatService'
import { UI_STRINGS } from '@/config/uiStrings'

interface ChatBoxProps {
    messages: Message[]
    currentUserId: string | undefined
    roomId: string | undefined
    enableMessageDeletion: boolean
    deletionThresholdMinutes: number
    onMessageDeleted?: (messageId: number | string) => void
    nicknames?: Record<string, string>
    avatars?: Record<string, string>
}

export default function ChatBox({ messages, currentUserId, roomId, enableMessageDeletion, deletionThresholdMinutes, onMessageDeleted, nicknames, avatars }: ChatBoxProps) {
    const scrollRef = useRef<HTMLDivElement>(null)

    // Auto-scroll to bottom - use useLayoutEffect for synchronous execution
    useLayoutEffect(() => {
        // Use requestAnimationFrame to ensure DOM has been painted
        const scrollToBottom = () => {
            if (scrollRef.current) {
                scrollRef.current.scrollTop = scrollRef.current.scrollHeight
            }
        }

        // First attempt - synchronous after layout
        scrollToBottom()

        // Second attempt - after next paint (handles most cases)
        requestAnimationFrame(scrollToBottom)

        // Third attempt - after CSS animations complete (handles system messages with slide-in)
        setTimeout(scrollToBottom, 350)
    }, [messages])

    const handleSendTestSystemMessage = async () => {
        if (!roomId) {
            console.error('Room ID is undefined')
            return
        }

        const testMessage = await chatService.sendTestSystemMessage(roomId)
        if (!testMessage) {
            console.error('Failed to send test system message')
        }
    }

    return (
        <div
            ref={scrollRef}
            className="h-full w-full overflow-y-auto space-y-4 p-4 pr-3 custom-scrollbar"
        >
            {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-4">
                    <div className="relative">
                        <span className="sketch-note hidden md:block absolute -right-24 top-1" aria-hidden="true">
                            {"<- say hi!"}
                        </span>
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="w-14 h-14 text-graphite" aria-hidden="true">
                            <path d="M4 5.5C4 4.4 4.9 3.5 6 3.5h12c1.1 0 2 .9 2 2v9c0 1.1-.9 2-2 2h-7l-4.5 3.5V16.5H6c-1.1 0-2-.9-2-2v-9Z" />
                            <path d="M8.5 8.5h7M8.5 11.5h4.5" />
                        </svg>
                    </div>
                    <div className="space-y-1">
                        <p className="font-hand text-2xl font-semibold text-pencil">{UI_STRINGS.chat.noMessages}</p>
                        <p className="font-hand text-lg text-graphite">{UI_STRINGS.chat.startConversation}</p>
                    </div>
                </div>
            ) : (
                messages.map((msg) => (
                    <MessageItem
                        key={msg.id}
                        message={msg}
                        isOwn={msg.user_id === currentUserId}
                        canDelete={enableMessageDeletion}
                        deletionThresholdMinutes={deletionThresholdMinutes}
                        onDelete={onMessageDeleted}
                        nicknames={nicknames}
                        avatarUrl={msg.user_id ? avatars?.[msg.user_id] : undefined}
                    />
                ))
            )}
        </div>
    )
}
