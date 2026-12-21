'use client'

import { useState } from 'react'
import RoomManager from './RoomManager'
import UserManager from './UserManager'
import SettingsManager from './SettingsManager'
import { UI_STRINGS } from '@/config/uiStrings'

interface AdminDashboardProps {
    currentUserId?: string
    onRefresh?: () => void
    onMessagesCleared?: () => void
}

export default function AdminDashboard({ currentUserId, onRefresh, onMessagesCleared }: AdminDashboardProps) {
    const [activeTab, setActiveTab] = useState<'rooms' | 'users' | 'settings'>('rooms')

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="text-center">
                <h3 className="font-hand text-3xl font-bold text-pencil">{UI_STRINGS.admin.dashboardTitle}</h3>
                <p className="mt-1 text-sm text-graphite">{UI_STRINGS.admin.dashboardSubtitle}</p>
            </div>

            {/* Tab Navigation */}
            <div className="flex gap-2 border-b-2 border-dashed border-pencil/25 pb-2">
                <button
                    type="button"
                    onClick={() => setActiveTab('rooms')}
                    className={`sketch-btn sketch-btn-sm flex-1 ${activeTab === 'rooms' ? 'sketch-btn-primary' : 'sketch-btn-ghost'}`}
                >
                    {UI_STRINGS.admin.rooms}
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('users')}
                    className={`sketch-btn sketch-btn-sm flex-1 ${activeTab === 'users' ? 'sketch-btn-primary' : 'sketch-btn-ghost'}`}
                >
                    {UI_STRINGS.admin.users}
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className={`sketch-btn sketch-btn-sm flex-1 ${activeTab === 'settings' ? 'sketch-btn-primary' : 'sketch-btn-ghost'}`}
                >
                    {UI_STRINGS.admin.settings}
                </button>
            </div>

            {/* Tab Content */}
            <div className="py-2">
                {activeTab === 'rooms' && (
                    <RoomManager currentUserId={currentUserId} onRefresh={onRefresh} onMessagesCleared={onMessagesCleared} />
                )}
                {activeTab === 'users' && (
                    <UserManager currentUserId={currentUserId} onRefresh={onRefresh} />
                )}
                {activeTab === 'settings' && (
                    <SettingsManager onRefresh={onRefresh} />
                )}
            </div>
        </div>
    )
}
