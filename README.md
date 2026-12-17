# Deco My Tree

```
public/index.html   production app        public/sim.html   full test mode (no server)
public/app.js       shared UI             public/core.js    shared game logic (server + sim)
public/api.js       prod backend client   public/api-sim.js simulation backend
public/style.css    api/index.js          Vercel function (Upstash Redis)
public/images/...   YOUR images (see below)
```

## Test locally (no setup)
Open `public/sim.html` (or `npx serve public` then `/sim.html`). Tap 🧪 to switch user, add users
(registered / unregistered channel, locked tree), +coins, approve images, reset.
Sim users: Mimi, Ziad, Noor, Omar, Lina (password `test1234`; Lina's tree lock = `secret123`).

## Deploy on Vercel
```bash
npm i -g vercel
npm install
vercel login
vercel link
# Database: Dashboard -> your project -> Storage -> Create -> Upstash Redis (free). Or:
vercel integration add upstash
vercel env pull .env.local          # pulls KV_REST_API_URL / KV_REST_API_TOKEN
vercel env add HASH_SALT            # any long random string (set once, never change)
vercel env add ADMIN_KEY            # secret for approving uploaded images
vercel dev                          # local test with the real API
vercel --prod
```
Approve a user's uploaded ornament images:
```bash
curl -X POST https://YOURAPP.vercel.app/api -H 'content-type: application/json' \
 -d '{"a":"approve","d":{"owner":"USERNAME","key":"YOUR_ADMIN_KEY"}}'
```
Users / sessions / trees live in Redis as `u:<name>` and `s:<token>` (view them in the Upstash data browser).

## Registered channels
Edit `K.REG` at the top of `public/core.js`: `t.me/<name>` -> collectible name. Redeploy.

## Images (all optional; emoji show until you add them)
- `images/duck.png` (included) · `images/icons/` settings, shop, spin, gift, tree, users, telegram `.png`
- `images/ornaments/` sock, candy-cane, cookie, star, bell, gingerbread, snowflake, mitten, bauble, wreath `.png`
- `images/shop/` l-warm, l-rgb, w-snow, w-spring, g-pack `.jpg`
- `images/collectibles/<channel>.jpg` e.g. mimi_study.jpg, class2027.jpg
- `images/44store/` your product jpgs, plus `public/44.html` for the sponsored store
