const L = require('./_lib'); const { sql, route, HttpError } = L;

module.exports = route(async (req, res) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const me = await L.getUser(req); if (!me) throw new HttpError(401, 'Create an account or log in first.');
  const b = L.body(req);
  const t = (await sql`select * from users where id=${+b.treeNo} and banned=false`)[0];
  if (!t) throw new HttpError(404, 'This tree does not exist.');
  if (t.lock_hash && t.id !== me.id && !L.hasUnlock(req, t)) throw new HttpError(403, 'This tree is locked.');

  const msg = L.clean(b.msg, 300);
  if (!msg) throw new HttpError(400, 'Write a message first. Every ornament needs one.');
  if (await L.usedToday(me.id) >= L.DAILY_ORNAMENTS) throw new HttpError(429, `You can hang ${L.DAILY_ORNAMENTS} ornaments per day.`);

  let emoji = null, url = null, thumb = null, mtype = null, size = null, status = 'approved';
  if (b.media) {
    const m = b.media; mtype = String(m.type || '');
    if (!L.MEDIA_TYPES.includes(mtype)) throw new HttpError(400, 'Only pictures and videos are allowed.');
    if (!L.blobUrlOk(m.url, '/ornaments/') || (m.thumb && !L.blobUrlOk(m.thumb, '/ornaments/'))) throw new HttpError(400, 'Bad upload.');
    size = Math.min(+m.size || 0, 100 * 1048576); url = m.url; thumb = m.thumb || null; status = 'pending';
  } else {
    emoji = String(b.emoji || ''); if (!L.EMOJI.includes(emoji)) throw new HttpError(400, 'Pick an ornament.');
  }
  await sql`insert into ornaments(tree_id,author_id,emoji,media_url,thumb_url,media_type,media_size,msg,status)
    values(${t.id},${me.id},${emoji},${url},${thumb},${mtype},${size},${msg},${status})`;
  const total = (await sql`select count(*)::int as c from ornaments where tree_id=${t.id} and deleted=false`)[0].c;
  res.json({ ok: 1, pending: status === 'pending', page: Math.max(1, Math.ceil(total / 10)), left: L.DAILY_ORNAMENTS - await L.usedToday(me.id) });
});
