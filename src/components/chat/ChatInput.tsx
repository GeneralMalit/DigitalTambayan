import { useState, useRef, useEffect } from 'react'

interface ChatInputProps {
    onSend: (content: string) => Promise<void>
    disabled?: boolean
    onTypingStart?: () => void
    onTypingStop?: () => void
}

export default function ChatInput({ onSend, disabled, onTypingStart, onTypingStop }: ChatInputProps) {
    const [content, setContent] = useState('')
    const [isSending, setIsSending] = useState(false)
    const inputRef = useRef<HTMLTextAreaElement>(null)
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)

    const handleSubmit = async (e?: React.FormEvent) => {
        e?.preventDefault()
        if (!content.trim() || isSending || disabled) return

        // Stop typing indicator when sending
        onTypingStop?.()

        setIsSending(true)
        try {
            await onSend(content.trim())
            setContent('')
            // Immediate focus after clearing - use requestAnimationFrame for instant refocus
            requestAnimationFrame(() => {
                inputRef.current?.focus()
            })
        } catch (err) {
            console.error('Failed to send message:', err)
        } finally {
            setIsSending(false)
        }
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            handleSubmit()
        }
    }

    // Handle typing indicator
    const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setContent(e.target.value)

        // Start typing indicator
        if (e.target.value.trim()) {
            onTypingStart?.()

            // Clear existing timeout
            if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current)
            }

            // Stop typing after 3 seconds of inactivity
            typingTimeoutRef.current = setTimeout(() => {
                onTypingStop?.()
            }, 3000)
        } else {
            // Stop typing if input is empty
            onTypingStop?.()
            if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current)
            }
        }
    }

    // Auto-resize textarea
    useEffect(() => {
        const textarea = inputRef.current
        if (textarea) {
            textarea.style.height = 'auto'
            textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`
        }
    }, [content])

    // Cleanup timeout on unmount
    useEffect(() => {
        return () => {
            if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current)
            }
        }
    }, [])

    return (
        <form onSubmit={handleSubmit} className="relative mt-auto z-10">
            <textarea
                ref={inputRef}
                rows={1}
                value={content}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Aa"
                disabled={disabled || isSending}
                className="sketch-input w-full min-h-[56px] resize-none py-4 pl-5 pr-14 text-base leading-relaxed text-pencil placeholder:text-graphite disabled:border-dashed disabled:bg-paper disabled:opacity-60 scrollbar-hidden hover:chat-input-scrollbar focus:chat-input-scrollbar"
            />
            <button
                type="submit"
                disabled={!content.trim() || isSending || disabled}
                className="sketch-btn sketch-btn-primary sketch-btn-icon absolute right-4 bottom-3 p-0"
                aria-label="Send message"
            >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true">
                    <path d="M4.5 11.5 20 4l-5.5 15.5-3.2-6.3L4.5 11.5Z" />
                    <path d="M20 4 11.3 13.2" />
                </svg>
            </button>
        </form>
    )
}
