# Digital Tambayan

<p>
  <img src="docs/assets/banner.png" alt="Digital Tambayan: a hand-drawn real-time community chat with rooms, DMs, private nicknames, and an AI companion" width="100%">
</p>

<p>
  <img src="https://img.shields.io/badge/version-1.0.1-c2410c?style=flat-square" alt="version 1.0.1">
  <img src="https://img.shields.io/badge/Next.js-16-1c1917?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-087EA4?style=flat-square&logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20Realtime-3FCF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/Tailwind-4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind 4">
  <img src="https://img.shields.io/badge/Gemini-gemma--3--27b--it-4285F4?style=flat-square&logo=google&logoColor=white" alt="Gemini gemma-3-27b-it">
  <img src="https://img.shields.io/badge/design-Sketch-fef08a?style=flat-square&labelColor=1c1917" alt="Sketch Design">
  <img src="https://img.shields.io/badge/license-MIT-4c1?style=flat-square" alt="MIT license">
</p>

**Digital Tambayan** is a real-time community chat app built around the Filipino *tambayan*: the shared spot where people hang out, catch up, and build inside jokes. It has DMs and group chats, role-aware room management, private per-user nicknames, profile and group photos, an admin dashboard, and a mention-triggered AI companion named **Berto**. The whole interface is drawn in a **Sketch Design** style: paper canvas, pencil borders, hard offset shadows, and handwriting fonts.

Use one place to talk, moderate, and hang out. Do not give up the details that bigger platforms get right.

> A message board is a place to post. **A tambayan is a place to hang out.**

<p align="center">
  <img src="docs/assets/dashboard.png" alt="Digital Tambayan dashboard: room list on the left, the General group chat in the middle with a Berto bot reply, and the message input below" width="96%">
</p>

<p align="center"><sub>The dashboard. Rooms and DMs on the left, the live conversation on the right. Berto answers in blue. Your own messages are highlighter yellow.</sub></p>

---

## Purpose

Most chat starter projects stop at "send and receive messages." Digital Tambayan solves the next layer:

- who a person is to *you*, not only what they call themselves;
- who can do what in a room, and who can do what everywhere;
- how to keep email private while still allowing username sign-in;
- how a bot can join a conversation without leaking context or keys;
- how every part of the screen stays in sync without a refresh.

This is an exercise in architectural parity. It adapts the features of enterprise-quality real-time chat to a small, open-source stack without giving up reliability.

### Core principles

1. **Identity is personal.** Each member can give private nicknames to others in each room. A nickname is scoped by room, target, and setter. Nobody else sees it.
2. **Roles are explicit.** Global admins, room owners, room admins, and members have separate capabilities. Personal chats have no admin concept.
3. **Secrets stay on the server.** The browser uses the anon key and RLS. The service-role key, the Gemini key, and the username-to-email lookup stay behind API routes.
4. **Everything is live.** Messages, room list, members, nicknames, photos, settings, and typing state sync over Supabase Realtime.
5. **It should look made by a person.** The interface is deliberately imperfect: slightly wobbly borders, paper texture, handwriting type, and margin notes. Data-dense screens (lists, inputs, admin tables) stay straight and scannable.

---

## What is inside?

Digital Tambayan is a single Next.js app. The browser talks to Supabase directly under RLS. A small set of server-only routes holds the secrets.

<p align="center">
  <img src="docs/assets/stack.png" alt="Digital Tambayan architecture: the Next.js browser app, the server-only API routes, Supabase, and Gemini" width="96%">
</p>

| Layer | Function | Location |
|---|---|---|
| **App shell** | Auth gate, landing page, dashboard entry, root layout, fonts, version footer | `src/app/` |
| **UI components** | Dashboard orchestrator, chat, sidebar, members panel, modals, admin panels, auth form | `src/components/` |
| **Hooks** | Message history with realtime sync, typing broadcast and state | `src/hooks/` |
| **Services** | Auth flows, chat and realtime subscriptions, admin operations, image processing and upload, AI route wrapper | `src/lib/` |
| **API routes** | Username sign-in, membership-checked AI proxy, admin user deletion | `src/app/api/` |
| **Supabase clients** | Browser singleton (anon key) and server service-role client | `src/utils/supabase/` |
| **Database** | Schema, RPC functions, RLS, security hardening | `supabase/migrations/` |
| **Design preview** | In-memory fake Supabase so the real UI runs with no backend and no login | `src/preview/`, `scripts/dev-preview.mjs` |

