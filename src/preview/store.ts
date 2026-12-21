import { createSeed } from './seed';
import type { AnyRow, Db, TableName } from './types';

export class PgError extends Error {
  readonly code: string;
  readonly details: string;
  readonly hint: string | null;

  constructor(message: string, code: string, details = '', hint: string | null = null) {
    super(message);
    this.name = 'PgError';
    this.code = code;
    this.details = details;
    this.hint = hint;
  }
}

export type PgErrorPayload = { message: string; code: string; details: string; hint: string | null };

export function pgErrorPayload(error: PgError): PgErrorPayload {
  return { message: error.message, code: error.code, details: error.details, hint: error.hint };
}

export const db: Db = createSeed();

export function assertTable(name: string): TableName {
  if (!Object.prototype.hasOwnProperty.call(db, name)) {
    throw new Error(`design preview: unknown table "${name}"`);
  }
  return name as TableName;
}

export function rows(table: TableName): AnyRow[] {
  return db[table] as AnyRow[];
}

export const latency = (): number => 50 + Math.random() * 30;
export const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

export function uuid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function parseList(raw: string): string[] {
  return raw
    .replace(/^\(|\)$/g, '')
    .split(',')
    .map(item => item.trim())
    .filter(item => item.length > 0);
}

const now = (): string => new Date().toISOString();

const TIMESTAMP_COLUMNS: Partial<Record<TableName, readonly string[]>> = {
  profiles: ['updated_at'],
  rooms: ['created_at'],
  messages: ['created_at'],
  room_members: ['joined_at'],
  room_member_nicknames: ['created_at', 'updated_at'],
  chat_settings: ['created_at', 'updated_at'],
};

const COLUMN_DEFAULTS: Partial<Record<TableName, AnyRow>> = {
  profiles: { avatar_url: null, is_admin: false },
  rooms: { name: null, owner_id: null, is_personal: false, display_name: null, photo_url: null },
  messages: { user_id: null, is_bot: false, is_system: false },
  room_members: { role: 'member', added_by: null },
  chat_settings: { enable_message_deletion: true, deletion_threshold_minutes: 30 },
};

const UNIQUE_KEYS: Partial<Record<TableName, readonly (readonly string[])[]>> = {
  profiles: [['username'], ['email']],
  rooms: [['slug']],
  room_members: [['room_id', 'user_id']],
  room_member_nicknames: [['room_id', 'target_user_id', 'setter_user_id']],
};

export type RowPredicate = (row: AnyRow) => boolean;
export type PgEvent = 'INSERT' | 'UPDATE' | 'DELETE';
export type PgPayload = {
  schema: 'public';
  table: TableName;
  commit_timestamp: string;
  eventType: PgEvent;
  new: AnyRow;
  old: AnyRow;
  errors: null;
};

const DELIVERY_MS = 30;
const FILTER_EXPRESSION = /^(\w+)=(eq|in)\.(.+)$/;

type Subscriber = {
  table: TableName;
  event: string;
  matches: RowPredicate;
  cb: (payload: PgPayload) => void;
};

const subscribers = new Set<Subscriber>();

function parseFilter(expression: string): RowPredicate {
  const match = FILTER_EXPRESSION.exec(expression);
  if (!match) throw new Error(`design preview: unsupported realtime filter "${expression}"`);
  const [, column, operator, raw] = match;
  if (operator === 'eq') return row => String(row[column]) === raw;
  const values = new Set(parseList(raw));
  return row => values.has(String(row[column]));
}

export function subscribePg(input: {
  table: string;
  event: string;
  filter?: string;
  cb: (payload: PgPayload) => void;
}): () => void {
  const subscriber: Subscriber = {
    table: assertTable(input.table),
    event: input.event,
    matches: input.filter ? parseFilter(input.filter) : () => true,
    cb: input.cb,
  };
  subscribers.add(subscriber);
  return () => {
    subscribers.delete(subscriber);
  };
}

