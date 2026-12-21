'use client'

import { useEffect, useState } from 'react'
import { authService } from '@/lib/authService'
import { getErrorMessage } from '@/lib/errors'

export default function AuthForm() {
    const [isLogin, setIsLogin] = useState(true)
    const [identifier, setIdentifier] = useState('')
    const [password, setPassword] = useState('')
    const [username, setUsername] = useState('')
    const [loading, setLoading] = useState(false)
    const [oauthLoading, setOauthLoading] = useState(false)
    const [error, setError] = useState<string | null>(() => {
        if (typeof window === 'undefined') return null
        return new URLSearchParams(window.location.search).get('auth_error')
    })

    useEffect(() => {
        if (typeof window === 'undefined') return

        const params = new URLSearchParams(window.location.search)
        if (params.has('auth_error')) {
            window.history.replaceState({}, '', window.location.pathname)
        }
    }, [])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError(null)

        try {
            if (isLogin) {
                await authService.signIn(identifier, password)
            } else {
                await authService.signUp(identifier, password, username)
                alert('Check your email for the confirmation link!')
            }
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'An authentication error occurred'))
        } finally {
            setLoading(false)
        }
    }

    const handleGitHubSignIn = async () => {
        setOauthLoading(true)
        setError(null)

        try {
            await authService.signInWithGitHub()
        } catch (err: unknown) {
            setError(getErrorMessage(err, 'Unable to start GitHub sign-in'))
            setOauthLoading(false)
        }
    }

    return (
        <div className="sketch-card tilt-left-sm w-full space-y-6 p-5 md:p-6">
            <div className="space-y-1">
                <h2 className="font-hand text-3xl font-bold leading-none tracking-tight text-pencil">
                    {isLogin ? 'Sign in' : 'Create account'}
                </h2>
                <p className="text-sm text-pencil-soft">
                    {isLogin ? "Welcome back to the tambayan." : "Start your community account."}
                </p>
            </div>

            <form className="space-y-5" onSubmit={handleSubmit}>
                {error && (
                    <div className="rounded-sketch-sm border-2 border-dashed border-terracotta wash-terracotta px-3 py-2 font-hand text-lg leading-snug text-terracotta">
                        {error}
                    </div>
                )}

                <button
                    type="button"
                    onClick={handleGitHubSignIn}
                    disabled={oauthLoading || loading}
                    className="sketch-btn w-full"
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-current">
                        <path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.54 2.87 8.39 6.84 9.75.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.86.09-.67.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.27 9.27 0 0 1 12 7.01c.85 0 1.7.12 2.5.35 1.9-1.33 2.74-1.05 2.74-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.07.36.32.68.94.68 1.9 0 1.38-.01 2.49-.01 2.83 0 .27.18.59.69.49A10.08 10.08 0 0 0 22 12.26C22 6.58 17.52 2 12 2z" />
                    </svg>
                    {oauthLoading ? 'Opening GitHub...' : 'Continue with GitHub'}
                </button>

                <div className="flex items-center gap-3">
                    <div className="h-0 flex-1 border-t-2 border-dashed border-pencil/25" />
                    <span className="font-hand text-base text-graphite">or</span>
                    <div className="h-0 flex-1 border-t-2 border-dashed border-pencil/25" />
                </div>

                <div className="space-y-3">
                    {!isLogin && (
                        <div className="space-y-1.5">
                            <label htmlFor="username" className="sketch-label">Username</label>
                            <input
                                id="username"
                                name="username"
                                type="text"
                                required
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="sketch-input"
                                placeholder="Username"
                            />
                        </div>
                    )}
                    <div className="space-y-1.5">
                        <label htmlFor="identifier" className="sketch-label">
                            {isLogin ? 'Email or username' : 'Email address'}
                        </label>
                        <input
                            id="identifier"
                            name="identifier"
                            type={isLogin ? "text" : "email"}
                            autoComplete={isLogin ? "username" : "email"}
                            required
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            className="sketch-input"
                            placeholder={isLogin ? "Email or Username" : "Email address"}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label htmlFor="password" className="sketch-label">Password</label>
                        <input
                            id="password"
                            name="password"
                            type="password"
                            autoComplete="current-password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="sketch-input"
                            placeholder="Password"
                        />
                    </div>
                </div>

                <div>
                    <button
                        type="submit"
                        disabled={loading}
                        className="sketch-btn sketch-btn-primary w-full"
                    >
                        {loading && (
                            <span
                                aria-hidden="true"
                                className="h-4 w-4 animate-spin rounded-full border-2 border-dashed border-paper"
                            />
                        )}
                        {loading ? 'Processing...' : (isLogin ? 'Continue' : 'Create account')}
                    </button>
                </div>

                <div>
                    <button
                        type="button"
                        onClick={() => setIsLogin(!isLogin)}
                        className="sketch-btn sketch-btn-ghost sketch-btn-sm w-full"
                    >
                        {isLogin ? "Need an account? Create one" : "Already have an account? Sign in"}
                    </button>
                </div>
            </form>
        </div>
    )
}