---

## Features

### 1. Chat rooms and DMs

- **Personal chats (DMs).** Created from user search or from a profile modal. The room is marked `is_personal = true`. Both people are equal participants, with no room admin controls.
- **Group chats.** Created with an optional name and selected members. Roles are `owner`, `admin`, and `member`. The owner can delete the room. Admins and owners add and remove members and manage admin status. Any member can rename the room.
- **Live message stream.** Messages arrive from Supabase Realtime. The UI adds a temporary optimistic message before the database confirms it.
- **Unread tracking.** The sidebar highlights rooms with newer messages than you have read. Read state lives in `localStorage` as `chat_last_read`. Your own messages never mark a room unread.
- **Typing indicator.** A Realtime broadcast channel per room (`typing:{roomId}`) carries `typing_start` and `typing_stop`. A 3-second idle timeout clears stale state.
- **Message deletion.** Users delete their own messages when deletion is enabled in `chat_settings` and the message is inside the configured age threshold. Admins can clear a room's history through the `clear_room_messages` RPC.

### 2. Private nicknames

- Nicknames are scoped by **room**, **target user**, and **setter user**. They are not global and are not visible to other members.
- They appear in chat messages, personal chat display names, and the context sent to the AI.
- Changes sync live through `room_member_nicknames` subscriptions.

### 3. Photos

- A custom crop modal (`ImageCropModal`) offers drag-to-position, a zoom slider, and a circular preview.
- The upload pipeline crops to a circle, normalizes to a `200x200` JPEG, uploads to the Supabase Storage `avatars` bucket, and saves the public URL to `profiles.avatar_url` or `rooms.photo_url`.
- Photo updates propagate live through room and profile subscriptions.

### 4. Berto, the AI companion

- **Trigger:** `@Berto` in a message.
- **Model:** `gemma-3-27b-it` through the Gemini API.
- **Context:** the last 10 messages, formatted with the triggering user's nicknames.
- **Cooldown:** 10 seconds per browser session.
- **Route:** `POST /api/ai/respond` checks the bearer token and the caller's room membership before it calls Gemini. The key never reaches the browser.
- **Failure mode:** when rate-limited or failing, the app falls back to a placeholder reply.

### 5. Admin dashboard

Open Settings and choose **Admin Dashboard** (global admins only).

- **Rooms.** Create rooms, clear messages, delete group chats.
- **Users.** Delete users through the secure admin route. Self-deletion is blocked.
- **Settings.** Turn message deletion on or off and set the threshold (5 minutes to 1 week). Changes arrive live through a `chat_settings` subscription.

### 6. Authentication and identity

