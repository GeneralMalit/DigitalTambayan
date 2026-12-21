import { currentUserId } from './auth';
import {
  db,
  deleteWhere,
  insertRow,
  latency,
  pgErrorPayload,
  PgError,
  type PgErrorPayload,
  sleep,
  updateWhere,
  uuid,
} from './store';
import type { AnyRow, Message, Room } from './types';

type Handler = (args: AnyRow) => unknown;
type RpcResult = { data: unknown; error: PgErrorPayload | null };

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const ROLE_RANK: Record<string, number> = { owner: 1, admin: 2, member: 3 };

const roomOf = (roomId: string): Room | undefined => db.rooms.find(room => room.id === roomId);
const profileOf = (userId: string) => db.profiles.find(profile => profile.id === userId);
const memberOf = (roomId: string, userId: string) =>
  db.room_members.find(member => member.room_id === roomId && member.user_id === userId);
const isGlobalAdmin = (userId: string): boolean => profileOf(userId)?.is_admin === true;
const countAdmins = (roomId: string): number =>
  db.room_members.filter(member => member.room_id === roomId && member.role === 'admin').length;

const membershipKey =
  (roomId: string, userId: string) =>
  (row: AnyRow): boolean =>
    row.room_id === roomId && row.user_id === userId;
const nicknameKey =
  (roomId: string, targetId: string, setterId: string) =>
  (row: AnyRow): boolean =>
    row.room_id === roomId && row.target_user_id === targetId && row.setter_user_id === setterId;

function canManage(roomId: string, requesterId: string | null): boolean {
  if (!requesterId) return false;
  if (isGlobalAdmin(requesterId)) return true;
  const role = memberOf(roomId, requesterId)?.role;
  return role === 'owner' || role === 'admin';
}

const byJoinedAt = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const byLatestFirst = (a: string | null, b: string | null): number => {
  const x = a ?? '';
  const y = b ?? '';
  return x < y ? 1 : x > y ? -1 : 0;
};

function lastMessageOf(roomId: string): Message | undefined {
  let last: Message | undefined;
  for (const message of db.messages) {
    if (message.room_id === roomId && (!last || message.created_at >= last.created_at)) last = message;
  }
  return last;
}

function displayNameFor(room: Room, viewerId: string): string {
  if (room.is_personal) {
    const other = db.room_members.find(member => member.room_id === room.id && member.user_id !== viewerId);
    if (!other) return 'Unknown Room';
    const nickname = db.room_member_nicknames.find(
      row =>
        row.room_id === room.id && row.setter_user_id === viewerId && row.target_user_id === other.user_id,
    );
    return nickname?.nickname ?? profileOf(other.user_id)?.username ?? 'Unknown Room';
  }
  if (room.name?.trim()) return room.name;
  const names = db.room_members
    .filter(member => member.room_id === room.id && member.user_id !== viewerId)
    .map(member => profileOf(member.user_id)?.username)
    .filter((name): name is string => Boolean(name));
  return names.length > 0 ? names.join(', ') : 'Unnamed Group';
}

function sameMembers(roomId: string, sortedUserIds: string[]): boolean {
  const ids = db.room_members
    .filter(member => member.room_id === roomId)
    .map(member => member.user_id)
    .sort();
  return ids.length === sortedUserIds.length && ids.every((id, index) => id === sortedUserIds[index]);
}

