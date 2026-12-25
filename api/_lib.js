// Shared helpers for every API route. Files starting with "_" are NOT exposed as routes by Vercel.
const crypto = require('crypto');
const { neon } = require('@neondatabase/serverless');

const sql = neon(process.env.DATABASE_URL || process.env.POSTGRES_URL || 'postgresql://none');
const SECRET = () => process.env.SESSION_SECRET || 'dev-only-secret-change-me';
const UNLOCK_AT = () => new Date(process.env.UNLOCK_AT || '2026-12-31T00:00:00+03:00'); // when letters open
const MAX_SIGNUPS_PER_IP = () => +(process.env.MAX_SIGNUPS_PER_IP || 10);               // per 24 hours
const DAILY_ORNAMENTS = 3;
const SPIN_COOLDOWN_MS = 6 * 3600e3;
const EMOJI = ['🔴', '⭐', '🔔', '🍬', '❄️', '🧦', '🎀'];
const UPGRADES = { snow: 30, gifts: 40, star: 50, lights: 60, man: 80 };
const PRIZES = [5, 10, 15, 100, 5, 20, 10, 25]; // index 3 is the jackpot (same order as the wheel drawing)
const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'];

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }

let ready;
function ensure() {
  if (!ready) ready = (async () => {
    await sql`create table if not exists users(
      id serial primary key, username text not null, username_lc text not null unique, pass_hash text not null,
      avatar int not null default 1, tree_name text not null, color int not null default 0, tg text not null default '',
      lock_hash text not null default '', lock_ver int not null default 1, hide boolean not null default false,
      coins int not null default 0, upgrades text not null default '', last_spin timestamptz,
      banned boolean not null default false, ban_reason text not null default '', ip_hash text not null default '',
      created_at timestamptz not null default now())`;
    await sql`create table if not exists ornaments(
      id serial primary key, tree_id int not null references users(id) on delete cascade,
      author_id int not null references users(id) on delete cascade, emoji text, media_url text, thumb_url text,
      media_type text, media_size bigint, msg text not null, msg_orig text, redacted boolean not null default false,
      status text not null default 'approved', deleted boolean not null default false, created_at timestamptz not null default now())`;
    await sql`create index if not exists orn_tree on ornaments(tree_id, id)`;
    await sql`create index if not exists orn_author on ornaments(author_id, created_at)`;
    await sql`create table if not exists collectibles(
      id serial primary key, name text not null, rarity text not null, image text not null,
      target_tree int not null, descr text not null default '', created_at timestamptz not null default now())`;
    await sql`create table if not exists rate(k text primary key, n int not null default 0, reset_at timestamptz not null)`;
  })().catch(e => { ready = null; throw e; });
  return ready;
}

// ---------- tiny route wrapper ----------
function route(fn) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const isBlobCallback = req.body && req.body.type === 'blob.upload-completed'; // signed by Vercel Blob itself
      if (req.method === 'POST' && !isBlobCallback && req.headers['x-app'] !== '1') throw new HttpError(403, 'Bad request');
      await ensure();
      await fn(req, res);
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500) console.error(e);
      if (!res.headersSent) res.status(status).json({ error: status >= 500 ? 'Server error. Try again.' : e.message });
    }
  };
}

