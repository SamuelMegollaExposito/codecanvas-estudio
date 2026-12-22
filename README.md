<div align="center">

# CodeCanvas

**Share code. Preview it live.**

A social network for code snippets and UI components: write HTML/CSS/JS in a Monaco editor, watch it
render in a locked-down sandbox, version every change, and fork anything with one click.

![CI](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=githubactions&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-4-000000?logo=fastify&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16_·_FTS_+_GIN-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?logo=redis&logoColor=white)
![React](https://img.shields.io/badge/React-18_+_Vite-61DAFB?logo=react&logoColor=black)
![License](https://img.shields.io/badge/license-MIT-green)

![Explore gallery](docs/screenshots/explore.png)

</div>

---

## Table of contents

- [Highlights](#highlights)
- [Screenshots](#screenshots)
- [Quick start (one command)](#quick-start-one-command)
- [Demo accounts](#demo-accounts)
- [Architecture](#architecture)
- [Key flows](#key-flows)
- [Database schema](#database-schema)
- [Sandbox security](#sandbox-security)
- [REST API](#rest-api)
- [Local development](#local-development)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Release history](#release-history)

## Highlights

| Area | What you get |
| --- | --- |
| **Explore gallery** | Masonry-like grid of cards with **live, lazily mounted previews** for components and **Shiki-highlighted** code for snippets; language / kind filters, *Latest*, *Trending* and *Following* feeds with infinite scroll (keyset pagination). |
| **Live editor** | Monaco with HTML / CSS / JS tabs (or a single file for snippets), draggable split view, debounced live preview, **Desktop / Tablet / Mobile** viewports and a console panel bridged from the sandbox. `Ctrl/Cmd + S` saves. |
| **Versioning** | Every update stores an immutable `SnippetVersion` snapshot with a commit-like message; browse the history and **restore** any version (restoring creates a new version, history is never rewritten). |
| **Forks (ACID)** | Fork a snippet (from its latest version) or a whole collection, shallow or deep, inside a single database transaction. Forks keep a reference to the original and bump its `forkCount`. |
| **Full-text search** | PostgreSQL `tsvector` + **GIN** index over title, description, tags and code, weighted ranking, prefix matching and trigram fuzzy fallback. Powers the search page and the **Command Palette** (`Ctrl/Cmd + K`). |
| **Social** | JWT auth, public profiles with stats (followers, stars received, language breakdown), follow / unfollow, likes, comments and bookmark collections. |
| **Code utilities** | Copy to clipboard with feedback and **download as a real file** (`.ts`, `.cpp`, `.sql`…, or a standalone `.html` for components). |
| **Performance** | Redis read-through cache for hot snippets, trending feed and language stats with targeted invalidation; Monaco and Shiki grammars are lazy-loaded chunks. |
| **Design** | Dark-first editorial UI (Inter + JetBrains Mono, subtle grid and aurora accents) with an optional light mode. |

## Screenshots

| Snippet detail · live preview · version history | Developer profile · language stats |
| --- | --- |
| ![Snippet detail](docs/screenshots/snippet.png) | ![Profile](docs/screenshots/profile.png) |

| Full-text search | |
| --- | --- |
| ![Search](docs/screenshots/search.png) | |

## Quick start (one command)

Requirements: Docker with Compose v2 (Docker Desktop with the WSL2 backend works out of the box).

```bash
git clone <your-fork-url> codecanvas && cd codecanvas
cp .env.example .env        # optional: every value has a sensible default
docker compose up --build
```

| Service | URL |
| --- | --- |
| Web app | http://localhost:8280 |
| REST API | http://localhost:4200/api (health: `/api/health`) |
| PostgreSQL | `localhost:5442` (user / password / db: `codecanvas`) |
| Redis | `localhost:6392` |

On first start the backend container runs `prisma migrate deploy` and, because `SEED_ON_START=true`,
an **idempotent seed** with demo users, 15 snippets/components, collections, likes, comments and forks.
Host ports are deliberately unusual so CodeCanvas can run next to other local stacks; change them in `.env`.

## Demo accounts

All demo users share the password **`codecanvas123`** (the login page also has a *Use demo account* button).

| Username | Profile |
| --- | --- |
| `demo` | Demo account, owns a fork of *Neon Glow Button* |
| `nova` | Nova Reyes — CSS / motion components |
| `kai` | Kai Tanaka — React & TypeScript |
| `mira` | Mira Okafor — SQL & data |
| `leo` | Leo Varga — C++ & systems |

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React SPA<br/>Vite · Tailwind · TanStack Query"]
        MON["Monaco editor"]
        SBX["Sandboxed iframe<br/>sandbox=allow-scripts + CSP"]
        UI --- MON
        UI -- "srcdoc + postMessage" --- SBX
    end

    subgraph "Docker Compose"
        NGINX["nginx<br/>static assets + /api proxy"]
        subgraph API["Fastify API (Node 22, TypeScript)"]
            R["Routes / controllers<br/>Zod validation"]
            S["Services<br/>business rules · transactions"]
            REPO["Repositories<br/>Prisma + raw SQL (FTS)"]
            R --> S --> REPO
        end
        PG[("PostgreSQL 16<br/>tsvector + GIN · pg_trgm")]
        RD[("Redis 7<br/>read-through cache")]
    end

    UI -- "HTTPS /api (JWT Bearer)" --> NGINX --> R
    REPO --> PG
    S -. "remember() / invalidate" .-> RD
```

The backend follows a layered, clean-architecture style:

- **Routes (controllers)** parse and validate input with **Zod** DTO schemas and never touch the database.
- **Services** hold the business rules (ownership, versioning, forks, cache invalidation) and depend on
  abstractions (`CacheStore`, `PasswordHasher`, `TokenSigner`) injected from a single composition root
  (`backend/src/app.ts`), which makes them easy to test with in-memory adapters.
- **Repositories** encapsulate Prisma queries and the hand-written FTS SQL.
- A **central error handler** maps `AppError` subclasses, `ZodError` and Prisma errors (`P2002` → 409,
  `P2025` → 404) to a consistent `{ error: { code, message, details } }` envelope.

## Key flows

### Forking a snippet (single ACID transaction)

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant API as SnippetService.fork
    participant DB as PostgreSQL
    participant R as Redis

    C->>API: POST /api/snippets/:id/fork
    API->>DB: BEGIN
    API->>DB: SELECT source snippet + latest version
    alt private snippet of another user
        API-->>C: 404 SNIPPET_NOT_FOUND
    end
    API->>DB: INSERT snippet (forkedFromId = source.id, currentVersion = 1)
    API->>DB: INSERT snippet_versions v1 ("Forked from @user/title (vN)")
    API->>DB: UPDATE snippets SET fork_count = fork_count + 1 WHERE id = source.id
    API->>DB: COMMIT
    Note over API,DB: Any failure rolls back every statement:<br/>no orphan fork, no drifting counter
    API->>R: DEL snippet:{sourceId}, feed:trending:*
    API-->>C: 201 forked snippet
```

Collection forks reuse the same method inside an **outer transaction**: a *deep* fork copies every
snippet of the collection (each with its own version 1) and creates the new collection pointing to the
copies; a *shallow* fork only copies the item references. Name clashes resolve to `Name (fork)`,
`Name (fork) 2`, …

### Full-text search

```mermaid
flowchart TD
    Q["GET /api/search?q=glass card&kind=COMPONENT"] --> V["Zod: trim, length, filters"]
    V --> B["buildPrefixTsQuery<br/>'glass:* & card:*'"]
    B --> SQL["SELECT … FROM snippets<br/>WHERE is_public AND (search_vector @@ tsq OR q <% title)"]
    SQL --> GIN[("GIN index on search_vector<br/>GIN trigram index on title")]
    GIN --> RANK["ORDER BY ts_rank_cd(search_vector, tsq, 32)<br/>+ 0.5 · word_similarity(q, title)<br/>+ 0.05 · ln(1 + like_count)"]
    RANK --> RES["Ranked page + viewer state (liked / bookmarked)"]
```

The `search_vector` column is maintained by a `BEFORE INSERT OR UPDATE` trigger, so application code
never has to remember to update it:

| Weight | Source | Dictionary |
| --- | --- | --- |
| **A** | title, tags | `english` + `simple` |
| **B** | description, language, framework | `english` / `simple` |
| **C** | code (HTML + CSS + JS / source, first 100k chars) | `simple` (identifiers are not stemmed) |

Queries are matched against both `to_tsquery('english', …)` and `to_tsquery('simple', …)`, so
`debouncing` finds `debounce` and `useDebounce` still matches the identifier verbatim.

## Database schema

```mermaid
erDiagram
    users ||--o{ snippets : authors
    users ||--o{ follows : "follower / following"
    users ||--o{ likes : gives
    users ||--o{ comments : writes
    users ||--o{ collections : owns
    snippets ||--o{ snippet_versions : "has history"
    snippets ||--o{ likes : receives
    snippets ||--o{ comments : receives
    snippets ||--o{ collection_items : "is bookmarked in"
    snippets |o--o{ snippets : "forked from"
    collections ||--o{ collection_items : contains
    collections |o--o{ collections : "forked from"

    users {
        text id PK
        text username UK
        text email UK
        text password_hash
        text display_name
        text bio
        text avatar_url
        text github_url
        text website_url
    }
    snippets {
        text id PK
        enum kind "SNIPPET | COMPONENT"
        text title
        text description
        text language
        text framework
        text_array tags
        text code
        text html
        text css
        text js
        bool is_public
        int like_count
        int fork_count
        int comment_count
        int view_count
        int current_version
        text author_id FK
        text forked_from_id FK
        tsvector search_vector
    }
    snippet_versions {
        text id PK
        text snippet_id FK
        int version
        text message
        text code
        text html
        text css
        text js
    }
    follows {
        text follower_id PK
        text following_id PK
    }
    likes {
        text user_id PK
        text snippet_id PK
    }
    comments {
        text id PK
        text snippet_id FK
        text author_id FK
        text body
    }
    collections {
        text id PK
        text owner_id FK
        text name
        bool is_public
        text forked_from_id FK
    }
    collection_items {
        text collection_id PK
        text snippet_id PK
        timestamp added_at
    }
```

### Indexes

| Index | Type | Purpose |
| --- | --- | --- |
| `snippets_search_vector_idx` | **GIN** (`tsvector`) | Full-text search over title, description, tags and code |
| `snippets_title_trgm_idx` | **GIN** (`gin_trgm_ops`) | Fuzzy / typo-tolerant title matching (`<%`, `word_similarity`) |
| `snippets (created_at DESC, id)` | B-tree | *Latest* feed with keyset pagination |
| `snippets (like_count DESC, id)` | B-tree | *Trending* feed |
| `snippets (author_id, created_at DESC)` | B-tree | Profile pages and *Following* feed |
| `snippets (language)` | B-tree | Language filter and stats |
| `likes (snippet_id)`, `comments (snippet_id, created_at)` | B-tree | Social lookups per snippet |
| `collection_items (snippet_id)` | B-tree | "Saved in" checks |
| `snippet_versions (snippet_id, version)` | Unique B-tree | Version lookup and integrity |
| `follows (following_id)` | B-tree | Follower lists / counts |
| `users (username)`, `users (email)` | Unique B-tree | Login and profile lookup |

Counters (`like_count`, `fork_count`, `comment_count`) are denormalised and always updated in the same
transaction as the row that changes them, so feeds can sort by popularity without aggregations.

## Sandbox security

User code is untrusted, so previews run under several independent layers:

1. **`<iframe sandbox="allow-scripts">`** — no `allow-same-origin`: the frame gets an *opaque origin* and
   cannot read the app's cookies, `localStorage` (where the JWT lives) or DOM. No forms, popups,
   modals, downloads or top-level navigation.
2. **Content-Security-Policy `<meta>`** inside the generated document: `default-src 'none'`,
   `connect-src 'none'` (no `fetch`/XHR/WebSocket exfiltration), inline scripts/styles only, no frames, forms or
   plugins (images may load over `https:`; fonts from `data:` or Google Fonts).
3. **Breakout-proof document assembly** — `</script` and `</style` sequences in user code are escaped
   so code cannot close its element and inject markup into the wrapper.
4. **Validated console bridge** — `console.*` and runtime errors are forwarded with `postMessage`; the
   parent only accepts messages whose `event.source` is that exact iframe's `contentWindow` and whose
   payload matches the expected shape.
5. **Server-side hygiene** — Zod limits on every field, control-character stripping, tag normalisation,
   `http(s)`-only profile URLs (no `javascript:`), bcrypt password hashing, helmet headers and
   rate-limited auth / comment endpoints.

## REST API

All endpoints are under `/api`. Authenticated routes expect `Authorization: Bearer <jwt>`;
*optional* auth adds viewer state such as `likedByMe` / `bookmarkedByMe`. Lists use cursor pagination
(`?cursor=<id>&limit=12` → `{ items, nextCursor }`).

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | — | Liveness probe |
| `POST` | `/auth/register` | — | Create an account, returns `{ token, user }` |
| `POST` | `/auth/login` | — | Log in with username **or** email |
| `GET` | `/auth/me` | required | Current user |
| `GET` | `/snippets` | optional | Feed: `feed=recent\|trending\|following`, `kind`, `language`, cursor |
| `POST` | `/snippets` | required | Create a snippet / component (version 1) |
| `GET` | `/snippets/:id` | optional | Snippet detail (cached), counts a view |
| `PATCH` | `/snippets/:id` | owner | Update; content changes create a new version |
| `DELETE` | `/snippets/:id` | owner | Delete |
| `GET` | `/snippets/:id/versions` | optional | Version history |
| `GET` | `/snippets/:id/versions/:version` | optional | One version snapshot |
| `POST` | `/snippets/:id/versions/:version/restore` | owner | Restore as a new version |
| `POST` | `/snippets/:id/fork` | required | ACID fork from the latest version |
| `GET` | `/snippets/:id/download` | optional | Download as a file (`.html` bundle for components) |
| `POST` / `DELETE` | `/snippets/:id/like` | required | Like / unlike (idempotent) |
| `GET` | `/snippets/:id/comments` | optional | List comments |
| `POST` | `/snippets/:id/comments` | required | Add a comment (rate limited) |
| `DELETE` | `/comments/:id` | author / snippet owner | Delete a comment |
| `GET` | `/search` | optional | Ranked FTS: `q`, `kind`, `language`, `limit`, `offset` |
| `GET` | `/users/:username` | optional | Public profile with stats and language breakdown |
| `PATCH` | `/users/me` | required | Update display name, bio, avatar and links |
| `POST` / `DELETE` | `/users/:username/follow` | required | Follow / unfollow (idempotent) |
| `GET` | `/users/:username/followers` · `/following` | — | Connections (cursor) |
| `GET` | `/users/:username/snippets` | optional | Author's snippets (cursor) |
| `GET` | `/users/:username/collections` | optional | Author's public collections |
| `GET` | `/me/collections` | required | My collections (`?snippetId=` marks membership) |
| `POST` | `/collections` | required | Create a collection |
| `GET` | `/collections/:id` | optional | Collection with its snippets |
| `PATCH` / `DELETE` | `/collections/:id` | owner | Update / delete |
| `POST` | `/collections/:id/items` | owner | Bookmark a snippet into the collection |
| `DELETE` | `/collections/:id/items/:snippetId` | owner | Remove a bookmark |
| `POST` | `/collections/:id/fork` | required | Fork a collection (`?deep=true` also forks its snippets) in one transaction |
| `GET` | `/meta/languages` | — | Supported languages with public counts (cached) |

Errors always look like `{ "error": { "code": "SNIPPET_NOT_FOUND", "message": "…", "details": … } }`.

## Local development

Everything is developed inside **WSL2 (Ubuntu)** with POSIX paths, bash and LF line endings
(enforced by `.gitattributes`). Node 22+ is recommended.

```bash
# 1. Infrastructure only
docker compose up -d postgres redis

# 2. Backend (http://localhost:4000)
cd backend
cp .env.example .env
npm ci
npx prisma migrate deploy
npm run db:seed            # idempotent; `npm run db:reseed` wipes and reseeds
npm run dev

# 3. Frontend (http://localhost:5173). /api is proxied to http://localhost:4200 by default;
#    set VITE_API_PROXY=http://localhost:4000 to use the backend started with `npm run dev`
cd ../frontend
npm ci
npm run dev
```

Useful scripts (both packages): `npm run lint`, `npm run format`, `npm run format:check`,
`npm run typecheck`, `npm test`, `npm run build`.

## Testing

```bash
# Backend: unit + integration tests (Vitest + Supertest) against a real PostgreSQL.
# TEST_DATABASE_URL points to a separate database; migrations run automatically.
docker compose up -d postgres
cd backend && npm test

# Frontend: component and security unit tests (Vitest + Testing Library + jsdom)
cd frontend && npm test
```

The backend suite covers authentication, CRUD and ownership, versioning and restore, feeds and cursor
pagination, ranked full-text search, likes / comments / follows, cache invalidation and the **fork
rollback guarantee** (a failure injected mid-transaction must leave no partial fork behind).
The frontend suite covers sandbox hardening (permissions, CSP, closing-tag escaping, message validation)
and UI primitives.

**Continuous integration** (`.github/workflows/ci.yml`) runs on every push and pull request:
backend lint → format check → typecheck → tests (with a PostgreSQL service) → build, the same for the
frontend, and finally a `docker compose build` of both images.

## Project structure

```text
codecanvas/
├── docker-compose.yml          # postgres · redis · backend · frontend
├── .github/workflows/ci.yml    # lint, typecheck, tests, builds
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # data model (tsvector + GIN)
│   │   ├── migrations/         # SQL incl. FTS trigger and pg_trgm
│   │   └── seed/               # realistic demo data
│   ├── src/
│   │   ├── app.ts              # composition root
│   │   ├── server.ts           # bootstrap + graceful shutdown
│   │   ├── config/             # env validation (Zod)
│   │   ├── plugins/            # JWT auth decorators
│   │   ├── infrastructure/     # Prisma client, Redis / memory cache
│   │   ├── shared/             # errors, pagination, sanitisation
│   │   └── modules/            # auth · users · snippets · search · social · collections · meta
│   └── tests/                  # unit + integration
└── frontend/
    ├── nginx.conf              # SPA + /api reverse proxy
    └── src/
        ├── pages/              # Explore, Search, Snippet, Editor, Profile, Collection, Auth
        ├── components/         # ui, layout, snippets, editor, profile, collections
        ├── hooks/              # auth, theme, toast, utilities
        └── lib/                # API client, sandbox builder, Shiki highlighter, types
```

## Release history

| Version | Milestone |
| --- | --- |
| `v0.1.0` | Monorepo, `.gitattributes`, Docker Compose, Prisma schema with GIN indexes, migrations, seed, JWT auth |
| `v0.2.0` | Complete REST API: versioning, FTS, collections, social graph, ACID forks, Redis cache, tests |
| `v0.3.0` | React frontend: gallery, live editor, sandbox, command palette, profiles, collections |
| `v1.0.0` | GitHub Actions CI, visual polish, documentation |

## License

[MIT](LICENSE)
