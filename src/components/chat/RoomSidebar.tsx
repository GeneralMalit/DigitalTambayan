'use client'

import { RoomWithMeta, Profile } from '@/types/database'
import { chatService } from '@/lib/chatService'
import { adminService } from '@/lib/adminService'
import { supabase } from '@/utils/supabase/client'
import { useEffect, useState, useCallback } from 'react'
import CreateGroupModal from './CreateGroupModal'
import { UI_STRINGS } from '@/config/uiStrings'

interface RoomSidebarProps {
    currentUserId: string
    currentRoomId: string | null
    onRoomSelect: (roomId: string) => void
    onUserProfileClick: (user: Profile) => void
    lastReadMessageId?: Record<string, number>
    onMarkAsRead?: (roomId: string, lastMessageId: number) => void
    currentUsername?: string
}

export default function RoomSidebar({
    currentUserId,
    currentRoomId,
    onRoomSelect,
    onUserProfileClick,
    lastReadMessageId = {},
    onMarkAsRead,
    currentUsername
}: RoomSidebarProps) {
    const [rooms, setRooms] = useState<RoomWithMeta[]>([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false)
    const [displayNames, setDisplayNames] = useState<Record<string, string>>({})
    const [users, setUsers] = useState<Profile[]>([])
    const [loadingUsers, setLoadingUsers] = useState(false)
    const [personalChatUserIds, setPersonalChatUserIds] = useState<Set<string>>(new Set())

    // Check if a room has unread messages
    // Unread if: has last message AND last message timestamp > last read timestamp
    const isRoomUnread = (room: RoomWithMeta): boolean => {
        if (!room.last_message_at) return false

        // Don't show unread for our own messages
        if (room.last_message_sender === currentUsername) {
            return false
        }

        const lastRead = lastReadMessageId[room.id]
        if (!lastRead) {
            // Never visited - show as unread if there's any message
            return true
        }

        // Compare timestamps
        const messageTime = new Date(room.last_message_at).getTime()
        // If message is newer than last read (give 1s buffer for precision)
        return messageTime > (lastRead + 1000)
    }

    // Handle room click - select and mark as read
    const handleRoomClick = (room: RoomWithMeta) => {
        // Call the original onRoomSelect
        onRoomSelect(room.id)
        // Mark as read if there's a last message
        if (onMarkAsRead && room.last_message_at) {
            const messageTime = new Date(room.last_message_at).getTime()
            onMarkAsRead(room.id, messageTime)
        }
    }

    const loadRooms = useCallback(async () => {
        try {
            const userRooms = await chatService.getUserRooms(currentUserId)
            setRooms(userRooms)

            // Display names are now pre-calculated by the database function get_user_rooms
            const names: Record<string, string> = {}
            userRooms.forEach(room => {
                names[room.id] = room.display_name || room.name || UI_STRINGS.sidebar.unnamedGroup
            })
            setDisplayNames(names)

            // Get the other user IDs from personal chats for search filtering
            const personalChats = userRooms.filter(r => r.is_personal)
            const otherUserIds = new Set<string>()

            // Find all users to map usernames to IDs for filtering search results
            const allUsers = await adminService.getAllUsersForSearch()
            const usernameToId: Record<string, string> = {}
            allUsers.forEach(u => {
                usernameToId[u.username.toLowerCase()] = u.id
            })

            for (const chat of personalChats) {
                // Since displayNames[chat.id] is now the other user's name (or nickname)
                // in personal chats, we use it to exclude them from the search results
                const otherUserName = names[chat.id]?.toLowerCase()
                if (otherUserName && usernameToId[otherUserName]) {
                    otherUserIds.add(usernameToId[otherUserName])
                }
            }
            setPersonalChatUserIds(otherUserIds)
        } catch (err) {
            console.error('Failed to load rooms:', err)
        } finally {
            setLoading(false)
        }
    }, [currentUserId])

    // Load users for search
    const loadUsers = useCallback(async () => {
        if (!currentUserId) return
        setLoadingUsers(true)
        try {
            const allUsers = await adminService.getAllUsersForSearch()
            // Filter out current user
            setUsers(allUsers.filter(u => u.id !== currentUserId))
        } catch (err) {
            console.error('Failed to load users:', err)
        } finally {
            setLoadingUsers(false)
        }
    }, [currentUserId])

    // Handle user selection to create/open direct message
    const handleUserSelect = async (user: Profile) => {
        try {
            const room = await chatService.getOrCreatePersonalChat(currentUserId, user.id)
            loadRooms() // Refresh rooms to show the new personal chat
            onRoomSelect(room.id)
            setSearchQuery('') // Clear search after selection
        } catch (err) {
            console.error('Failed to create personal chat:', err)
        }
    }

    useEffect(() => {
        loadRooms()
        loadUsers()

        // Subscribe to room changes
        const unsubscribeRooms = chatService.subscribeToUserRooms(currentUserId, loadRooms)
        const unsubscribeRoomDeletions = chatService.subscribeToRoomDeletions(currentUserId, loadRooms)
        const unsubscribeMemberships = chatService.subscribeToRoomMemberships(currentUserId, loadRooms)

        return () => {
            unsubscribeRooms()
            unsubscribeRoomDeletions()
            unsubscribeMemberships()
        }
    }, [currentUserId, loadRooms, loadUsers])

    // Subscribe to room updates (for group photo changes) and profile updates (for DM avatars)
    useEffect(() => {
        if (rooms.length === 0) return

        const roomIds = rooms.map(r => r.id)

        // Use sidebar-specific channel names to avoid collision with Dashboard subscriptions
        const roomHash = roomIds.length > 3 ? `sidebar_batch:${roomIds.length}` : `sidebar_${roomIds.join('-')}`
        const roomChannel = supabase
            .channel(`sidebar_room_updates:${roomHash}`)
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'rooms',
                },
                (payload: any) => {
                    if (roomIds.includes(payload.new.id)) {
                        loadRooms()
                    }
                }
            )
            .subscribe()

        // Subscribe to ALL profile updates so that when a DM partner changes their avatar,
        // the sidebar reloads and shows the new photo (via the get_user_rooms RPC)
        const hasPersonalChats = rooms.some(r => r.is_personal)
        let profileChannel: any = null
        if (hasPersonalChats) {
            profileChannel = supabase
                .channel(`sidebar_profile_updates:${currentUserId}`)
                .on(
                    'postgres_changes',
                    {
                        event: 'UPDATE',
                        schema: 'public',
                        table: 'profiles',
                    },
                    () => {
                        loadRooms()
                    }
                )
                .subscribe()
        }

        return () => {
            supabase.removeChannel(roomChannel)
            if (profileChannel) supabase.removeChannel(profileChannel)
        }
    }, [rooms.length, loadRooms, currentUserId])

    // Subscribe to messages for all rooms to update last message info
    useEffect(() => {
        if (rooms.length === 0) return

        const roomIds = rooms.map(room => room.id)
        const unsubscribeMessages = chatService.subscribeToMessagesForRooms(roomIds, loadRooms)
        const unsubscribeDeletes = chatService.subscribeToMessageDeletionsForRooms(roomIds, loadRooms)

        return () => {
            unsubscribeMessages()
            unsubscribeDeletes()
        }
    }, [rooms, loadRooms])

    // Filter rooms based on search query
    const filteredRooms = rooms.filter(room => {
        const displayName = displayNames[room.id] || room.name || UI_STRINGS.sidebar.unnamedGroup
        return displayName.toLowerCase().includes(searchQuery.toLowerCase())
    })

    // Filter users based on search query - exclude users we already have personal chats with
    const filteredUsers = searchQuery.trim()
        ? users.filter(user =>
            user.username.toLowerCase().includes(searchQuery.toLowerCase()) &&
            !personalChatUserIds.has(user.id)
        )
        : []

    // Separate personal and group chats
    const personalChats = filteredRooms.filter(r => r.is_personal)
    const groupChats = filteredRooms.filter(r => !r.is_personal)

    // Check if we're in search mode
    const isSearching = searchQuery.trim().length > 0

    const handleGroupCreated = (roomId: string) => {
        setIsCreateGroupOpen(false)
        loadRooms()
        onRoomSelect(roomId)
    }

    const formatLastMessage = (date: string | null) => {
        if (!date) return ''

        const messageDate = new Date(date)
        const now = new Date()
        const diffMs = now.getTime() - messageDate.getTime()
        const diffMins = Math.floor(diffMs / 60000)
        const diffHours = Math.floor(diffMins / 60)
        const diffDays = Math.floor(diffHours / 24)

        if (diffMins < 1) return 'now'
        if (diffMins < 60) return `${diffMins}m`
        if (diffHours < 24) return `${diffHours}h`
        if (diffDays < 7) return `${diffDays}d`

        return messageDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    }

    return (
        <>
            <div className="w-72 h-full paper border-r-2 border-pencil flex flex-col transition-all duration-300">
                {/* Header */}
                <div className="px-6 pt-6 pb-5 space-y-5">
                    <h2 className="font-hand text-3xl font-bold leading-none text-pencil"><span className="sketch-highlight">{UI_STRINGS.sidebar.messages}</span></h2>

                    {/* Search */}
                    <div className="relative">
                        <input
                            type="text"
                            placeholder={UI_STRINGS.sidebar.searchPlaceholder}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onFocus={loadUsers} // Load users when user starts searching
                            className="sketch-input py-2 pl-10 pr-4"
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

                {/* Room List */}
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center gap-2 py-8">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 animate-spin text-terracotta" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden="true">
                                <path d="M12 3a9 9 0 1 1-9 9" />
                            </svg>
                        </div>
                    ) : (
                        <>
                            {/* Search Results - Users */}
                            {isSearching && filteredUsers.length > 0 && (
                                <div className="sketch-card mx-4 mt-1 mb-4 overflow-hidden">
                                    <div className="px-4 pt-2 pb-1 font-hand text-lg font-bold text-pencil-soft">
                                        {UI_STRINGS.sidebar.users}
                                    </div>
                                    {filteredUsers.map((user) => (
                                        <button
                                            key={user.id}
                                            onClick={() => handleUserSelect(user)}
                                            className="w-full flex items-center gap-3 px-4 py-2.5 text-left border-t-[1.5px] border-dashed border-pencil/20 transition-colors hover:bg-paper"
                                        >
                                            {/* Avatar */}
                                            <div className="sketch-avatar h-10 w-10 text-xl">
                                                {user.username.charAt(0).toUpperCase()}
                                            </div>

                                            {/* User Info */}
                                            <div className="flex-1 min-w-0 text-left">
                                                <p className="font-hand text-xl font-bold leading-tight text-pencil truncate">
                                                    {user.username}
                                                </p>
                                                <p className="font-hand text-base leading-tight text-terracotta truncate">
                                                    {UI_STRINGS.sidebar.startConversation}
                                                </p>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Personal Chats Section */}
                            {(!isSearching || personalChats.length > 0) && (
                                <div className="mb-3">
                                    <div className="flex items-center gap-2 px-4 pt-3 pb-1 font-hand text-lg font-bold text-pencil-soft">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="M4 6.5c0-1.4 1.1-2.5 2.5-2.5h11c1.4 0 2.5 1.1 2.5 2.5v7c0 1.4-1.1 2.5-2.5 2.5h-6.2L7 21v-3.5c-1.7-.4-3-1.7-3-3.5v-7.5z" />
                                        </svg>
                                        {UI_STRINGS.sidebar.directMessages}
                                    </div>
                                    {personalChats.map((room) => {
                                        const isUnread = isRoomUnread(room);
                                        return (
                                            <button
                                                key={room.id}
                                                onClick={() => handleRoomClick(room)}
                                                className={`relative w-full flex items-center gap-3 px-4 py-3 text-left border-b-[1.5px] border-dashed border-pencil/20 transition-colors ${currentRoomId === room.id ? 'wash-yellow' : 'hover:bg-paper-warm'}`}
                                            >
                                                {currentRoomId === room.id && (
                                                    <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-pencil" />
                                                )}

                                                {/* Avatar */}
                                                <div className="relative shrink-0">
                                                    {room.photo_url ? (
                                                        <img
                                                            src={room.photo_url}
                                                            alt={displayNames[room.id] || room.name || ''}
                                                            className="sketch-avatar h-10 w-10 object-cover"
                                                        />
                                                    ) : (
                                                        <div className="sketch-avatar h-10 w-10 text-xl">
                                                            {(displayNames[room.id] || '?').charAt(0).toUpperCase()}
                                                        </div>
                                                    )}
                                                    {isUnread && (
                                                        <div className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full border-[1.5px] border-pencil bg-highlight" />
                                                    )}
                                                </div>

                                                {/* Room Info */}
                                                <div className="flex-1 min-w-0 text-left">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className={`font-hand text-xl leading-tight text-pencil truncate ${isUnread ? 'font-bold' : 'font-semibold'}`}>
                                                            {displayNames[room.id] || UI_STRINGS.common.loading}
                                                        </p>
                                                        <div className="flex items-center gap-1">
                                                            {room.last_message_at && (
                                                                <span className={`font-hand text-base leading-tight whitespace-nowrap ${isUnread ? 'font-bold text-terracotta' : 'text-graphite'}`}>
                                                                    {formatLastMessage(room.last_message_at)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <p className={`text-sm truncate mt-0.5 ${isUnread ? 'font-bold text-pencil' : 'text-pencil-soft'}`}>
                                                        {room.last_message_content ? (
                                                            <>
                                                                <span className="text-graphite">{room.last_message_sender}: </span>
                                                                {room.last_message_content}
                                                            </>
                                                        ) : (
                                                            UI_STRINGS.sidebar.noMessagesPreview
                                                        )}
                                                    </p>
                                                </div>
                                            </button>
                                        )
                                    })}
                                </div>
                            )}

                            {/* Group Chats Section */}
                            {(!isSearching || groupChats.length > 0) && (
                                <div className="mb-3">
                                    <div className="flex items-center gap-2 px-4 pt-3 pb-1 font-hand text-lg font-bold text-pencil-soft">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <circle cx="9" cy="8.5" r="3" />
                                            <path d="M3.5 20c.3-3.2 2.4-5.3 5.5-5.3s5.2 2.1 5.5 5.3" />
                                            <path d="M15.2 5.8a3 3 0 010 5.6" />
                                            <path d="M17.2 14.8c1.9.6 3 2.3 3.3 5.2" />
                                        </svg>
                                        {UI_STRINGS.sidebar.groupChats}
                                    </div>
                                    {groupChats.map((room) => {
                                        const isUnread = isRoomUnread(room);
                                        return (
                                            <button
                                                key={room.id}
                                                onClick={() => handleRoomClick(room)}
                                                className={`relative w-full flex items-center gap-3 px-4 py-3 text-left border-b-[1.5px] border-dashed border-pencil/20 transition-colors ${currentRoomId === room.id ? 'wash-yellow' : 'hover:bg-paper-warm'}`}
                                            >
                                                {currentRoomId === room.id && (
                                                    <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-pencil" />
                                                )}

                                                {/* Avatar */}
                                                <div className="relative shrink-0">
                                                    {room.photo_url ? (
                                                        <img
                                                            src={room.photo_url}
                                                            alt={room.name}
                                                            className="sketch-avatar h-10 w-10 object-cover"
                                                        />
                                                    ) : (
                                                        <div className="sketch-avatar h-10 w-10">
                                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                                <circle cx="9" cy="8.5" r="3" />
                                                                <path d="M3.5 20c.3-3.2 2.4-5.3 5.5-5.3s5.2 2.1 5.5 5.3" />
                                                                <path d="M15.2 5.8a3 3 0 010 5.6" />
                                                                <path d="M17.2 14.8c1.9.6 3 2.3 3.3 5.2" />
                                                            </svg>
                                                        </div>
                                                    )}
                                                    {isUnread && (
                                                        <div className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full border-[1.5px] border-pencil bg-highlight" />
                                                    )}
                                                </div>

                                                {/* Room Info */}
                                                <div className="flex-1 min-w-0 text-left">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className={`font-hand text-xl leading-tight text-pencil truncate ${isUnread ? 'font-bold' : 'font-semibold'}`}>
                                                            {displayNames[room.id] || room.name || UI_STRINGS.sidebar.unnamedGroup}
                                                        </p>
                                                        <div className="flex items-center gap-1">
                                                            {room.last_message_at && (
                                                                <span className={`font-hand text-base leading-tight whitespace-nowrap ${isUnread ? 'font-bold text-terracotta' : 'text-graphite'}`}>
                                                                    {formatLastMessage(room.last_message_at)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <p className={`text-sm truncate mt-0.5 ${isUnread ? 'font-bold text-pencil' : 'text-pencil-soft'}`}>
                                                        {room.last_message_content ? (
                                                            <>
                                                                <span className="text-graphite">{room.last_message_sender}: </span>
                                                                {room.last_message_content}
                                                            </>
                                                        ) : (
                                                            UI_STRINGS.sidebar.noMessagesPreview
                                                        )}
                                                    </p>
                                                </div>
                                            </button>
                                        )
                                    })}
                                </div>
                            )}

                            {/* Empty State */}
                            {!isSearching && personalChats.length === 0 && groupChats.length === 0 && (
                                <div className="sketch-card-dashed mx-4 mt-4 px-4 py-6 text-center">
                                    <p className="font-hand text-xl font-bold text-pencil">{UI_STRINGS.sidebar.noConversations}</p>
                                    <p className="mt-1 font-hand text-lg text-graphite">{UI_STRINGS.sidebar.noConversationsHint}</p>
                                    <p aria-hidden="true" className="sketch-note hidden md:block mt-3">↑ say hi!</p>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Create Group Button */}
                <div className="p-4 border-t-2 border-dashed border-pencil/25 bg-paper-warm">
                    <button
                        onClick={() => setIsCreateGroupOpen(true)}
                        className="sketch-btn sketch-btn-primary w-full"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 5v14M5 12h14" />
                        </svg>
                        {UI_STRINGS.sidebar.createGroup}
                    </button>
                </div>
            </div>

            {/* Create Group Modal */}
            {isCreateGroupOpen && (
                <CreateGroupModal
                    currentUserId={currentUserId}
                    onClose={() => setIsCreateGroupOpen(false)}
                    onGroupCreated={handleGroupCreated}
                />
            )}
        </>
    )
}