// ---------- cookies & signing ----------
const hmac = s => crypto.createHmac('sha256', SECRET()).update(s).digest('hex');
const sign = s => s + '.' + hmac(s).slice(0, 40);
function unsign(v) {
  if (!v) return null; const i = v.lastIndexOf('.'); if (i < 0) return null;
  const s = v.slice(0, i), sig = v.slice(i + 1), good = hmac(s).slice(0, 40);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good)) ? s : null;
}
function cookies(req) {
  const o = {}; (req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return o;
}
function setCookie(req, res, name, value, maxAgeSec) {
  const secure = !/^(localhost|127\.)/.test(req.headers.host || '') ? '; Secure' : '';
  const c = `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`;
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', prev ? [].concat(prev, c) : c);
}

// ---------- passwords ----------
function hashPw(pw) { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex'); }
function checkPw(pw, stored) {
  if (!stored) return false; const [salt, h] = stored.split(':'); if (!salt || !h) return false;
  const a = crypto.scryptSync(pw, salt, 32), b = Buffer.from(h, 'hex'); return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const same = (a, b) => { const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest(); return crypto.timingSafeEqual(x, y); };

// ---------- sessions ----------
function startSession(req, res, userId) { setCookie(req, res, 'sid', sign(`${userId}.${Date.now() + 30 * 864e5}`), 30 * 86400); }
async function getUser(req) {
  const v = unsign(cookies(req).sid); if (!v) return null;
  const [id, exp] = v.split('.'); if (+exp < Date.now()) return null;
  const r = await sql`select * from users where id=${+id}`;
  return r[0] && !r[0].banned ? r[0] : null;
}
const isAdmin = req => { const v = unsign(cookies(req).adm); return !!v && v.startsWith('adm.') && +v.slice(4) > Date.now(); };
function ipHash(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  return crypto.createHash('sha256').update(ip + SECRET()).digest('hex').slice(0, 32);
}

// ---------- rate limiting (stored in the database so it works across serverless instances) ----------
async function hit(key, max, windowSec) {
  const reset = new Date(Date.now() + windowSec * 1000).toISOString();
  const r = await sql`insert into rate(k,n,reset_at) values(${key},1,${reset}::timestamptz)
    on conflict(k) do update set
      n = case when rate.reset_at < now() then 1 else rate.n + 1 end,
      reset_at = case when rate.reset_at < now() then ${reset}::timestamptz else rate.reset_at end
    returning n`;
  return r[0].n <= max;
}
async function blocked(key, max) { const r = await sql`select n from rate where k=${key} and reset_at>now()`; return !!r[0] && r[0].n >= max; }
const clearRate = key => sql`delete from rate where k=${key}`;

// ---------- locked tree access tokens ----------
const unlockToken = u => `${u.id}.${hmac('unlock:' + u.id + ':' + u.lock_ver).slice(0, 24)}`;
function unlockedSet(req) { return new Set(String(req.headers['x-unlocks'] || '').split(',').map(t => t.trim()).filter(Boolean)); }
const hasUnlock = (req, u) => !!u.lock_hash && unlockedSet(req).has(unlockToken(u));

// ---------- output shapers ----------
const ups = u => (u.upgrades ? u.upgrades.split(',') : []);
function treePub(u, req, me) {
  const locked = !!u.lock_hash, mine = !!me && me.id === u.id, open = !locked || mine || hasUnlock(req, u);
  const hidden = locked && u.hide && !open;
  return { no: u.id, locked, open, hidden, mine, name: hidden ? null : u.tree_name, avatar: hidden ? null : u.avatar,
           color: u.color, up: ups(u), tg: open ? u.tg : '' };
}
function meOut(u) {
  const left = u.last_spin ? Math.max(0, new Date(u.last_spin).getTime() + SPIN_COOLDOWN_MS - Date.now()) : 0;
  return { id: u.id, username: u.username, no: u.id, treeName: u.tree_name, avatar: u.avatar, color: u.color, tg: u.tg,
           locked: !!u.lock_hash, hide: u.hide, coins: u.coins, up: ups(u), spinLeftMs: left };
}
async function usedToday(userId) {
  const r = await sql`select count(*)::int as c from ornaments where author_id=${userId} and created_at > now() - interval '24 hours'`;
  return r[0].c;
}
const authorLabel = a => (a.lock_hash && a.hide) ? 'Tree #' + a.id : a.tree_name;
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
const blobUrlOk = (u, prefix) => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname.endsWith('.blob.vercel-storage.com') && x.pathname.startsWith(prefix); } catch { return false; } };
const body = req => (req.body && typeof req.body === 'object') ? req.body : {};

module.exports = { sql, ensure, route, HttpError, hashPw, checkPw, same, startSession, getUser, isAdmin, setCookie, sign, unsign, cookies, ipHash,
  hit, blocked, clearRate, unlockToken, hasUnlock, treePub, meOut, usedToday, authorLabel, clean, blobUrlOk, body, ups,
  UNLOCK_AT, MAX_SIGNUPS_PER_IP, DAILY_ORNAMENTS, SPIN_COOLDOWN_MS, EMOJI, UPGRADES, PRIZES, MEDIA_TYPES };
