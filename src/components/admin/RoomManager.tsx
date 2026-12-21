'use client'

import { useState, useEffect } from 'react'
import { adminService } from '@/lib/adminService'
import { Room } from '@/types/database'
import { UI_STRINGS } from '@/config/uiStrings'
import { getErrorMessage } from '@/lib/errors'

interface RoomManagerProps {
    currentUserId?: string
    onRefresh?: () => void
    onMessagesCleared?: () => void
}

export default function RoomManager({ currentUserId, onRefresh, onMessagesCleared }: RoomManagerProps) {
    const [rooms, setRooms] = useState<Room[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [newRoomSlug, setNewRoomSlug] = useState('')
    const [newRoomName, setNewRoomName] = useState('')
    const [creating, setCreating] = useState(false)
    const [deleting, setDeleting] = useState<string | null>(null)
    const [deletingGroup, setDeletingGroup] = useState<string | null>(null)

    const loadRooms = async () => {
        setLoading(true)
        setError(null)
        try {
            const data = await adminService.getAllRooms()
            setRooms(data)
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'Failed to load rooms'))
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        let active = true
        adminService.getAllRooms()
            .then((data) => {
                if (active) setRooms(data)
            })
            .catch((err: unknown) => {
                if (active) setError(getErrorMessage(err, 'Failed to load rooms'))
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [])

    const handleCreateRoom = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!newRoomSlug.trim() || !newRoomName.trim()) return

        setCreating(true)
        setError(null)
        try {
            await adminService.createRoom(newRoomSlug, newRoomName, currentUserId || '')
            setNewRoomSlug('')
            setNewRoomName('')
            await loadRooms()
            onRefresh?.()
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'Failed to create room'))
        } finally {
            setCreating(false)
        }
    }

    const handleDeleteMessages = async (room: Room) => {
        if (!confirm(UI_STRINGS.admin.deleteRoomConfirm(room.name))) return

        setDeleting(room.id)
        setError(null)
        try {
            await adminService.deleteAllMessages(room.id)
            await loadRooms()
            onMessagesCleared?.()
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'Failed to delete messages'))
        } finally {
            setDeleting(null)
        }
    }

    const handleDeleteGroup = async (room: Room) => {
        if (!confirm(UI_STRINGS.admin.deleteGroupConfirm(room.name))) return

        setDeletingGroup(room.id)
        setError(null)
        try {
            await adminService.deleteGroupChatAsAdmin(room.id)
            await loadRooms()
            onRefresh?.()
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'Failed to delete group'))
        } finally {
            setDeletingGroup(null)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center gap-3 py-8 font-hand text-xl text-graphite">
                <span
                    aria-hidden="true"
                    className="h-5 w-5 animate-spin rounded-full border-2 border-dashed border-terracotta"
                />
                Loading rooms...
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

            {/* Create Room Form */}
            <form onSubmit={handleCreateRoom} className="sketch-card-dashed space-y-3 p-4">
                <h4 className="font-hand text-xl font-bold text-pencil-soft">
                    {UI_STRINGS.admin.addNewRoom}
                </h4>
                <div className="grid grid-cols-2 gap-3">
                    <input
                        type="text"
                        value={newRoomSlug}
                        onChange={(e) => setNewRoomSlug(e.target.value)}
                        placeholder="Room slug (e.g., random)"
                        className="sketch-input"
                        disabled={creating}
                    />
                    <input
                        type="text"
                        value={newRoomName}
                        onChange={(e) => setNewRoomName(e.target.value)}
                        placeholder="Room name (e.g., Random)"
                        className="sketch-input"
                        disabled={creating}
                    />
                </div>
                <button
                    type="submit"
                    disabled={creating || !newRoomSlug.trim() || !newRoomName.trim()}
                    className="sketch-btn sketch-btn-primary w-full"
                >
                    {creating ? UI_STRINGS.admin.creating : UI_STRINGS.admin.createRoom}
                </button>
            </form>

            {/* Room List */}
            <div className="space-y-3">
                <h4 className="font-hand text-xl font-bold text-pencil-soft">
                    {UI_STRINGS.admin.allRooms(rooms.length)}
                </h4>
                <div className="sketch-card-flat max-h-[300px] overflow-y-auto custom-scrollbar">
                    {rooms.length === 0 ? (
                        <div className="py-4 text-center font-hand text-lg text-graphite">{UI_STRINGS.admin.noRooms}</div>
                    ) : (
                        rooms.map((room) => (
                            <div
                                key={room.id}
                                className="flex items-center justify-between gap-3 border-b-2 border-dashed border-pencil/15 p-3 last:border-b-0"
                            >
                                <div className="flex min-w-0 flex-col">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-medium text-pencil">{room.name || (room.is_personal ? UI_STRINGS.admin.personalChatLabel : UI_STRINGS.sidebar.unnamedGroup)}</span>
                                        {room.is_personal && (
                                            <span className="sketch-tag text-sm">
                                                {UI_STRINGS.admin.personalChatLabel}
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-sm text-graphite">/{room.slug || 'dm'}</span>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteMessages(room)}
                                        disabled={deleting === room.id || deletingGroup === room.id}
                                        className="sketch-btn sketch-btn-sm"
                                    >
                                        {deleting === room.id ? UI_STRINGS.admin.deleting : UI_STRINGS.admin.clearMessages}
                                    </button>
                                    {!room.slug && !room.is_personal && (
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteGroup(room)}
                                            disabled={deleting === room.id || deletingGroup === room.id}
                                            className="sketch-btn sketch-btn-danger sketch-btn-sm"
                                        >
                                            {deletingGroup === room.id ? UI_STRINGS.admin.deleting : UI_STRINGS.admin.deleteGroup}
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    )
}