function emit(table: TableName, eventType: PgEvent, next: AnyRow | null, prev: AnyRow | null): void {
  if (subscribers.size === 0) return;
  const probe = eventType === 'DELETE' ? prev : next;
  const payload: PgPayload = {
    schema: 'public',
    table,
    commit_timestamp: now(),
    eventType,
    new: next ? { ...next } : {},
    old: prev ? { ...prev } : {},
    errors: null,
  };
  for (const subscriber of subscribers) {
    if (subscriber.table !== table) continue;
    if (subscriber.event !== '*' && subscriber.event !== eventType) continue;
    if (!subscriber.matches(probe ?? {})) continue;
    setTimeout(() => subscriber.cb(payload), DELIVERY_MS);
  }
}

function definedOnly(input: AnyRow): AnyRow {
  const out: AnyRow = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

function nextNumericId(table: TableName): number {
  let max = 0;
  for (const row of rows(table)) {
    if (typeof row.id === 'number' && row.id > max) max = row.id;
  }
  return max + 1;
}

function assertUnique(table: TableName, candidate: AnyRow, self?: AnyRow): void {
  for (const columns of UNIQUE_KEYS[table] ?? []) {
    if (columns.some(column => candidate[column] == null)) continue;
    const clash = rows(table).some(
      row => row !== self && columns.every(column => String(row[column]) === String(candidate[column])),
    );
    if (clash) {
      throw new PgError(
        `duplicate key value violates unique constraint "${table}_${columns.join('_')}_key"`,
        '23505',
        `Key (${columns.join(', ')})=(${columns.map(column => String(candidate[column])).join(', ')}) already exists.`,
      );
    }
  }
}

export function insertRow(table: TableName, input: AnyRow): AnyRow {
  const row: AnyRow = { ...COLUMN_DEFAULTS[table], ...definedOnly(input) };
  row.id ??= (table === 'profiles' || table === 'rooms' ? uuid() : nextNumericId(table));
  const stamp = now();
  for (const column of TIMESTAMP_COLUMNS[table] ?? []) row[column] ??= stamp;
  assertUnique(table, row);
  rows(table).push(row);
  emit(table, 'INSERT', row, null);
  return { ...row };
}

export function updateWhere(table: TableName, matches: RowPredicate, patch: AnyRow): AnyRow[] {
  const targets = rows(table).filter(matches);
  const changes = definedOnly(patch);
  if ((TIMESTAMP_COLUMNS[table] ?? []).includes('updated_at') && changes.updated_at === undefined) {
    changes.updated_at = now();
  }
  for (const row of targets) assertUnique(table, { ...row, ...changes }, row);
  for (const row of targets) {
    const prev = { ...row };
    Object.assign(row, changes);
    emit(table, 'UPDATE', row, prev);
  }
  return targets;
}

export function deleteWhere(table: TableName, matches: RowPredicate): AnyRow[] {
  const list = rows(table);
  const removed: AnyRow[] = [];
  for (let index = list.length - 1; index >= 0; index--) {
    if (matches(list[index])) removed.push(...list.splice(index, 1));
  }
  for (const row of removed) emit(table, 'DELETE', null, row);
  if (removed.length > 0) cascadeDelete(table, removed);
  return removed;
}

function cascadeDelete(table: TableName, removed: AnyRow[]): void {
  const ids = new Set(removed.map(row => row.id));
  if (table === 'rooms') {
    const inRoom = (row: AnyRow): boolean => ids.has(row.room_id);
    deleteWhere('room_members', inRoom);
    deleteWhere('messages', inRoom);
    deleteWhere('room_member_nicknames', inRoom);
  } else if (table === 'profiles') {
    deleteWhere('room_members', row => ids.has(row.user_id));
    deleteWhere('room_member_nicknames', row => ids.has(row.target_user_id) || ids.has(row.setter_user_id));
    updateWhere('messages', row => ids.has(row.user_id), { user_id: null });
    updateWhere('rooms', row => ids.has(row.owner_id), { owner_id: null });
  }
}
