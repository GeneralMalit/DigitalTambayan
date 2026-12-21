'use client'

import { useState, useEffect } from 'react'
import { adminService } from '@/lib/adminService'
import { ChatSettings } from '@/types/database'
import { getErrorMessage } from '@/lib/errors'

interface SettingsManagerProps {
    onRefresh?: () => void
}

const THRESHOLD_OPTIONS = [
    { value: 5, label: '5 minutes' },
    { value: 10, label: '10 minutes' },
    { value: 30, label: '30 minutes' },
    { value: 60, label: '1 hour' },
    { value: 1440, label: '1 day' },
    { value: 10080, label: '1 week' },
]

export default function SettingsManager({ onRefresh }: SettingsManagerProps) {
    const [settings, setSettings] = useState<ChatSettings | null>(null)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState<string | null>(null)

    useEffect(() => {
        let active = true
        adminService.getChatSettings()
            .then((data) => {
                if (active) setSettings(data)
            })
            .catch((err: unknown) => {
                console.error('Failed to load settings:', err)
                if (active) setError(getErrorMessage(err, 'Failed to load settings'))
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [])

    const handleSave = async () => {
        if (!settings) return

        setSaving(true)
        setError(null)
        setSuccess(null)

        try {
            await adminService.updateChatSettings({
                enable_message_deletion: settings.enable_message_deletion,
                deletion_threshold_minutes: settings.deletion_threshold_minutes
            })
            setSuccess('Settings saved successfully!')
            onRefresh?.()
            setTimeout(() => setSuccess(null), 3000)
        } catch (err: unknown) {
            console.error('Failed to save settings:', err)
            setError(getErrorMessage(err, 'Failed to save settings'))
        } finally {
            setSaving(false)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center py-8">
                <span
                    aria-hidden="true"
                    className="h-8 w-8 animate-spin rounded-full border-2 border-dashed border-terracotta"
                />
            </div>
        )
    }

    if (!settings) {
        return (
            <div className="py-8 text-center">
                <p className="font-hand text-2xl font-bold text-pencil">Unable to load settings.</p>
                <p className="mt-2 text-sm text-graphite">
                    Make sure you have run the database migration and are an admin.
                </p>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Message Deletion Settings */}
            <div className="sketch-card-flat p-4">
                <h4 className="mb-4 font-hand text-2xl font-bold text-pencil">Message Deletion</h4>

                {/* Enable/Disable Toggle */}
                <div className="mb-4 flex items-center justify-between gap-4">
                    <div>
                        <p className="text-sm text-pencil-soft">Allow users to delete their own messages</p>
                        <p className="mt-1 text-sm text-graphite">When disabled, the delete button will not appear on messages</p>
                    </div>
                    <button
                        type="button"
                        role="switch"
                        aria-checked={settings?.enable_message_deletion ?? false}
                        aria-label="Allow users to delete their own messages"
                        onClick={() => setSettings(prev => prev ? { ...prev, enable_message_deletion: !prev.enable_message_deletion } : null)}
                        className={`relative inline-flex h-7 w-14 shrink-0 items-center rounded-sketch-sm border-2 border-pencil px-1 transition-colors ${settings?.enable_message_deletion ? 'bg-terracotta shadow-hard-sm' : 'border-dashed border-pencil/60 bg-paper'}`}
                    >
                        <span
                            aria-hidden="true"
                            className={`block h-4 w-4 rounded-full border-2 border-pencil bg-paper-warm transition-transform ${settings?.enable_message_deletion ? 'translate-x-7' : 'translate-x-0'}`}
                        />
                    </button>
                </div>

                {/* Threshold Selection */}
                <div className={`transition-opacity ${settings?.enable_message_deletion ? 'opacity-100' : 'pointer-events-none opacity-50'}`}>
                    <label htmlFor="deletion-threshold" className="sketch-label">
                        Delete time window
                    </label>
                    <p className="mb-3 text-sm text-graphite">Users can only delete messages within this time period</p>
                    <select
                        id="deletion-threshold"
                        value={settings?.deletion_threshold_minutes || 10}
                        onChange={(e) => setSettings(prev => prev ? { ...prev, deletion_threshold_minutes: Number(e.target.value) } : null)}
                        className="sketch-input"
                    >
                        {THRESHOLD_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Save Button */}
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="sketch-btn sketch-btn-primary flex-1"
                >
                    {saving && (
                        <span
                            aria-hidden="true"
                            className="h-4 w-4 animate-spin rounded-full border-2 border-dashed border-paper"
                        />
                    )}
                    {saving ? 'Saving...' : 'Save Settings'}
                </button>
            </div>

            {/* Status Messages */}
            {error && (
                <div className="rounded-sketch-sm border-2 border-dashed border-terracotta wash-terracotta p-3">
                    <p className="font-hand text-lg text-terracotta">{error}</p>
                </div>
            )}
            {success && (
                <div className="rounded-sketch-sm border-2 border-dashed border-sage bg-sage/10 p-3">
                    <p className="font-hand text-lg text-sage">{success}</p>
                </div>
            )}
        </div>
    )
}
