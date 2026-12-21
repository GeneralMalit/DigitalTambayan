'use client'

import { FormEvent, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { authService } from '@/lib/authService'
import { isPendingUsername, sanitizeUsername, validateUsername } from '@/lib/username'
import { getErrorMessage } from '@/lib/errors'

export default function SetupUsernamePage() {
    const router = useRouter()
    const [username, setUsername] = useState('')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        let active = true

        async function loadProfile() {
            try {
                const profile = await authService.getCurrentProfile()
                if (!active) return

                if (!profile) {
                    router.replace('/')
                    return
                }

                if (!isPendingUsername(profile.username)) {
                    router.replace('/')
                    return
                }
            } catch (err: unknown) {
                if (active) setError(getErrorMessage(err, 'Unable to load your profile'))
            } finally {
                if (active) setLoading(false)
            }
        }

        loadProfile()

        return () => {
            active = false
        }
    }, [router])

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault()
        setError(null)

        const cleanUsername = sanitizeUsername(username)
        setUsername(cleanUsername)

        const validationError = validateUsername(cleanUsername)
        if (validationError) {
            setError(validationError)
            return
        }

        setSaving(true)
        try {
            await authService.completeOAuthUsername(cleanUsername)
            router.replace('/')
            router.refresh()
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'Unable to save that username'))
        } finally {
            setSaving(false)
        }
    }

    if (loading) {
        return (
            <main className="flex h-full items-center justify-center paper px-5 font-sans text-pencil">
                <div className="flex items-center gap-3 font-hand text-2xl text-graphite">
                    <span
                        aria-hidden="true"
                        className="h-6 w-6 animate-spin rounded-full border-2 border-dashed border-terracotta"
                    />
                    Loading your account...
                </div>
            </main>
        )
    }

    return (
        <main className="flex h-full items-center justify-center paper px-5 font-sans text-pencil">
            <div className="sketch-card tilt-left-sm w-full max-w-md p-6">
                <div className="mb-6 space-y-1">
                    <h1 className="font-hand text-4xl font-bold tracking-tight text-pencil">
                        Choose your username
                    </h1>
                    <p className="text-sm leading-6 text-pencil-soft">
                        This is the name people will see in Digital Tambayan.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    {error && (
                        <div className="rounded-sketch-sm border-2 border-dashed border-terracotta wash-terracotta px-3 py-2 font-hand text-lg leading-snug text-terracotta">
                            {error}
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <label htmlFor="username" className="sketch-label">Username</label>
                        <input
                            id="username"
                            name="username"
                            type="text"
                            autoComplete="username"
                            required
                            value={username}
                            onChange={(event) => setUsername(event.target.value)}
                            className="sketch-input"
                            placeholder="general_malit"
                        />
                        <p className="text-sm text-graphite">
                            Use 3-24 lowercase letters, numbers, or underscores.
                        </p>
                    </div>

                    <button
                        type="submit"
                        disabled={saving}
                        className="sketch-btn sketch-btn-primary w-full"
                    >
                        {saving && (
                            <span
                                aria-hidden="true"
                                className="h-4 w-4 animate-spin rounded-full border-2 border-dashed border-paper"
                            />
                        )}
                        {saving ? 'Saving...' : 'Continue'}
                    </button>
                </form>
            </div>
        </main>
    )
}
