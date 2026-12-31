# The landing page

[getkakite.xyz](https://getkakite.xyz): what Kakite is, and a waitlist. It stands on its own, so it can go online without the app, and the app without it.

| | |
|---|---|
| `public/` | The page itself: plain HTML, CSS and JavaScript, and the films. `app/` holds the scenes on the laptop's screen. |
| `public/demo.html`, `film.js` | [getkakite.xyz/demo](https://getkakite.xyz/demo), the film's own page. The big page opens the same one from "Watch the film". |
| `src/main.ts` | The server: gives out the page, takes emails, lets people leave. |
| `src/list.ts` | The list, one table in Postgres: an email, when, and if their welcome went out. |
| `src/welcome.ts` | Sends the welcome through Resend. Somebody is saved first, so no trouble there can lose them. |
| `src/letter.tsx` | The welcome email, in React Email. |

## Run it

You need Node 24, pnpm and a Postgres.

```bash
pnpm install
DATABASE_URL=postgres://localhost/kakite pnpm dev
```

It opens on http://127.0.0.1:3492. No email goes out unless `WELCOME=on`.

| Setting | What for |
|---|---|
| `DATABASE_URL` | The list. Needed. |
| `ADDRESS` | Where people open the page. The links in the email start with it. |
| `WELCOME` | `on` sends the welcome. Until then people are saved, and get theirs once it's on. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Who sends it. |
| `WELCOMES_A_DAY` | Stops there and goes on the next day. 80 unless you say so. |

## Check it

```bash
pnpm types && pnpm test
```

The checks run the built server against a real Postgres (`DATABASE_URL`, on this computer only, because they empty its `waitlist` table) and a Resend that only pretends.

## Put it online

```bash
pnpm ship
```

It checks, builds this commit on the server, switches over and waits until the new one answers. `ship.sh` says what it needs.

The film itself isn't in git, because it's long. Put it in `public/film/` as `<name>.mp4` (1080p) and `<name>-small.mp4` (720p, for phones), and write the name in `demo.html` as `data-film`. A new film gets a new name, because browsers keep the old one for a day. `pnpm ship` sends both files along.