- Sign-up captures `email`, `password`, and `username`. Sign-in accepts either email or username.
- Username sign-in calls `POST /api/auth/sign-in`, which resolves the username through `public.lookup_email_for_username` (service-role only).
- **GitHub OAuth** is wired through Supabase Auth. First-time GitHub users receive a temporary `pending_*` username and finish at `/auth/setup-username`. The provider setup is still in progress (see [Known limitations](#known-limitations)).
- Profiles live in `public.profiles` (`id`, `username`, `avatar_url`, `is_admin`, `updated_at`). Email is not stored in public profile data.

### 7. Sketch Design

The interface follows the [Sketch Design](https://uidesignprompts.com/prompts/sketch-design) system: *looks hand-drawn, feels alive.*

<table>
  <tr>
    <td width="50%"><img src="docs/assets/landing.png" alt="Landing page with a hand-drawn headline, sign-in card, and a tilted chat preview with margin notes"></td>
    <td width="50%"><img src="docs/assets/members.png" alt="Group chat panel with group name, nicknames, group photo, member rows with role tags, and add, leave, and delete actions"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Landing.</b> Tilted preview card, highlighter tag, and margin annotations.</sub></td>
    <td align="center"><sub><b>Group panel.</b> Role tags, nickname editor, and photo block.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/create-group.png" alt="Create group chat modal with a name field, a member search, and a checkbox list"></td>
    <td width="50%"><img src="docs/assets/admin.png" alt="Admin dashboard modal with Rooms, Users, and Settings tabs and a list of rooms with Clear Messages buttons"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Create group.</b> Sketch modal, pencil checkboxes, dashed lists.</sub></td>
    <td align="center"><sub><b>Admin.</b> Straight, scannable rows inside a sketch frame.</sub></td>
  </tr>
</table>

| Element | Rule |
|---|---|
| **Canvas** | Paper `#FAFAF5` with a fine grain. Cards on `#FFF9F0`. |
| **Ink** | Pencil `#1C1917` for text, borders, and shadows. Graphite `#78716C` for secondary text. |
| **Accent** | Terracotta `#C2410C` for active, destructive, and unread. Highlighter `#FEF08A` for "yours" and "new". |
| **Borders and shadows** | 2px pencil borders, wobbly corners, hard offset shadows only. No blur, no glass, no gradients. |
| **Washes** | Color at 20-40% opacity (yellow, sky for the bot, sage, terracotta) instead of solid fills. |
| **Type** | **Caveat** for headings, labels, buttons, and timestamps. **Kalam** for body text, messages, and inputs. |
| **Imperfection** | Cards, buttons, badges, and bubbles tilt by 0.25-0.6 degrees. Inputs, lists, and scroll areas never rotate. |
| **Margin notes** | One or two per screen at most (landing, empty states). Hidden on small screens and hidden from screen readers. |

The tokens and `.sketch-*` building blocks live in `src/app/globals.css`. The full contract is in [`plans/sketch-redesign.md`](plans/sketch-redesign.md).

---

## Installation

### Prerequisites

- Node.js 18+ (Node 20+ recommended) and npm
- A [Supabase](https://supabase.com/) project
- A Gemini API key (only for Berto)

### Option A: Run against Supabase

```bash
# 1. Install dependencies
npm install

# 2. Create .env.local (see "Environment variables" below)

# 3. Apply the database migrations
npx supabase db push

# 4. Start the dev server
npm run dev
```

Open `http://localhost:3000`.

If you are not linked to a Supabase project yet:

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

#### Environment variables

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# Server-only
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
GEMINI_API_KEY=your_gemini_api_key

# Optional fallback (not recommended)
NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_api_key
```

| Variable | Required | Scope | Used for |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Client + server | Supabase client initialization |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Client + server | User-authenticated database access |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes, for full features | Server only | Username lookup, admin operations |
| `GEMINI_API_KEY` | Yes, for AI | Server only | AI generation route |
| `NEXT_PUBLIC_GEMINI_API_KEY` | Optional | Public | Legacy fallback if the server key is missing |

> **Note:** without `SUPABASE_SERVICE_ROLE_KEY`, username sign-in is unavailable and the admin server routes fail.

#### Migrations

Applied in order:

1. `supabase/migrations/00000_initial_schema.sql`
2. `supabase/migrations/20260224_chat_room_improvements.sql`
3. `supabase/migrations/20260228_nickname_system.sql`
4. `supabase/migrations/20260301_finalize_photo_sync.sql`
5. `supabase/migrations/20260304_security_hardening.sql`
6. `supabase/migrations/20260304_security_hardening_followup.sql`

#### Storage bucket (required for photos)

The app expects a public `avatars` bucket. In the Supabase SQL Editor:

```sql
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "Avatar objects are publicly readable"
on storage.objects
for select
using (bucket_id = 'avatars');

create policy "Authenticated users can manage avatar objects"
on storage.objects
for all
to authenticated
using (bucket_id = 'avatars')
with check (bucket_id = 'avatars');
```

> These policies are intentionally broad for development. Tighten them before production.

#### Make yourself an admin

`is_admin` is profile-driven. Promote a user manually:

```sql
update public.profiles
set is_admin = true
where username = 'your_username';
```

#### GitHub OAuth (optional)

In GitHub Developer Settings, create an OAuth App:

```text
Homepage URL: http://127.0.0.1:3000
Authorization callback URL: https://<project-ref>.supabase.co/auth/v1/callback
```

For local Supabase CLI auth, use `http://localhost:54321/auth/v1/callback`.

Then, in Supabase Dashboard > Authentication > Providers > GitHub:

1. Enable GitHub and paste the Client ID and Client Secret.
2. Add the app callback URLs to the allowed redirects:

```text
http://127.0.0.1:3000/auth/callback
http://localhost:3000/auth/callback
https://your-domain.example/auth/callback
```

### Option B: Design preview (no Supabase, no login)

The preview runs the **real app** on an in-memory fake Supabase. It needs no credentials, never reads `.env.local`, and builds into its own `.next-preview/` folder, so a normal `.next/` is untouched.

```bash
npm run dev:preview
```

Open `http://localhost:3100`.

| URL | What you see |
|---|---|
| `/` or `/?as=admin` | The dashboard as a global admin |
| `/?as=member` | The dashboard as a regular member (no admin features) |
| `/?as=guest` | The signed-out landing and sign-in page |

The role is remembered for the browser session (`sessionStorage`). The seed has 8 profiles, 2 DMs, 4 group chats (one with a photo, one unnamed, one with a very long name), a seeded conversation that includes Berto and system messages, private nicknames, and all three room roles. Sending a message appears live, and one fake peer shows a typing indicator shortly after a room opens.

> **Limits:** state resets on a full reload. The AI route is not shimmed, so Berto shows his fallback reply. The preview exists to review the interface, not the backend.

### Scripts

```bash
npm run dev          # local development server
npm run dev:preview  # design preview on a fake Supabase (port 3100)
npm run build        # production build
npm run start        # run the built app
npm run lint         # ESLint
```

---

## Security model

- **Client (untrusted).** Uses the anon key and reads or writes only what RLS allows.
- **Server routes (trusted app logic).** Resolve usernames to emails, verify the bearer token and enforce membership or admin checks, call Gemini with the server key, and call the Supabase Admin API for user deletion.
- **Database (source of truth).** RLS policies enforce membership and admin constraints. A private schema holds the login mapping.

What is protected:

- `private.user_login_emails` is not browser-readable.
- `profiles.is_admin` self-escalation is blocked by a trigger.
- `rooms`, `room_members`, and `messages` are membership-scoped by RLS.
- `chat_settings` writes are global-admin scoped.
- Username login lookup, the Gemini proxy, and auth user deletion are behind server routes.

> **Caveat:** the message deletion time limit is enforced in the UI. The database policy lets users delete their own messages regardless of age unless you add stricter SQL.

### Data flow examples

- **Send a message:** UI inserts into `messages`, Realtime fans out to all room members.
- **Ask Berto:** mention detected, context built, `/api/ai/respond` checks membership, Gemini replies, the bot message is inserted.
- **Sign in by username:** `/api/auth/sign-in` looks up the email privately, calls `signInWithPassword`, and returns the session.

---

## API routes

| Method | Route | Auth required | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/sign-in` | Credentials, no bearer token | Sign in with email or username |
| `POST` | `/api/ai/respond` | `Authorization: Bearer <access_token>` | Membership-validated AI response |
| `DELETE` | `/api/admin/users/[userId]` | Bearer token, requester is a global admin | Delete an auth user securely |

---

## Realtime topology

Subscription categories: room message stream, room membership changes, room list updates for the current user, room deletion, room and profile photo updates, nickname updates, global chat settings, and typing broadcasts.

| Channel | Carries |
|---|---|
| `room:{roomId}` | Messages for a room |
| `user_rooms:{userId}` | Room list changes |
| `user_messages:{...}` / `user_messages_delete:{...}` | Sidebar previews and deletions |
| `room_members:{roomId}` | Membership changes |
| `room_nicknames:{roomId}:{setterUserId}` | Private nickname updates |
| `typing:{roomId}` | `typing_start` / `typing_stop` broadcasts |
| `chat_settings_changes` | Global deletion settings |

---

## Schema and RPC reference

### Core tables

| Table | Purpose |
|---|---|
| `public.profiles` | User profile and app role (`is_admin`) |
| `public.rooms` | Group and personal chat containers |
| `public.room_members` | Membership and room role (`owner` / `admin` / `member`) |
| `public.messages` | Message stream (`is_bot`, `is_system`) |
| `public.chat_settings` | Global message deletion behavior |
| `public.room_member_nicknames` | Room-scoped private nicknames |
| `private.user_login_emails` | Server-side username-to-email lookup |

### Key RPC functions

| Function | Purpose |
|---|---|
| `get_user_rooms(p_user_id)` | Room list with metadata for the sidebar |
| `get_or_create_personal_chat(p_user1_id, p_user2_id)` | Idempotent DM creation |
| `create_group_chat(p_name, p_creator_id, p_member_ids)` | Group room creation |
| `leave_room(p_room_id, p_user_id)` | Leave with auto-promotion and cleanup |
| `get_room_display_name(p_room_id, p_current_user_id)` | Computed display name with DM and nickname behavior |
| `get_room_members(room_id)` | Member list with profile fields |
| `add_room_admin(...)` / `remove_room_admin(...)` | Promote or demote |
| `add_member_to_room(...)` / `remove_member_from_room(...)` | Membership changes |
| `update_room_name(...)` | Rename a room |
| `clear_room_messages(p_room_id)` | Moderation clear-history |
| `get_member_nicknames(...)` | Nicknames set by the current user |
| `set_member_nickname(...)` / `delete_member_nickname(...)` | Nickname mutation |
| `lookup_email_for_username(p_username)` | Service-role-only login lookup |
| `user_is_room_member(...)`, `user_has_room_role(...)` | Security-definer helpers for RLS |

### Permission matrix (group chats)

| Action | Member | Admin | Owner |
|---|---|---|---|
| Add or remove members | No | Yes | Yes |
| Add or remove admins | No | Yes | Yes |
| Change room name | Yes | Yes | Yes |
| Leave room | Yes | Yes | Yes |
| Delete room | No | No | Yes |

The last admin cannot be removed or demoted. When the last admin leaves, the longest-standing member is promoted.

---

## What changed in the Sketch redesign?

The redesign is presentation only. Routes, schema, services, hooks, props, and behavior are unchanged.

| Area | Change |
|---|---|
| `src/app/globals.css` | Sketch tokens (palette, hard shadows, wobbly radii), paper grain, and the `.sketch-*`, `.wash-*`, `.tilt-*` building blocks. Legacy glass and glow classes removed. |
| `src/app/layout.tsx` | Caveat and Kalam through `next/font`. Footer restyled. |
| `src/app/page.tsx`, `components/auth/` | New landing page with a tilted chat preview and margin notes. Sign-in card with sketch inputs and buttons. |
| `src/components/Dashboard.tsx` | Paper frame, dashed dividers, sketch header chips, settings modal, loading and error states. |
| `src/components/chat/*` | Bubbles as sketch cards (yellow wash for you, sky wash for Berto, dashed lines for system messages), restyled sidebar, modals, crop tool, and members panel. |
| `src/components/admin/` | Dashed tab strip, flat list cards, hand-drawn toggle, terracotta danger actions. |
| `src/components/chat/MembersList.tsx` | The native `confirm()` for leave, remove, and delete is now an in-app sketch dialog. |
| `src/lib/errors.ts` | One shared `getErrorMessage` helper in place of five copies. |
| `src/preview/`, `scripts/`, `next.config.ts` | Preview harness: Turbopack alias to a mock Supabase client, active only when `DESIGN_PREVIEW=1`. |

---

## Configuration and data locations

| Item | Location |
|---|---|
| Secrets and keys | `.env.local` (git-ignored) |
| App version (single source of truth) | `package.json#version`, shown in the footer via `src/lib/appMeta.ts` |
| Unread read-state | Browser `localStorage` key `chat_last_read` |
| AI cooldown | Browser session storage |
| Avatars and group photos | Supabase Storage bucket `avatars` |
| Design tokens | `src/app/globals.css` |
| Design contract | `plans/sketch-redesign.md` |
| Feature plans | `plans/*.md` |
| Preview role | Browser `sessionStorage` key `tambayan-preview-role` |

---

## Repository layout

```text
DigitalTambayan/
├─ src/
│  ├─ app/
│  │  ├─ api/
│  │  │  ├─ admin/users/[userId]/route.ts   # admin-only auth user deletion
│  │  │  ├─ ai/respond/route.ts             # secure Gemini proxy
│  │  │  └─ auth/sign-in/route.ts           # email or username sign-in
│  │  ├─ auth/                              # OAuth callback, setup-username
│  │  ├─ globals.css                        # Sketch Design tokens and components
│  │  ├─ layout.tsx                         # root layout, fonts, version footer
│  │  └─ page.tsx                           # landing, auth gate, dashboard entry
│  ├─ components/
│  │  ├─ auth/                              # sign-in / sign-up form
│  │  ├─ chat/                              # chat, sidebar, members panel, modals, crop tool
│  │  ├─ admin/                             # rooms, users, settings panels
│  │  └─ Dashboard.tsx                      # main orchestrator
│  ├─ hooks/                                # useChat, useTypingIndicator
│  ├─ lib/                                  # auth, chat, admin, storage, ai services
│  ├─ config/                               # UI strings, bot manifest
│  ├─ preview/                              # fake Supabase for the design preview
│  ├─ types/                                # database types
│  └─ utils/supabase/                       # browser client, service-role client
├─ supabase/
│  └─ migrations/                           # schema, RPC, RLS evolution
├─ docs/
│  └─ assets/                               # README banner, diagram, screenshots
├─ plans/                                   # feature plans and the Sketch redesign contract
├─ scripts/
│  └─ dev-preview.mjs                       # starts the design preview on port 3100
├─ next.config.ts                           # preview alias (only when DESIGN_PREVIEW=1)
├─ tsconfig.preview.json                    # types for the preview build folder
├─ LICENSE                                  # MIT
└─ README.md
```

---

## Operations

### Deployment checklist

1. Set all required environment variables on your host.
2. Confirm all migrations are applied (`npx supabase db push`).
3. Make sure the `avatars` bucket exists and its policies are configured.
4. Create at least one admin account (`profiles.is_admin = true`).
5. Verify the API routes: username login works, the AI route validates membership, and admin user deletion works for admins only.
6. Run `npm run build`.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Missing Supabase admin environment variables` | `SUPABASE_SERVICE_ROLE_KEY` is missing | Set it and restart. Username login and admin tasks need it. |
| Username login says invalid credentials for a valid user | The lookup table is empty or out of sync | Check `private.user_login_emails` for the matching row. Re-run the hardening migrations and verify the triggers. |
| `500` or `403` on messages or membership reads | A security migration is missing or a policy mismatches | Apply both `20260304_security_hardening*.sql` files. |
| Photos fail to upload or show | `avatars` bucket or storage policies are missing | Run the bucket SQL above and make sure the bucket is public. |
| AI route returns unauthorized or forbidden | Missing bearer token, not a room member, or no Gemini key | Check the session, the room membership, and `GEMINI_API_KEY`. |
| Fonts look wrong in the preview after editing `layout.tsx` | Turbopack dev cache is stale | Stop the preview, delete `.next-preview/`, and start it again. |

---

## Known limitations

- There is no automated test suite yet.
- GitHub OAuth is not finished. Supabase still needs the provider configured and the `pending_*` username flow verified (see `todo.md`).
- The AI cooldown is client-session based and can be bypassed by a determined client.
- The message deletion time window is enforced in the UI. Database-level time limits are not strict yet.
- The example storage policy is broad and should be tightened for production.
- `npm run lint` reports existing `no-explicit-any` and `react-hooks` findings. `tsc --noEmit` and `next build` pass.
- The sidebar keeps a fixed width, so very narrow screens are cramped.

---

## License and credits

- **Digital Tambayan** is released under the [MIT License](LICENSE). Copyright (c) 2026 General Malit.
- **Sketch Design** is a style from [UI Design Prompts](https://uidesignprompts.com/prompts/sketch-design). Their brief and palette guided the redesign.
- **Caveat** and **Kalam** are open-source fonts by their authors, served through Google Fonts and `next/font`.
- Built on [Next.js](https://nextjs.org/), [React](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/), [Supabase](https://supabase.com/), and Google's Gemini API.

Issues and improvements are welcome in this repository.
