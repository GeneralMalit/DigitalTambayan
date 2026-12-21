/** Best-effort `.message` from anything thrown (Error, Supabase error object, string-less junk). */
export function getErrorMessage(error: unknown, fallback: string): string {
    const message = (error as { message?: unknown } | null | undefined)?.message
    return typeof message === 'string' && message ? message : fallback
}
