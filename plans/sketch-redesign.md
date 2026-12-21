# Sketch Design Redesign

Full visual redesign of Digital Tambayan in the **Sketch Design** style
(https://uidesignprompts.com/prompts/sketch-design): "Looks hand-drawn. Feels alive."
Presentation only. No behavior, data flow, API, or schema changes.

## Phases

1. **Foundation (done by the integration owner).** `src/app/globals.css` tokens + `.sketch-*` components, `src/app/layout.tsx` fonts (Caveat + Kalam).
2. **Slices (parallel).** Each slice owns disjoint files. See "Slices".
3. **Join.** Remove legacy classes, `eslint`, `tsc --noEmit`, `next build`.
4. **Preview.** `npm run dev:preview` runs the real app on a mock Supabase. User reviews.
5. **README.** After the user approves the design, rewrite `README.md` in the style of https://github.com/GeneralMalit/herdr-fluid.

## Design contract

### Palette (tokens already defined in `globals.css`)

| Role | Token | Hex |
|---|---|---|
| Canvas | `bg-paper` | `#FAFAF5` (+ noise via `body` / `.paper`) |
| Card surface | `bg-paper-warm` | `#FFF9F0` |
| Ink, borders, hard shadows | `text-pencil` `border-pencil` | `#1C1917` |
| Secondary text | `text-pencil-soft` / `text-graphite` | `#44403C` / `#78716C` |
| Accent, active, destructive | `text-terracotta` `bg-terracotta` | `#C2410C` |
| Marker highlight, "new", unread | `bg-highlight` | `#FEF08A` |
| Marker marks (washes/small marks only) | `bg-sky/20`, `text-sage` | `#2563EB`, `#15803D` |

Do **not** use Tailwind default colors (`stone-*`, `blue-*`, `emerald-*`, `gray-*`, `white`, `black`, `red-*`) in redesigned files. Use tokens, `/NN` opacity of tokens, or `.wash-*`.

### Rules

1. **Paper canvas.** Never pure white/black backgrounds. `body` already carries paper + noise.
2. **Pencil borders.** 2px solid `border-pencil` on cards/buttons/inputs. 1.5px dashed `border-pencil/20..35` for quiet structure, dividers (`.sketch-divider`).
3. **Hard offset shadows only.** `shadow-hard-sm|hard|hard-lg|hard-accent|hard-yellow`. No blur shadows, no `backdrop-blur`, no glass, no gradients (exception: `.sketch-highlight` marker underline).
4. **Wobbly corners.** `rounded-sketch-sm|sketch|sketch-lg` instead of `rounded-xl/2xl/full`. Exceptions: avatars and count badges stay circles.
5. **Color washes, not fills.** Tint with `.wash-yellow|terracotta|sky|sage|graphite` (20-40% alpha). Solid fills only for primary buttons (pencil), danger buttons (terracotta), tags (highlight).
6. **Imperfection with restraint.** `.tilt-left|right|left-sm|right-sm` (<= 0.6deg) on cards, buttons, badges, chat bubbles. **Never** rotate: inputs, textareas, scroll containers, message lists, modal bodies with forms. Hover may straighten/lift (`.sketch-lift`, `.sketch-btn` already do).
7. **Type.** Caveat (`font-hand`) for headings, labels, buttons, nav, timestamps, tags, annotations. Kalam (`font-sans`, default) for body, chat message text, inputs. Caveat renders small: use ~1.15x the size you would use for a sans font; never below 14px. `text-graphite` never below 14px (contrast).
8. **Annotations.** 1-2 per major screen at most: `.sketch-note` (terracotta Caveat, `aria-hidden`, hidden below `md`), e.g. "<- say hi!" next to an empty state. Landing page and empty states only; never on dense lists.
9. **Icons.** Inline SVG, `stroke="currentColor"`, `strokeWidth` 2, round caps/joins, slightly loose shapes. No filled glossy icons.
10. **States.** Hover: lift or straighten + accent shadow. Active: `translate(2px,2px)`. Focus: dashed terracotta outline (global). Disabled: 50% + no shadow. Loading: terracotta/pencil spinner on paper, no blue. Errors: terracotta wash + dashed terracotta border, Caveat message.
11. **Dashboard density.** Chat is data-dense. Keep rows scannable: tilt only the outer chrome and bubbles, keep lists/inputs straight.
12. **Responsive + a11y parity.** Keep every existing breakpoint, drawer, `aria-*`, `title`, id, handler, and keyboard behavior. `prefers-reduced-motion` is handled globally.

### Available building blocks (`@layer components` in `globals.css`)

`.paper` `.sketch-card` `.sketch-card-flat` `.sketch-card-dashed` `.sketch-lift` `.sketch-divider` `.sketch-modal-backdrop` `.sketch-modal`
`.wash-*` `.tilt-*`
`.sketch-btn` + `-primary` `-yellow` `-danger` `-ghost` `-sm` `-icon`
`.sketch-input` `.sketch-label` `.sketch-tag` `.sketch-badge` `.sketch-note` `.sketch-highlight` `.sketch-avatar`
Utilities from `@theme`: `bg-paper(-warm)` `text-pencil(-soft)` `text-graphite` `text-terracotta` `bg-highlight` `text-sky` `text-sage` `shadow-hard-*` `rounded-sketch-*` `font-hand` `custom-scrollbar` `chat-input-scrollbar` `scrollbar-hidden`.
Prefer these over long one-off Tailwind strings. If you need a new shared block, **do not edit `globals.css`**: inline Tailwind in your file and report it in your summary.

## Slices (disjoint file ownership)

| Slice | Owner | Files |
|---|---|---|
| AuthAdmin | task-a | `src/app/page.tsx` (landing + auth entry), `src/components/auth/AuthForm.tsx`, `src/app/auth/setup-username/page.tsx`, `src/components/admin/*.tsx` |
| ChatSurface | task-a | `src/components/Dashboard.tsx` (frame, header, settings modal, password form), `src/components/chat/{ChatBox,ChatInput,MessageItem,TypingIndicator}.tsx` |
| RoomRail | task-b | `src/components/chat/{RoomSidebar,CreateGroupModal,UserProfileModal,ImageCropModal}.tsx` |
| MembersPanel | task-b | `src/components/chat/MembersList.tsx` |
| PreviewHarness | task-b | `src/preview/**`, `scripts/dev-preview.mjs`, `next.config.ts`, `package.json` (scripts only), `.gitignore` (one line) |

Frames vs. insides: `Dashboard.tsx` owns the three-column frame/drawers; the chat components own their insides. Props and exports of every component stay unchanged.

## Preview harness spec

- `npm run dev:preview` -> `scripts/dev-preview.mjs` spawns `next dev -p 3100` with `DESIGN_PREVIEW=1`, `NEXT_PUBLIC_DESIGN_PREVIEW=1`, dummy `NEXT_PUBLIC_SUPABASE_URL`/`ANON_KEY`. It never reads or writes `.env.local` and uses `distDir: .next-preview` so a normal `.next` is untouched. Works on Windows (no `VAR=1 cmd` syntax).
- `next.config.ts`: when `DESIGN_PREVIEW=1`, `turbopack.resolveAlias` maps `@/utils/supabase/client` to `src/preview/mockSupabaseClient.ts`. With the flag off, config is byte-for-byte equivalent in behavior to today. Production build never imports `src/preview`.
- `mockSupabaseClient.ts` exports `supabase` and `createClient` with the same shape the app uses (see surface below), backed by in-memory tables seeded from `src/preview/seed.ts`.
- Surface to cover: `auth.{getSession,getUser,onAuthStateChange,signInWithPassword,signUp,signOut,signInWithOAuth,setSession,updateUser,exchangeCodeForSession}`, `from(table).select/insert/update/delete/upsert` with `eq/neq/in/order/limit/single/maybeSingle/gt/lt`, `rpc(name,args)` for every RPC in `src/lib/*.ts` (`get_user_rooms`, `get_room_members`, `get_member_nicknames`, `get_or_create_personal_chat`, `create_group_chat`, `add/remove_room_admin`, `add/remove_member_from_room`, `update_room_name`, `leave_room`, `clear_room_messages`, `set/delete_member_nickname`, `is_room_member`, `get_user_room_role`, `get_room_display_name`), `channel().on().subscribe()/send()/unsubscribe`, `removeChannel`, `storage.from('avatars').upload/getPublicUrl`.
- Realtime: inserting into `messages`/`rooms`/`room_members`/`room_member_nicknames`/`chat_settings` fires matching `postgres_changes` callbacks so sending a message appears live. Typing broadcast is delivered between subscribers; one scripted fake peer ("Mika") shows a typing indicator ~4s after a room opens.
- Seed: signed-in user **Malit** (global admin) + 8 profiles (mix of null avatars and inline SVG data-URI avatars), 2 DMs, 3 groups (one with photo, one unnamed, one with a very long name), ~35 messages in the main room (own, others, Berto bot, system, long paragraph, one-word, URL), nicknames, roles owner/admin/member, `chat_settings` on.
- `?as=` query switch, persisted in `sessionStorage`: `admin` (default), `member` (non-admin), `guest` (signed out -> landing/auth screen). No login required for `admin`/`member`.
- AI route (`/api/ai/respond`) is out of scope: Berto failing back to its placeholder reply is fine.

## Verification

- Per slice: `npx eslint <owned files>` only. No full builds mid-flight.
- Join (owner): `npx eslint src`, `npx tsc --noEmit`, `npm run build`.
- Visual: preview instance on `http://localhost:3100` (`?as=admin|member|guest`), checked at desktop and ~390px mobile widths.

## Out of scope

Behavior, routes, schema, services, hooks, `uiStrings.ts`, `botManifest.ts`, GitHub OAuth (see `todo.md`).