const HANDLERS: Record<string, Handler> = {
  clear_room_messages: args => {
    const roomId = text(args.p_room_id);
    if (!canManage(roomId, currentUserId())) return 'not_authorized';
    deleteWhere('messages', row => row.room_id === roomId);
    return 'success';
  },

  get_room_members: args => {
    const roomId = text(args.room_id);
    return db.room_members
      .filter(member => member.room_id === roomId)
      .map(member => {
        const profile = profileOf(member.user_id);
        return {
          user_id: member.user_id,
          username: profile?.username ?? null,
          avatar_url: profile?.avatar_url ?? null,
          role: member.role,
          joined_at: member.joined_at,
          is_admin: profile?.is_admin ?? false,
        };
      })
      .sort(
        (x, y) =>
          (ROLE_RANK[x.role] ?? 0) - (ROLE_RANK[y.role] ?? 0) || byJoinedAt(x.joined_at, y.joined_at),
      );
  },

  get_member_nicknames: args => {
    const roomId = text(args.p_room_id);
    const setterId = text(args.p_setter_user_id);
    return db.room_member_nicknames
      .filter(row => row.room_id === roomId && row.setter_user_id === setterId)
      .map(row => ({ target_user_id: row.target_user_id, nickname: row.nickname }));
  },

  set_member_nickname: args => {
    const roomId = text(args.p_room_id);
    const targetId = text(args.p_target_user_id);
    const setterId = text(args.p_setter_user_id);
    if (!memberOf(roomId, setterId)) return 'not_a_member';
    if (!memberOf(roomId, targetId)) return 'target_not_in_room';
    const nickname = text(args.p_nickname).trim();
    if (!nickname) return 'empty_nickname';
    if (nickname.length > 50) return 'nickname_too_long';
    const key = nicknameKey(roomId, targetId, setterId);
    if (db.room_member_nicknames.some(row => key(row))) {
      updateWhere('room_member_nicknames', key, { nickname });
    } else {
      insertRow('room_member_nicknames', {
        room_id: roomId,
        target_user_id: targetId,
        setter_user_id: setterId,
        nickname,
      });
    }
    return 'success';
  },

  delete_member_nickname: args => {
    const removed = deleteWhere(
      'room_member_nicknames',
      nicknameKey(text(args.p_room_id), text(args.p_target_user_id), text(args.p_setter_user_id)),
    );
    return removed.length > 0 ? 'success' : 'nickname_not_found';
  },

  get_user_rooms: args => {
    const userId = text(args.p_user_id);
    return db.room_members
      .filter(member => member.user_id === userId)
      .flatMap(member => {
        const room = roomOf(member.room_id);
        if (!room) return [];
        const last = lastMessageOf(room.id);
        return [
          {
            id: room.id,
            slug: room.slug,
            name: room.name,
            is_personal: room.is_personal,
            photo_url: room.photo_url,
            display_name: displayNameFor(room, userId),
            role: member.role,
            last_message_at: last?.created_at ?? null,
            last_message_content: last?.content ?? null,
            last_message_sender: last?.sender_name ?? null,
            unread_count: 0,
          },
        ];
      })
      .sort((x, y) => byLatestFirst(x.last_message_at, y.last_message_at));
  },

  get_or_create_personal_chat: args => {
    const first = text(args.p_user1_id);
    const second = text(args.p_user2_id);
    const pair = [first, second].sort();
    const existing = db.rooms.find(room => room.is_personal && sameMembers(room.id, pair));
    if (existing) return existing.id;
    const roomId = text(insertRow('rooms', { slug: `dm-${uuid()}`, is_personal: true }).id);
    for (const userId of pair) {
      insertRow('room_members', { room_id: roomId, user_id: userId, role: 'member', added_by: first });
    }
    return roomId;
  },

  create_group_chat: args => {
    const creatorId = text(args.p_creator_id);
    const name = text(args.p_name).trim() || null;
    const requested = Array.isArray(args.p_member_ids) ? args.p_member_ids.map(text) : [];
    const memberIds = [...new Set([creatorId, ...requested])];
    const roomId = text(
      insertRow('rooms', { slug: `group-${uuid()}`, name, owner_id: creatorId, is_personal: false }).id,
    );
    memberIds.forEach((userId, index) => {
      insertRow('room_members', {
        room_id: roomId,
        user_id: userId,
        role: index === 0 ? 'owner' : 'member',
        added_by: creatorId,
      });
    });
    return roomId;
  },

  leave_room: args => {
    const roomId = text(args.p_room_id);
    const userId = text(args.p_user_id);
    const mine = memberOf(roomId, userId);
    if (!mine) return 'not_a_member';
    const others = db.room_members.filter(member => member.room_id === roomId && member.user_id !== userId);
    if (others.length === 0) {
      deleteWhere('rooms', room => room.id === roomId);
      return 'room_deleted';
    }
    const wasOwner = mine.role === 'owner';
    deleteWhere('room_members', membershipKey(roomId, userId));
    if (wasOwner) {
      const successor = [...others].sort((x, y) => byJoinedAt(x.joined_at, y.joined_at))[0];
      updateWhere('room_members', membershipKey(roomId, successor.user_id), { role: 'owner' });
      updateWhere('rooms', room => room.id === roomId, { owner_id: successor.user_id });
    }
    return 'left_successfully';
  },

  get_room_display_name: args => {
    const room = roomOf(text(args.p_room_id));
    return room ? displayNameFor(room, text(args.p_current_user_id)) : 'Unknown Room';
  },

  get_user_room_role: args =>
    memberOf(text(args.p_room_id), text(args.p_user_id))?.role ?? null,

  is_room_member: args => Boolean(memberOf(text(args.p_room_id), text(args.p_user_id))),

  add_room_admin: args => {
    const roomId = text(args.p_room_id);
    const targetId = text(args.p_user_id);
    const requesterId = text(args.p_requester_id);
    if (roomOf(roomId)?.is_personal) return 'personal_chats_no_admins';
    if (!canManage(roomId, requesterId)) return 'not_authorized';
    const member = memberOf(roomId, targetId);
    if (!member) return 'user_not_in_room';
    if (member.role === 'member') updateWhere('room_members', membershipKey(roomId, targetId), { role: 'admin' });
    return 'success';
  },

  remove_room_admin: args => {
    const roomId = text(args.p_room_id);
    const targetId = text(args.p_user_id);
    const requesterId = text(args.p_requester_id);
    if (roomOf(roomId)?.is_personal) return 'personal_chats_no_admins';
    if (!canManage(roomId, requesterId)) return 'not_authorized';
    if (memberOf(roomId, targetId)?.role !== 'admin') return 'user_not_admin';
    if (countAdmins(roomId) <= 1) return 'cannot_remove_last_admin';
    updateWhere('room_members', membershipKey(roomId, targetId), { role: 'member' });
    return 'success';
  },

  update_room_name: args => {
    const roomId = text(args.p_room_id);
    if (!canManage(roomId, text(args.p_requester_id))) return 'not_authorized';
    const name = text(args.p_name).trim() || null;
    updateWhere('rooms', room => room.id === roomId, { name });
    return 'success';
  },

  add_member_to_room: args => {
    const roomId = text(args.p_room_id);
    const targetId = text(args.p_user_id);
    const requesterId = text(args.p_requester_id);
    if (roomOf(roomId)?.is_personal) return 'cannot_add_to_personal_chat';
    if (!canManage(roomId, requesterId)) return 'not_authorized';
    if (memberOf(roomId, targetId)) return 'already_a_member';
    insertRow('room_members', { room_id: roomId, user_id: targetId, role: 'member', added_by: requesterId });
    return 'success';
  },

  remove_member_from_room: args => {
    const roomId = text(args.p_room_id);
    const targetId = text(args.p_user_id);
    const requesterId = text(args.p_requester_id);
    if (roomOf(roomId)?.is_personal) return 'cannot_remove_from_personal_chat';
    if (!canManage(roomId, requesterId)) return 'not_authorized';
    const member = memberOf(roomId, targetId);
    if (!member) return 'user_not_in_room';
    if (member.role === 'owner') return 'cannot_remove_admin';
    if (member.role === 'admin') {
      const requesterIsOwner = memberOf(roomId, requesterId)?.role === 'owner';
      if (!requesterIsOwner && !isGlobalAdmin(requesterId)) return 'cannot_remove_admin';
      if (countAdmins(roomId) <= 1) return 'cannot_remove_last_admin';
    }
    deleteWhere('room_members', membershipKey(roomId, targetId));
    return 'success';
  },

  remove_room_member: args => {
    deleteWhere('room_members', membershipKey(text(args.p_room_id), text(args.p_user_id)));
    return null;
  },
};

export async function callRpc(fn: string, args: AnyRow = {}): Promise<RpcResult> {
  await sleep(latency());
  const handler: Handler | undefined = Object.prototype.hasOwnProperty.call(HANDLERS, fn)
    ? HANDLERS[fn]
    : undefined;
  if (!handler) {
    return {
      data: null,
      error: {
        message: `Function public.${fn} is not implemented in the design preview`,
        code: 'PGRST202',
        details: '',
        hint: null,
      },
    };
  }
  try {
    return { data: handler(args), error: null };
  } catch (error) {
    if (error instanceof PgError) return { data: null, error: pgErrorPayload(error) };
    throw error;
  }
}
