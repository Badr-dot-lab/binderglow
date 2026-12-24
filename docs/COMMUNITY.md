# CardVestra: Community API

`social.mjs` exports `socialRoute(req,env,ctx)`: call after the main worker authenticates and validates request origin. It returns `Response` for `/api/community/*`, or `null` for unrelated paths. Required context: `db`, `u` (authenticated user's ID or undefined), `json`, `fail`, `text`, `all`, `one`, `run`, `b`, `requireUser`, `uid`, `iso`, `throttle`. Apply `0003_social.sql` as the next schema migration and include the module in build/deployment.

## Routes

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/community/users?q=<optional handle text>` | — | `{users:[{id,handle,visibility:'public',ownedCount,isFollowing}]}` (up to 100, excludes self) |
| GET | `/api/community/leaderboard` | — | `{users:[{id,handle,ownedCount,rank}]}` (up to 100 explicitly public profiles, quantity-based count, equal counts share rank) |
| GET | `/api/community/feed?following=true` | — | `{events:[{id,type,handle,targetHandle?,cardName?,createdAt}]}` (optional following-only filter; types `profile_public`, `follow`, `collection_add`) |
| GET | `/api/community/connections` | — | `{following,followers,blocked,grants,sharedWithMe}` arrays of `{id,handle,visibility?}` |
| POST / DELETE | `/api/community/follow/:handle` | — | `{ok:true}` |
| POST / DELETE | `/api/community/share/:handle` | — | `{ok:true}` (explicit viewer grant to own album) |
| POST / DELETE | `/api/community/block/:handle` | — | `{ok:true}` (removes reciprocal follows and grants) |
| GET | `/api/community/threads` | — | `{threads:[{handle,unreadCount,lastMessage:{id,from,to,body,createdAt,readAt}}]}` (up to 100) |
| GET | `/api/community/messages/:handle?before=<ISO date>` | — | `{messages:[{id,from,to,body,createdAt,readAt}],canSend}` (latest 100 chronological; optional exclusive timestamp) |
| POST | `/api/community/messages/:handle` | `{body:string}` (1–2000 characters) | `201 {id}` |
| POST | `/api/community/messages/:handle/read` | — | `{ok:true}`; only marks messages received by caller and matching notifications |
| GET | `/api/community/notifications` | — | `{notifications:[{id,type,handle,createdAt,readAt}],unreadCount}` (types `follow`, `share`, `message`) |
| POST | `/api/community/notifications/read` | `{all:true}` or `{ids:[string…]}` (1–80 IDs) | `{ok:true}` |
| POST | `/api/community/reports` | `{handle,reason,details?}` (reason ≤120 characters; details ≤2000) | `201 {id,status:'pending'}` (duplicate pending report: `200` same ID) |
| GET | `/api/community/reports` | — | `{reports:[{id,handle,reason,details,status,createdAt}]}` (reporter’s own only) |

Only directory, leaderboard and feed allow anonymous visitors. All other endpoints require session authentication. Handle path segments must be URL encoded; messages and reports are plain text. Display user text using textContent / escaped rendering. GET messages returns private history to participants only. Sending requires mutual follows or accepted trade; blocks prevent follow, share, send and thread access, and remove reciprocal follows/grants. Unblocking does not restore relations; previous message history becomes visible again to the participants only. Account deletion cascades social records; moderation retention/review policy and administrator authorization must be decided separately (no unauthenticated queue API). Reports are persisted in the `social_reports` pending queue; no automated external report action occurs.

Directory, leaderboard and feed never discover nonpublic accounts. Exact handle operations accept an explicitly public account or a private handle already known via previous in-app contact (follow, grant, message, accepted trade, or the user's own block). Consequently a private user unknown in the app cannot be discovered/probed even by handle. Public accounts remain publicly accessible to anonymous visitors by design. Feed does not include notes, costs, card photos, trade or chat content; private profile transitions purge old public events and current visibility is checked again on query.

For parent `/api/profiles/:handle` direct profile and collection projection, call `isSocialBlocked(db,one,viewerId,targetId)` before exposing another user. If private and non-owner, require `hasProfileGrant(db,one,ownerId,viewerId)`. Never pass `key_json`, costs, notes, private photos or other personal item fields into the viewer projection. A grant allows the same intentionally restricted collection projection as a public profile, not private account data. Provide an account-export extension for the authenticated user’s social grants, follows, messages, notifications and own reports if required by the privacy policy; never export unrelated participants’ private records.

Database constraints and triggers enforce relationship integrity, prevent direct message insertion without permission, make block revocation atomic, persist trade relationships and generate notifications. Basic user/pair rate limits apply. No external communication, payment, authentication of third-party identities, or admin UI. Moderation queue access and retention, anti-abuse escalation, production load and hosted DB verification remain deployment responsibilities.

## Validation

Syntax check: `node --check social.mjs`. Isolated integration test was run using the actual project’s SQLite D1-compatible adapter with migration applied: 35 API calls and assertions covered private directory exclusions, follow and mutual-message permissions, notification/read behavior, restricted grants and revocation, block enforcement/relationship removal, private report scoping/deduplication, accepted trade eligibility, public collection-feed/leaderboard and private-profile transition. Focused test script at `/tmp/cardvestra-social-qa.mjs`. Hosted Worker/D1 behavior should be verified after integration.
