# Swift Coding Club

[![CI](https://github.com/Puss-M/team-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/Puss-M/team-lab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**写代码，也写研究。**  
The AI & Quant Trading Community at SWUFE — 西南财经大学 AI × 量化交易社区。

The site is built as a research publication: a public journal, a ledger of the
projects we are working on, and an **invite-only lab space** with a member map,
profiles, and internal documents.

---

## Preview

### Home — 研究通讯 / Research Notes

![Home](public/readme-assets/home-banner.png)

### Research — 项目与研究

![Research](public/readme-assets/projects-showcase.png)

### Archive — 内部知识库

![Archive](public/readme-assets/knowledge-base.png)

---

## Design

- **Palette** — paper `#f4f4ef`, ink `#131510`, one signal red `#c2301c`.
  Red is annotated ink: links, access marks, figure callouts, the closing period.
- **Type** — Newsreader (Latin display), Songti / 宋体 (Chinese display),
  Archivo (UI), IBM Plex Mono (data and figure labels).
- **Structure** — masthead, section rail, hairline rules and ledger tables
  instead of cards, glows or stock imagery.
- **Figure 1** is drawn in SVG and computed from its own synthetic series:
  moving averages and crossovers are real math; the caption says it is schematic.
- **The member globe** is `d3-geo` orthographic projection in SVG — no WebGL,
  same paper-and-ink language. Points come from each member's profile; arcs are
  great-circle paths back to the Chengdu base. Drag or arrow keys rotate it.

---

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Home: lead article, research, journal, where-we-are, library, membership |
| `/blog` | Public journal and MDX articles |
| `/join` | How to get an invitation (composes an email to `club@gofintech.cn`) |
| `/internal` | Member map — a d3-geo globe of where members are |
| `/internal/members` | Member directory grouped by cohort |
| `/internal/members/[id]` | Public profile of a visible member |
| `/internal/me` | Edit your own profile (city, bio, links, visibility) |
| `/internal/docs` | Internal library (MDX under `content/private/docs`) |
| `/internal/invites` | Admin: issue/revoke invite codes and QR codes |
| `/internal/signin` · `/internal/signup` | Sign in with email, or sign up with an invite code |

## Membership model

Invite-only, self-hosted accounts — no GitHub organisation token required.

1. The **first** account to register bootstraps the club and becomes `admin`.
2. An admin issues an invite code with a seat count and expiry
   (`/internal/invites`); each code also renders a QR pointing at
   `/internal/signup?code=…`.
3. A new member registers with that code; the seat is consumed atomically.
4. Passwords are stored as `scrypt` hashes; sessions are signed HMAC cookies
   carrying only the member id. Roles and visibility are re-read per request,
   so revoking access is immediate.

Data lives in `var/members.json` behind `src/lib/members/store.ts` — a single
module with atomic writes and a serialised write chain. Swapping it for
Supabase, D1 or Postgres does not touch the pages or server actions.

---

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment

Create `.env.local`:

```bash
SESSION_SECRET=...   # openssl rand -base64 32 — required in production
```

`var/members.json` holds accounts and invites and is git-ignored. It needs a
writable filesystem, so a serverless host must swap the store for a database
first. See `ENV_SETUP.md`.

### Content

- `data/blog/*.mdx` — public journal posts (frontmatter: title, date, summary, authors, tags).
- `content/private/docs/*.mdx` — member documents, rendered only inside `/internal`.

```bash
npm run build   # production build
npm run lint    # eslint
```

---

## Join Us

Membership is by invitation. Ask an existing member, or write to
[club@gofintech.cn](mailto:club@gofintech.cn) — see [/join](https://team.gofintech.cn/join).
