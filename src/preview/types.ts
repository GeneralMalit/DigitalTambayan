export type Profile = {
  id: string;
  username: string;
  email: string;
  is_admin: boolean;
  avatar_url: string | null;
  updated_at: string;
};

export type Room = {
  id: string;
  slug: string;
  name: string | null;
  owner_id: string | null;
  is_personal: boolean;
  display_name: string | null;
  photo_url: string | null;
  created_at: string;
};

export type Message = {
  id: number;
  room_id: string;
  user_id: string | null;
  sender_name: string;
  content: string;
  is_bot: boolean;
  is_system: boolean;
  created_at: string;
};

export type RoomMember = {
  id: number;
  room_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member';
  joined_at: string;
  added_by: string | null;
};

export type Nickname = {
  id: number;
  room_id: string;
  target_user_id: string;
  setter_user_id: string;
  nickname: string;
  created_at: string;
  updated_at: string;
};

export type ChatSettings = {
  id: number;
  enable_message_deletion: boolean;
  deletion_threshold_minutes: number;
  created_at: string;
  updated_at: string;
};

export type Db = {
  profiles: Profile[];
  rooms: Room[];
  messages: Message[];
  room_members: RoomMember[];
  room_member_nicknames: Nickname[];
  chat_settings: ChatSettings[];
};

export type TableName = keyof Db;

export type AnyRow = Record<string, unknown>;
