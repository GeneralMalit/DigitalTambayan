interface TypingIndicatorProps {
    text: string | null
}

export default function TypingIndicator({ text }: TypingIndicatorProps) {
    if (!text) return null

    return (
        <div className="flex items-center gap-2 px-4 py-2 text-graphite animate-pulse">
            <div className="flex items-center gap-1" aria-hidden="true">
                <span className="w-1.5 h-1.5 bg-pencil rounded-full opacity-70 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 bg-pencil rounded-full opacity-70 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 bg-pencil rounded-full opacity-70 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <span className="font-hand text-base italic tracking-wide">{text}</span>
        </div>
    )
}
