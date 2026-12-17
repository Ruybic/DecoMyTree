# Deco My Tree

```
public/index.html   the app (HTML+CSS+JS in one file)
public/sim.html     test mode, no server: open it directly (tap 🧪 to switch users)
public/admin.html   admin page (3 passwords) -> yourapp.vercel.app/admin
public/images/      your images (file names are case-sensitive)
api/index.js        app backend (one file)      api/admin.js   admin backend (one file)
package.json  vercel.json
```
No build step. Edit the files directly. (If you change game rules, change them in BOTH api/index.js and public/index.html + sim.html, they share the same logic block at the top.)

## Deploy (copy & paste inside the project folder)
```bash
npm i -g vercel
npm install
vercel login
vercel link
vercel env add ADMIN_PASS_1 production
vercel env add ADMIN_PASS_2 production
vercel env add ADMIN_PASS_3 production
vercel env rm ADMIN_KEY production
vercel --prod
```
- Redis is already connected from before. New project? Dashboard -> Storage -> Create -> Upstash Redis, then `vercel --prod` again.
- Do NOT add HASH_SALT if you never set it before (it would invalidate existing passwords).
- Local test with the real API: `vercel env pull .env.local` then `vercel dev`.

## Admin (/admin)
All 3 passwords needed. 8 wrong tries = 15 min lockout per IP.
Images (approve/reject/ban) · Users (coins, XP, collectibles, gold edges, reset password/spin, ban, delete) · Trees (ornaments, hide, remove lock/image, message reveal date, delete) · Channels (registered Telegram channels, no redeploy).

## Images in public/images/
duck.png (included) · icons/ settings, shop, spin, gift, tree, users .png (telegram.png included) · trees/Green.png ... or tree.png ·
ornaments/ sock, candy-cane, cookie, star, bell, gingerbread, snowflake, mitten, bauble, wreath .png · shop/ w-snow, l-warm, l-rgb, g-pack .jpg ·
collectibles/<channel>.jpg (portrait 3:4, fills the card; locked = blacked out with ?) · 44store/ + public/44.html for the sponsored store
