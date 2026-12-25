# Decorate my tree

Folder map

```
public/index.html       the real app
public/admin.html       your admin panel  ->  https://YOUR-SITE/admin
public/simulator.html   test version, no database (open it in a browser)
public/img/             all PNG art (avatars, tree colors, store icons, backgrounds, placeholders)
api/                    the server code (Vercel functions)
```

## 1. Commands to paste (one time)

Run these inside this folder. Needs Node 20+.

```bash
npm i -g vercel
npm install
vercel login
vercel link                                   # pick your EXISTING Vercel project

# database (Neon Postgres). Adds DATABASE_URL to the project automatically
vercel integration add neon

# media storage (pictures and videos people hang, plus collectible images)
vercel blob create-store tree-media --access public
vercel storage connect tree-media --auth token --yes
```

Check that the storage connected properly. The list must contain `DATABASE_URL` and `BLOB_READ_WRITE_TOKEN`:

```bash
vercel env ls
```

If `BLOB_READ_WRITE_TOKEN` is missing: Vercel dashboard > your project > Storage > `tree-media` > Projects > update the connection and tick "Add a read-write token env var".

## 2. Secrets (one time)

Replace the three passwords with your own long ones. Never put them in a file.

```bash
openssl rand -hex 32 | vercel env add SESSION_SECRET production
printf 'YOUR-FIRST-PASSWORD'  | vercel env add ADMIN_PW1 production
printf 'YOUR-SECOND-PASSWORD' | vercel env add ADMIN_PW2 production
printf 'YOUR-THIRD-PASSWORD'  | vercel env add ADMIN_PW3 production
```

Windows PowerShell version of one line: `"YOUR-FIRST-PASSWORD" | vercel env add ADMIN_PW1 production`
(for SESSION_SECRET just type any 40+ random characters when asked.)

Optional settings (defaults shown):

```bash
printf '2026-12-31T00:00:00+03:00' | vercel env add UNLOCK_AT production   # when letters open (Baghdad time)
printf '10' | vercel env add MAX_SIGNUPS_PER_IP production                 # accounts per IP per 24 h
```

## 3. Deploy

```bash
vercel --prod
```

Or push to GitHub (`git add . && git commit -m "tree app" && git push`) and Vercel deploys by itself.
The database tables are created automatically on the first visit.

Open `https://YOUR-SITE/admin` and enter the 3 passwords.

## 4. How it behaves

- Letters stay sealed for everyone except their author until `UNLOCK_AT`. The server enforces this, so nobody can read them early by peeking at the network.
- Hung pictures/videos start as "pending". Only the author sees them until you approve them in Admin > Pictures. Other people see the placeholder icon.
- Admin > Letters: search, redact a selection (it becomes block characters, the original is kept for you), clear a letter, or delete the ornament.
- Admin > Users: ban (optionally wipe everything they hung), unban, rename a tree, clear a Telegram link, remove a lock, add coins.
- Admin > Collectibles: upload an image, pick rarity and the tree number. A user earns the card when they leave a message on that tree.
- Spin cooldown (6 h), prizes, coin balance and purchases are all decided on the server.
- Accounts: max 10 per IP per 24 h (hashed IPs). Many phone networks share one IP between many people, so raise `MAX_SIGNUPS_PER_IP` if real users get blocked.
- Wrong-password attempts are rate limited for login, locked trees and admin.

## 5. Replacing the art with your own AI images

Keep the same file names and sizes; the app picks them up immediately.

- `img/avatars/1.png ... 5.png`   the 5 profile pictures (square, 256x256)
- `img/bg-day.png`, `img/bg-night.png`   scene backgrounds, 720x960 (3:4). Keep the ground in the bottom ~20% and leave the middle clear: the tree sits at the horizontal centre with its base about 82% down.
- `img/up-snow|gifts|star|lights|man.png`   store icons (256x256)
- `img/colors/1.png ... 10.png`   tree colour buttons (128x128). The colours themselves are set in `COL` near the top of the script in `index.html`.
- `img/tree-hidden.png`   shown for locked trees with hidden names
- `img/pending.png`   shown to other people while a picture awaits approval
- `img/favicon.png`

The tree and its decorations (star, lights, gifts, snowman) and the snowfall are drawn by code on top of the background, so they keep working with any background you provide.

## 6. Local testing (optional)

```bash
vercel env pull .env.local
vercel dev
```
