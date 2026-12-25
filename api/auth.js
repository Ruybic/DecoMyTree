const L = require('./_lib'); const { sql, route, HttpError } = L;

module.exports = route(async (req, res) => {
  if (req.method === 'GET') {
    const u = await L.getUser(req);
    return res.json({ me: u ? L.meOut(u) : null, config: { unlockAt: L.UNLOCK_AT().toISOString(), emoji: L.EMOJI, dailyLimit: L.DAILY_ORNAMENTS, upgrades: L.UPGRADES } });
  }
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const b = L.body(req), ip = L.ipHash(req);

  if (b.action === 'logout') { L.setCookie(req, res, 'sid', '', 0); return res.json({ ok: 1 }); }

  if (b.action === 'register') {
    const username = L.clean(b.username, 20), pw = String(b.password || ''), avatar = +b.avatar;
    if (!/^[A-Za-z0-9_.-]{3,20}$/.test(username)) throw new HttpError(400, 'Username: 3 to 20 letters, numbers, . _ -');
    if (pw.length < 6 || pw.length > 100) throw new HttpError(400, 'Password must be at least 6 characters.');
    if (!(avatar >= 1 && avatar <= 5)) throw new HttpError(400, 'Pick a picture.');
    if (!(await L.hit('su-burst:' + ip, 20, 3600))) throw new HttpError(429, 'Too many attempts. Try later.');
    const c = await sql`select count(*)::int as c from users where ip_hash=${ip} and created_at > now() - interval '24 hours'`;
    if (c[0].c >= L.MAX_SIGNUPS_PER_IP()) throw new HttpError(429, 'Too many accounts were created from this network today.');
    if ((await sql`select 1 from users where username_lc=${username.toLowerCase()}`)[0]) throw new HttpError(409, 'That username is taken.'); // checked first so tree numbers never skip
    let row;
    try {
      row = (await sql`insert into users(username,username_lc,pass_hash,avatar,tree_name,ip_hash)
        values(${username},${username.toLowerCase()},${L.hashPw(pw)},${avatar},${username},${ip}) returning *`)[0];
    } catch (e) {
      if (e.code === '23505' || /duplicate key|unique/i.test(e.message)) throw new HttpError(409, 'That username is taken.');
      throw e;
    }
    L.startSession(req, res, row.id);
    return res.json({ me: L.meOut(row) });
  }

  if (b.action === 'login') {
    const lc = L.clean(b.username, 20).toLowerCase(), key = 'lf:' + ip + ':' + lc;
    if (await L.blocked(key, 8)) throw new HttpError(429, 'Too many wrong attempts. Wait 15 minutes.');
    const r = (await sql`select * from users where username_lc=${lc}`)[0];
    if (!r || !L.checkPw(String(b.password || ''), r.pass_hash)) { await L.hit(key, 8, 900); throw new HttpError(401, 'Wrong username or password.'); }
    if (r.banned) throw new HttpError(403, 'This account is banned.');
    await L.clearRate(key); L.startSession(req, res, r.id);
    return res.json({ me: L.meOut(r) });
  }
  throw new HttpError(400, 'Unknown action');
});
