const L = require('./_lib'); const { sql, route, HttpError } = L;
const RAR = ['uncommon', 'rare', 'epic', 'legendary'];

module.exports = route(async (req, res) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const b = L.body(req), a = b.action;

  if (a === 'login') {                                   // the 3 passwords live in Vercel env vars ADMIN_PW1..3
    const pw = [process.env.ADMIN_PW1, process.env.ADMIN_PW2, process.env.ADMIN_PW3];
    if (pw.some(p => !p)) throw new HttpError(500, 'Admin passwords are not set on the server (ADMIN_PW1, ADMIN_PW2, ADMIN_PW3).');
    const key = 'af:' + L.ipHash(req);
    if (await L.blocked(key, 5)) throw new HttpError(429, 'Too many attempts. Wait 15 minutes.');
    const got = [b.p1, b.p2, b.p3].map(x => String(x || ''));
    const ok = pw.map((p, i) => L.same(p, got[i])).every(Boolean);      // always compares all three
    if (!ok) { await L.hit(key, 5, 900); throw new HttpError(401, 'Wrong passwords.'); }
    await L.clearRate(key); L.setCookie(req, res, 'adm', L.sign('adm.' + (Date.now() + 12 * 3600e3)), 12 * 3600);
    return res.json({ ok: 1 });
  }
  if (a === 'logout') { L.setCookie(req, res, 'adm', '', 0); return res.json({ ok: 1 }); }
  if (!L.isAdmin(req)) throw new HttpError(401, 'Admin login required.');
  const id = +b.id || 0;

  switch (a) {
    case 'check': return res.json({ ok: 1 });

    case 'stats': {
      const r = (await sql`select (select count(*)::int from users) users, (select count(*)::int from users where banned) banned,
        (select count(*)::int from ornaments where deleted=false) ornaments, (select count(*)::int from ornaments where status='pending' and deleted=false) pending,
        (select count(*)::int from collectibles) collectibles`)[0];
      return res.json(r);
    }

    case 'pending': {
      const rows = await sql`select o.id, o.media_url, o.thumb_url, o.media_type, o.media_size, o.msg, o.tree_id, o.created_at,
          a.id aid, a.username, a.tree_name author_tree, t.tree_name
        from ornaments o join users a on a.id=o.author_id join users t on t.id=o.tree_id
        where o.status='pending' and o.deleted=false order by o.id asc limit 100`;
      return res.json({ items: rows });
    }
    case 'approve': await sql`update ornaments set status='approved' where id=${id}`; return res.json({ ok: 1 });
    case 'reject': {
      const r = await sql`update ornaments set deleted=true, status='rejected' where id=${id} returning author_id`;
      if (b.ban && r[0]) await sql`update users set banned=true, ban_reason='NSFW upload' where id=${r[0].author_id}`;
      return res.json({ ok: 1 });
    }

    case 'letters': {
      const q = L.clean(b.q, 60), tree = /^#?\d+$/.test(q) ? +q.replace('#', '') : null;
      const like = (q && tree === null) ? '%' + q.replace(/[\\%_]/g, m => '\\' + m) + '%' : null;
      const after = +b.after || 2147483647;
      const rows = await sql`select o.id, o.msg, o.msg_orig, o.redacted, o.emoji, o.media_url, o.thumb_url, o.media_type, o.status, o.tree_id, o.created_at,
          a.id aid, a.username, t.tree_name
        from ornaments o join users a on a.id=o.author_id join users t on t.id=o.tree_id
        where o.deleted=false and o.id<${after}
          and (${tree}::int is null or o.tree_id=${tree}::int)
          and (${like}::text is null or o.msg ilike ${like}::text or a.username_lc like lower(${like}::text))
        order by o.id desc limit 40`;
      return res.json({ items: rows, next: rows.length === 40 ? rows[rows.length - 1].id : null });
    }
    case 'redact': {                                   // replace the letter's text (keeps the original for you)
      const msg = L.clean(b.msg, 300);
      await sql`update ornaments set msg_orig=coalesce(msg_orig,msg), msg=${msg}, redacted=true where id=${id}`;
      return res.json({ ok: 1 });
    }
    case 'removeOrnament': await sql`update ornaments set deleted=true where id=${id}`; return res.json({ ok: 1 });

    case 'users': {
      const q = L.clean(b.q, 40), no = /^#?\d+$/.test(q) ? +q.replace('#', '') : null;
      const like = (q && no === null) ? '%' + q.replace(/[\\%_]/g, m => '\\' + m).toLowerCase() + '%' : null;
      const after = +b.after || 0;
      const rows = await sql`select u.id, u.username, u.tree_name, u.tg, u.coins, u.banned, u.ban_reason, u.hide, (u.lock_hash<>'') as locked, u.created_at,
          (select count(*)::int from ornaments o where o.author_id=u.id and o.deleted=false) as hung,
          (select count(*)::int from ornaments o where o.tree_id=u.id and o.deleted=false) as received
        from users u where u.id>${after}
          and (${no}::int is null or u.id=${no}::int)
          and (${like}::text is null or u.username_lc like ${like}::text or lower(u.tree_name) like ${like}::text)
        order by u.id asc limit 40`;
      return res.json({ items: rows, next: rows.length === 40 ? rows[rows.length - 1].id : null });
    }
    case 'ban':
      await sql`update users set banned=true, ban_reason=${L.clean(b.reason, 100) || 'Banned by admin'} where id=${id}`;
      if (b.wipe) await sql`update ornaments set deleted=true where author_id=${id}`;
      return res.json({ ok: 1 });
    case 'unban': await sql`update users set banned=false, ban_reason='' where id=${id}`; return res.json({ ok: 1 });
    case 'editTree': {
      if (b.treeName !== undefined) { const n = L.clean(b.treeName, 30); if (n) await sql`update users set tree_name=${n} where id=${id}`; }
      if (b.clearTg) await sql`update users set tg='' where id=${id}`;
      if (b.removeLock) await sql`update users set lock_hash='', lock_ver=lock_ver+1 where id=${id}`;
      return res.json({ ok: 1 });
    }
    case 'coins': await sql`update users set coins=greatest(0, coins+${Math.max(-100000, Math.min(100000, +b.amount || 0))}) where id=${id}`; return res.json({ ok: 1 });

    case 'collectibles': {
      const rows = await sql`select c.*, t.tree_name from collectibles c left join users t on t.id=c.target_tree order by c.id asc`;
      return res.json({ items: rows });
    }
    case 'collectibleSave': {
      const name = L.clean(b.name, 40), rarity = String(b.rarity), target = +b.targetNo, descr = L.clean(b.descr, 120);
      if (!name || !RAR.includes(rarity)) throw new HttpError(400, 'Name and rarity are required.');
      if (!(await sql`select 1 from users where id=${target}`)[0]) throw new HttpError(400, 'No tree with that number.');
      if (id) {
        if (b.image && !L.blobUrlOk(b.image, '/collectibles/')) throw new HttpError(400, 'Bad image.');
        await sql`update collectibles set name=${name}, rarity=${rarity}, target_tree=${target}, descr=${descr}, image=coalesce(${b.image || null}, image) where id=${id}`;
      } else {
        if (!L.blobUrlOk(b.image, '/collectibles/')) throw new HttpError(400, 'Upload an image first.');
        await sql`insert into collectibles(name,rarity,image,target_tree,descr) values(${name},${rarity},${b.image},${target},${descr})`;
      }
      return res.json({ ok: 1 });
    }
    case 'collectibleDelete': await sql`delete from collectibles where id=${id}`; return res.json({ ok: 1 });
  }
  throw new HttpError(400, 'Unknown action');
});
