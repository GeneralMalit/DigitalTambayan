import { BOT_CONFIG, BOT_NAME } from '../config/botManifest';
import type { ChatSettings, Db, Message, Nickname, Profile, Room, RoomMember } from './types';

export const PREVIEW_PASSWORD = 'tambayan123';

const fixedId = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

export const USER_IDS = {
  malit: fixedId(1),
  ana: fixedId(2),
  jun: fixedId(3),
  mika: fixedId(4),
  rafa_dev: fixedId(5),
  lia_b: fixedId(6),
  tonyo: fixedId(7),
  nina_k: fixedId(8),
} as const;

export const ROOM_IDS = {
  general: fixedId(101),
  dmAna: fixedId(102),
  dmJun: fixedId(103),
  crew: fixedId(104),
  unnamed: fixedId(105),
  longGroup: fixedId(106),
} as const;

const NOW = Date.now();
const DAY_MINUTES = 24 * 60;
const minutesAgo = (minutes: number): string => new Date(NOW - minutes * 60_000).toISOString();

export function placeholderImage(fill: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${fill}"/><circle cx="60" cy="46" r="22" fill="none" stroke="#2b2a26" stroke-width="4"/><path d="M24 112c6-26 20-40 36-40s30 14 36 40" fill="none" stroke="#2b2a26" stroke-width="4" stroke-linecap="round"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

type Speaker = 'system' | 'bot' | keyof typeof USER_IDS;
type Line = [Speaker, string];

function speakerFields(speaker: Speaker): Pick<Message, 'user_id' | 'sender_name' | 'is_bot' | 'is_system'> {
  if (speaker === 'system') return { user_id: null, sender_name: 'System', is_bot: false, is_system: true };
  if (speaker === 'bot') return { user_id: BOT_CONFIG.botUserId, sender_name: BOT_NAME, is_bot: true, is_system: false };
  return { user_id: USER_IDS[speaker], sender_name: speaker, is_bot: false, is_system: false };
}

function person(id: string, username: string, isAdmin: boolean, avatar: string | null): Profile {
  return {
    id,
    username,
    email: `${username}@tambayan.local`,
    is_admin: isAdmin,
    avatar_url: avatar,
    updated_at: minutesAgo(DAY_MINUTES * 40),
  };
}

export function createSeed(): Db {
  const profiles: Profile[] = [
    person(USER_IDS.malit, 'malit', true, null),
    person(USER_IDS.ana, 'ana', false, placeholderImage('#f2c6a0')),
    person(USER_IDS.jun, 'jun', false, null),
    person(USER_IDS.mika, 'mika', false, placeholderImage('#bfd9c4')),
    person(USER_IDS.rafa_dev, 'rafa_dev', false, placeholderImage('#c9d6ec')),
    person(USER_IDS.lia_b, 'lia_b', false, null),
    person(USER_IDS.tonyo, 'tonyo', false, null),
    person(USER_IDS.nina_k, 'nina_k', false, null),
  ];

  const rooms: Room[] = [
    {
      id: ROOM_IDS.general,
      slug: 'general',
      name: 'General',
      owner_id: USER_IDS.malit,
      is_personal: false,
      display_name: null,
      photo_url: null,
      created_at: minutesAgo(DAY_MINUTES * 40),
    },
    {
      id: ROOM_IDS.dmAna,
      slug: 'dm-malit-ana',
      name: null,
      owner_id: null,
      is_personal: true,
      display_name: null,
      photo_url: null,
      created_at: minutesAgo(DAY_MINUTES * 12),
    },
    {
      id: ROOM_IDS.dmJun,
      slug: 'dm-malit-jun',
      name: null,
      owner_id: null,
      is_personal: true,
      display_name: null,
      photo_url: null,
      created_at: minutesAgo(DAY_MINUTES * 9),
    },
    {
      id: ROOM_IDS.crew,
      slug: 'tambayan-crew',
      name: 'Tambayan Crew',
      owner_id: USER_IDS.malit,
      is_personal: false,
      display_name: null,
      photo_url: placeholderImage('#e8d5f0'),
      created_at: minutesAgo(DAY_MINUTES * 20),
    },
    {
      id: ROOM_IDS.unnamed,
      slug: 'weekend-squad',
      name: null,
      owner_id: USER_IDS.malit,
      is_personal: false,
      display_name: null,
      photo_url: null,
      created_at: minutesAgo(DAY_MINUTES * 6),
    },
    {
      id: ROOM_IDS.longGroup,
      slug: 'weekend-plans',
      name: 'Weekend Plans for the Tambayan Makeover, Sketch Edition, Final Draft (Do Not Lose)',
      owner_id: USER_IDS.malit,
      is_personal: false,
      display_name: null,
      photo_url: null,
      created_at: minutesAgo(DAY_MINUTES * 3),
    },
  ];

  const seats: Array<[string, string, RoomMember['role']]> = [
    [ROOM_IDS.general, USER_IDS.malit, 'owner'],
    [ROOM_IDS.general, USER_IDS.jun, 'admin'],
    [ROOM_IDS.general, USER_IDS.ana, 'member'],
    [ROOM_IDS.general, USER_IDS.mika, 'member'],
    [ROOM_IDS.general, USER_IDS.rafa_dev, 'member'],
    [ROOM_IDS.general, USER_IDS.lia_b, 'member'],
    [ROOM_IDS.general, USER_IDS.tonyo, 'member'],
    [ROOM_IDS.general, USER_IDS.nina_k, 'member'],
    [ROOM_IDS.dmAna, USER_IDS.malit, 'member'],
    [ROOM_IDS.dmAna, USER_IDS.ana, 'member'],
    [ROOM_IDS.dmJun, USER_IDS.malit, 'member'],
    [ROOM_IDS.dmJun, USER_IDS.jun, 'member'],
    [ROOM_IDS.crew, USER_IDS.malit, 'owner'],
    [ROOM_IDS.crew, USER_IDS.jun, 'admin'],
    [ROOM_IDS.crew, USER_IDS.ana, 'member'],
    [ROOM_IDS.crew, USER_IDS.mika, 'member'],
    [ROOM_IDS.crew, USER_IDS.rafa_dev, 'member'],
    [ROOM_IDS.unnamed, USER_IDS.malit, 'owner'],
    [ROOM_IDS.unnamed, USER_IDS.rafa_dev, 'member'],
    [ROOM_IDS.unnamed, USER_IDS.lia_b, 'member'],
    [ROOM_IDS.unnamed, USER_IDS.nina_k, 'member'],
    [ROOM_IDS.longGroup, USER_IDS.malit, 'owner'],
    [ROOM_IDS.longGroup, USER_IDS.jun, 'admin'],
    [ROOM_IDS.longGroup, USER_IDS.tonyo, 'member'],
    [ROOM_IDS.longGroup, USER_IDS.lia_b, 'member'],
    [ROOM_IDS.longGroup, USER_IDS.nina_k, 'member'],
  ];

  const room_members: RoomMember[] = seats.map(([room_id, user_id, role], index) => ({
    id: index + 1,
    room_id,
    user_id,
    role,
    joined_at: minutesAgo(DAY_MINUTES * 2 - index),
    added_by: role === 'owner' ? null : USER_IDS.malit,
  }));

  const room_member_nicknames: Nickname[] = [
    {
      id: 1,
      room_id: ROOM_IDS.general,
      target_user_id: USER_IDS.ana,
      setter_user_id: USER_IDS.malit,
      nickname: 'Ate Ana',
      created_at: minutesAgo(DAY_MINUTES * 5),
      updated_at: minutesAgo(DAY_MINUTES * 5),
    },
    {
      id: 2,
      room_id: ROOM_IDS.dmAna,
      target_user_id: USER_IDS.ana,
      setter_user_id: USER_IDS.malit,
      nickname: 'Ate Ana',
      created_at: minutesAgo(DAY_MINUTES * 5),
      updated_at: minutesAgo(DAY_MINUTES * 5),
    },
    {
      id: 3,
      room_id: ROOM_IDS.general,
      target_user_id: USER_IDS.rafa_dev,
      setter_user_id: USER_IDS.malit,
      nickname: 'Rafa the Dev',
      created_at: minutesAgo(DAY_MINUTES * 5),
      updated_at: minutesAgo(DAY_MINUTES * 5),
    },
  ];

  const chat_settings: ChatSettings[] = [
    {
      id: 1,
      enable_message_deletion: true,
      deletion_threshold_minutes: 30,
      created_at: minutesAgo(DAY_MINUTES * 40),
      updated_at: minutesAgo(DAY_MINUTES * 40),
    },
  ];

  const messageRows: Array<Omit<Message, 'id'>> = [];
  const thread = (roomId: string, lines: Line[], lastAgo: number, gap: number): void => {
    lines.forEach(([speaker, content], index) => {
      messageRows.push({
        room_id: roomId,
        content,
        created_at: minutesAgo(lastAgo + (lines.length - 1 - index) * gap),
        ...speakerFields(speaker),
      });
    });
  };

  thread(
    ROOM_IDS.general,
    [
      ['malit', 'Welcome to the tambayan, everyone. Pull up a chair.'],
      ['ana', 'salamat malit! grabe ang init today'],
      ['jun', 'may bagong batch ng pandesal sa may kanto'],
      ['mika', 'omg yes, bili na tayo'],
      ['rafa_dev', "I'll bring the coffee, deal?"],
      ['lia_b', 'deal! ako na sa sweets'],
      ['system', 'Lia B joined the room.'],
      [
        'malit',
        'Long sidebar question: the room list, the member list, and the nickname cache each keep their own copy of the truth. Can we agree which one wins before we touch the layout again? Right now a rename in one place can show up stale in the other two until the next refresh, and that bothers me more than it should.',
      ],
      [
        'rafa_dev',
        'ok so the rooms come from get_user_rooms, the members from get_room_members, and nicknames from a separate fetch. three sources, three refresh timings',
      ],
      ['ana', 'ganun pala. bakit hindi isa na lang?'],
      ['malit', "that's the plan: one realtime listener per table, merged at the sidebar. Not this week though."],
      ['bot', 'Berto here. Mention me with @berto if you want a quick answer. I only see this room, not your other chats.'],
      ['tonyo', 'pwede ba mag-share ng link dito?'],
      ['nina_k', 'https://example.com/tambayan-notes'],
      ['jun', 'one word:'],
      ['mika', 'tea'],
      ['ana', '😂😂😂'],
      ['malit', 'Ana, I renamed your nickname to Ate Ana. You are welcome.'],
      ['ana', 'hahaha salamat'],
      ['rafa_dev', 'is it just me or does the scroll jump when a new message comes in?'],
      ['lia_b', 'happening to me too on mobile'],
      ['malit', 'noted, that is on the list'],
      ['mika', 'sana may reactions din'],
      ['nina_k', 'reactions would be nice, yes'],
      ['system', 'Tonyo changed the room photo.'],
      ['tonyo', 'ayan, bago na yung photo natin'],
      ['jun', 'nice, mukhang tambayan talaga'],
      ['malit', "Let's go with the Sunday plan. Same time, same chairs."],
      ['rafa_dev', 'ok, I will check the cables before then'],
      ['bot', 'Reminder: Sunday, 4 PM, tambayan. Bring snacks if you can.'],
      ['ana', 'sure, ako magdadala ng ube'],
      ['lia_b', 'ube na naman? love it'],
      ['nina_k', 'see you all'],
      ['mika', 'gn guys'],
      ['malit', 'gn, ingat.'],
    ],
    2,
    3,
  );

  thread(
    ROOM_IDS.dmAna,
    [
      ['malit', 'hey ana, ready for the sketch review?'],
      ['ana', 'oo, sending the draft later'],
      ['malit', 'perfect, no rush'],
      ['ana', 'sent! check the margins 🙂'],
    ],
    9,
    11,
  );

  thread(
    ROOM_IDS.dmJun,
    [
      ['malit', 'jun, did you get the pandesal list?'],
      ['jun', 'yes! 12 pcs na'],
      ['malit', 'nice, see you at 4'],
    ],
    60,
    25,
  );

  thread(
    ROOM_IDS.crew,
    [
      ['jun', 'crew, group photo next week?'],
      ['ana', 'yes! I will bring the tripod'],
      ['mika', 'pwede pa-edit ng photo after?'],
      ['rafa_dev', 'I can do the edit, send me the originals'],
      ['malit', "great, let's lock it in on Saturday"],
    ],
    4,
    6,
  );

  thread(
    ROOM_IDS.unnamed,
    [
      ['rafa_dev', 'who is in for the hike?'],
      ['lia_b', 'count me in, pero late ako'],
      ['nina_k', 'same, after lunch pa ako makaka-alis'],
      ['malit', 'fine, we start at ten then. Late is fine.'],
    ],
    180,
    20,
  );

  thread(
    ROOM_IDS.longGroup,
    [
      ['tonyo', 'ok so the makeover checklist: colors, fonts, the sidebar, and the mobile drawer'],
      ['lia_b', 'and the empty states, please. nobody wants a blank screen'],
      ['nina_k', 'agreed. I can draft the copy for those'],
      ['jun', 'sounds good, let me review after'],
      ['malit', 'Thanks everyone. Drafts by Friday.'],
    ],
    1440,
    60,
  );

  const messages: Message[] = messageRows.map((row, index) => ({ id: index + 1, ...row }));

  return { profiles, rooms, messages, room_members, room_member_nicknames, chat_settings };
}
