# The landing page

[getkakite.xyz](https://getkakite.xyz): what Kakite is, and a waitlist. It stands on its own, so it can go online without the app, and the app without it.

| | |
|---|---|
| `public/` | The page itself: plain HTML, CSS and JavaScript, and the films. `app/` holds the scenes on the laptop's screen. |
| `public/demo.html`, `film.js` | [getkakite.xyz/demo](https://getkakite.xyz/demo), the film's own page. The big page opens the same one from "Watch the film". |
| `public/stream.js`, `film.sh` | How the film gets to somebody: in pieces of about 4 seconds from Cloudflare, in the size their line can carry. `film.sh` cuts them and puts them there. |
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

It checks, has the server get this commit from GitHub (so push it first) and build it, switches over and waits until the new one answers. `ship.sh` says what it needs.

The film itself isn't in git, because it's long. Put it in `public/film/` as `<name>.mp4` (1080p) and `<name>-small.mp4` (720p), write the name in `demo.html` as `data-film`, and run `./film.sh`. A new film gets a new name, because browsers keep the old one.

`film.sh` cuts it into pieces twice: light (AV1, four sizes, a quarter of the data, for every browser that can) and as it was (H.264, five sizes up to the film itself, for Safari and older browsers), and puts them on Cloudflare Pages (`kakite-film`, needs `wrangler login`). `pnpm ship` stops when they aren't there. The two whole files go to our own server too: they play when somebody can't reach Cloudflare.

**Why not only from our own server:** it stands in one place. On 1 January 2027 somebody far away got 20 to 460 KB a second from it, up and down, and the film needs 390 all the time, so it stayed black. From Cloudflare the same line got 1,300 to 4,200.
