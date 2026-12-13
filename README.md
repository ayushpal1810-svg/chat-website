# Chatterbox: real-time chat

A full-stack chat app with accounts, one-to-one messages, group chats, live delivery and online status.

| Layer | Tech |
| --- | --- |
| Frontend | Next.js (App Router), React, plain CSS |
| Backend | Node.js, Express |
| Database | MongoDB with Mongoose |
| Real time | Socket.IO |
| Auth | bcrypt password hashes, JWT in an httpOnly cookie |

## What it does

- Register, log in, log out. Sessions last 7 days.
- One-to-one chats (a pair of users always shares exactly one conversation).
- Group chats with admins: create, add members, remove members, leave.
- Messages are saved to MongoDB first, then pushed live to everyone in the conversation.
- Message history with "load earlier messages" paging.
- Online/offline status, typing indicators, unread badges.
- Reconnects automatically and fetches anything missed while offline.
- Responsive: on phones the chat list and the conversation take turns on screen.

## Run it locally

You need Node.js 18+ and a MongoDB instance (local via Docker, or a free MongoDB Atlas cluster).

```bash
# 1. Database (skip if you use Atlas)
docker compose up -d

# 2. Backend
cd server
cp .env.example .env        # then set JWT_SECRET (see the comment inside)
npm install
npm run dev                 # http://localhost:5000

# 3. Frontend (new terminal)
cd client
cp .env.local.example .env.local
npm install
npm run dev                 # http://localhost:3000
```

Open http://localhost:3000, create two accounts in two different browsers (or one normal and one private window), and start chatting.

## Folder structure

```
chat-app/
├── client/                      Next.js app
│   └── src/
│       ├── app/
│       │   ├── (auth)/          login + register (redirects away if already signed in)
│       │   ├── (main)/chat/     chat list + conversation (redirects to login if signed out)
│       │   └── components/      Navbar, Sidebar, ChatWindow, MessageList, MessageInput, ...
│       ├── context/             AuthContext (who am I), ChatContext (socket + live state)
│       └── lib/                 API client, socket factory, helpers
└── server/
    ├── config/                  env + database connection
    ├── controllers/             request handlers
    ├── middleware/              auth check, error handling
    ├── models/                  User, Conversation, Message (Mongoose)
    ├── routes/                  URL -> controller mapping
    ├── services/                shared logic (sending a message, room helpers)
    ├── sockets/                 Socket.IO auth, presence, typing, sending
    ├── utils/                   tokens, access checks, presence, serializers
    ├── app.js                   Express setup
    └── server.js                HTTP + Socket.IO startup
```

The original plan used PostgreSQL and Prisma. This version uses MongoDB and Mongoose as requested, so `server/prisma/` is replaced by `server/models/`.

## How it fits together

**Data model.** `Conversation` has a `type` (`direct` or `group`) and a list of `members` (user + role). `Message` points at a conversation and a sender. Direct chats store a unique `directKey` built from both user ids, so duplicates are impossible even if two requests race.

**Authentication.** Login and register set an httpOnly cookie containing a signed JWT. JavaScript in the page can never read it, which blocks token theft through XSS. The Socket.IO handshake sends the same cookie, so sockets are authenticated the same way as HTTP requests.

**Authorization.** Every conversation or message route calls `requireMembership` (`server/utils/access.js`) before touching data. Sending over a socket goes through the same check. Only group admins can add or remove other members.

**Sending a message.** The client emits `message:send`. The server validates, checks membership, saves to MongoDB, then broadcasts `message:new` to the conversation's room. The sender gets an acknowledgement, and falls back to the REST endpoint if the socket is down.

## REST API

All routes are under `/api`. Everything except register, login and logout requires the auth cookie.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | `{ username, email, password }` |
| POST | `/auth/login` | `{ email, password }` |
| POST | `/auth/logout` | clear the cookie |
| GET | `/auth/me` | current user |
| GET | `/users?q=` | search other users by username |
| GET | `/conversations` | your conversations |
| POST | `/conversations` | `{ type: 'direct', userId }` or `{ type: 'group', name, memberIds }` |
| POST | `/conversations/:id/members` | `{ userIds }` (group admins) |
| DELETE | `/conversations/:id/members/:userId` | remove a member, or leave (yourself) |
| GET | `/conversations/:id/messages?before=` | history, newest page first, `before` pages back |
| POST | `/conversations/:id/messages` | `{ content }` |

## Socket.IO events

| Direction | Event | Payload |
| --- | --- | --- |
| client → server | `message:send` | `{ conversationId, content }` with an ack callback |
| client → server | `typing` | `{ conversationId, isTyping }` |
| server → client | `message:new` | the saved message |
| server → client | `conversation:new` / `conversation:updated` | the conversation |
| server → client | `conversation:removed` | `{ id }` |
| server → client | `presence:list` / `presence:update` | online user ids / `{ userId, online }` |
| server → client | `typing` | `{ conversationId, userId, username, isTyping }` |

## Deploying

You need three things: a hosted database, the backend, and the frontend.

1. **Database.** Create a free MongoDB Atlas cluster, add a database user, allow your backend's IP (or 0.0.0.0/0 while testing), and copy the connection string.
2. **Backend** on Render, Railway or Fly.io (it needs a long-running server for WebSockets, so serverless platforms won't work).
   - Root directory `server`, build `npm install`, start `npm start`.
   - Set `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET` (32+ random characters), `CLIENT_URL` (your frontend's exact URL, no trailing slash).
3. **Frontend** on Vercel or Netlify.
   - Root directory `client`.
   - Set `NEXT_PUBLIC_API_URL=https://<backend>/api` and `NEXT_PUBLIC_SOCKET_URL=https://<backend>`.

**Cookies across domains.** Browsers increasingly block cookies sent between different sites (for example `myapp.vercel.app` and `myapi.onrender.com`). The reliable fix is to put both on subdomains of one domain you own, such as `app.example.com` and `api.example.com`, then set `COOKIE_DOMAIN=.example.com` and keep `COOKIE_SAMESITE=lax`. If you must use unrelated domains, set `COOKIE_SAMESITE=none` (HTTPS required), but expect some browsers to still block it.

HTTPS and WSS come automatically on these platforms as long as you use the `https://` URLs.

## Before you scale it up

- Presence is kept in server memory, so run one backend instance. For several, add the Socket.IO Redis adapter and move presence to Redis.
- Presence updates are sent to every signed-in user. If you need privacy there, limit them to people who share a conversation.
- There are no automated tests yet. Good first targets: the auth flow and `requireMembership`.
