import { auth, handleAuxFetch } from './auth';
import { channel, removeChannel } from './realtime';
import { from, storage } from './query';
import { callRpc } from './rpc';
import type { AnyRow } from './types';

type FetchHandler = (url: string, init?: RequestInit) => Promise<Response | null>;
type ShimGlobals = { __tambayanPreviewFetch?: FetchHandler; __tambayanNativeFetch?: typeof fetch };

const urlOf = (input: RequestInfo | URL): string => {
  if (typeof input === 'string') return input;
  return input instanceof URL ? input.href : input.url;
};

// Client-only: the sign-in and admin-delete routes are served in-page. The handler is
// re-assigned on every evaluation so HMR picks up the current store instead of a stale one.
const shim = globalThis as typeof globalThis & ShimGlobals;
if (typeof window !== 'undefined') {
  const nativeFetch = (shim.__tambayanNativeFetch ??= window.fetch.bind(window));
  shim.__tambayanPreviewFetch = handleAuxFetch;
  window.fetch = async (input, init) => (await shim.__tambayanPreviewFetch?.(urlOf(input), init)) ?? nativeFetch(input, init);
}

export const supabase = {
  auth,
  from,
  rpc: (fn: string, args?: AnyRow) => callRpc(fn, args),
  storage,
  channel,
  removeChannel,
};

export function createClient() {
  return supabase;
}
