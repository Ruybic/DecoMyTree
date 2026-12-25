const L = require('./_lib'); const { sql, route, HttpError } = L;
const PAGE = 10;

module.exports = route(async (req, res) => {
  const me = await L.getUser(req);

  if (req.method === 'POST') {                       // unlock a locked tree with its password
    const b = L.body(req); if (b.action !== 'unlock') throw new HttpError(400, 'Unknown action');
    const u = (await sql`select * from users where id=${+b.no} and banned=false`)[0];
    if (!u || !u.lock_hash) throw new HttpError(404, 'Tree not found.');
    const key = 'ul:' + L.ipHash(req) + ':' + u.id;
    if (await L.blocked(key, 10)) throw new HttpError(429, 'Too many wrong attempts. Wait 15 minutes.');
    if (!L.checkPw(String(b.password || ''), u.lock_hash)) { await L.hit(key, 10, 900); throw new HttpError(401, 'Wrong password.'); }
    return res.json({ token: L.unlockToken(u) });
  }

  const q = req.query || {};
  if (q.list) {                                      // people list, oldest tree first
    const after = +q.after || 0, limit = Math.min(+q.limit || 30, 60);
    const rows = await sql`select * from users where banned=false and id>${after} order by id asc limit ${limit}`;
    return res.json({ trees: rows.map(u => L.treePub(u, req, me)), next: rows.length === limit ? rows[rows.length - 1].id : null });
  }

  const u = (await sql`select * from users where id=${+q.no || 0} and banned=false`)[0];
  if (!u) throw new HttpError(404, 'This tree does not exist.');
  const pub = L.treePub(u, req, me);
  if (!pub.open) return res.json({ tree: pub, locked: true });

  const total = (await sql`select count(*)::int as c from ornaments where tree_id=${u.id} and deleted=false`)[0].c;
  const pages = Math.max(1, Math.ceil(total / PAGE)), page = Math.min(Math.max(+q.page || 1, 1), pages);
  const rows = await sql`select o.*, a.id as aid, a.tree_name as a_name, a.lock_hash as a_lock, a.hide as a_hide
    from ornaments o join users a on a.id=o.author_id
    where o.tree_id=${u.id} and o.deleted=false order by o.id asc limit ${PAGE} offset ${(page - 1) * PAGE}`;
  const open = Date.now() >= L.UNLOCK_AT().getTime();
  const ornaments = rows.map(o => {
    const mine = !!me && me.id === o.author_id, msgOpen = open || mine;
    const media = o.media_url ? { type: o.media_type.startsWith('video') ? 'video' : 'image', pending: o.status !== 'approved' } : null;
    if (media && (o.status === 'approved' || mine)) { media.url = o.media_url; media.thumb = o.thumb_url || o.media_url; }
    return { id: o.id, emoji: o.emoji, mine, by: (o.a_lock && o.a_hide) ? 'Tree #' + o.aid : o.a_name,
             msg: msgOpen ? o.msg : null, sealed: !msgOpen, media };
  });
  res.json({ tree: pub, ornaments, page, pages, total });
});
