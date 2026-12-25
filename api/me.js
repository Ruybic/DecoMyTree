const crypto = require('crypto');
const L = require('./_lib'); const { sql, route, HttpError } = L;

module.exports = route(async (req, res) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const me = await L.getUser(req); if (!me) throw new HttpError(401, 'Log in first.');
  const b = L.body(req);

  if (b.action === 'update') {
    const name = b.treeName === undefined ? me.tree_name : L.clean(b.treeName, 30);
    if (!name) throw new HttpError(400, 'Give your tree a name.');
    const avatar = b.avatar === undefined ? me.avatar : +b.avatar, color = b.color === undefined ? me.color : +b.color;
    if (!(avatar >= 1 && avatar <= 5) || !(color >= 0 && color <= 9)) throw new HttpError(400, 'Bad picture or color.');
    let tg = me.tg;
    if (b.tg !== undefined) {
      tg = L.clean(b.tg, 80);
      if (tg && !/^https:\/\/(t\.me|telegram\.me)\/[A-Za-z0-9_+\/-]{3,64}$/.test(tg)) throw new HttpError(400, 'Use a link like https://t.me/yourname');
    }
    let lock = me.lock_hash, ver = me.lock_ver;
    if (b.removeLock) { lock = ''; ver++; }
    else if (b.lockPassword) {
      const p = String(b.lockPassword); if (p.length < 4 || p.length > 60) throw new HttpError(400, 'Lock password: at least 4 characters.');
      lock = L.hashPw(p); ver++;
    }
    const hide = b.hide === undefined ? me.hide : !!b.hide;
    const r = await sql`update users set tree_name=${name}, avatar=${avatar}, color=${color}, tg=${tg}, lock_hash=${lock}, lock_ver=${ver}, hide=${hide}
      where id=${me.id} returning *`;
    return res.json({ me: L.meOut(r[0]) });
  }

  if (b.action === 'spin') {
    const cutoff = new Date(Date.now() - L.SPIN_COOLDOWN_MS).toISOString();
    const idx = Math.random() < 0.04 ? 3 : [0, 1, 2, 4, 5, 6, 7][crypto.randomInt(7)], prize = L.PRIZES[idx];
    const r = await sql`update users set coins=coins+${prize}, last_spin=now()
      where id=${me.id} and (last_spin is null or last_spin <= ${cutoff}::timestamptz) returning coins`;
    if (!r[0]) { const u = (await sql`select * from users where id=${me.id}`)[0]; return res.status(429).json({ error: 'The wheel is recharging.', spinLeftMs: L.meOut(u).spinLeftMs }); }
    return res.json({ prizeIndex: idx, prize, coins: r[0].coins, spinLeftMs: L.SPIN_COOLDOWN_MS });
  }

  if (b.action === 'buy') {
    const key = String(b.key), cost = L.UPGRADES[key]; if (!cost) throw new HttpError(400, 'Unknown item.');
    const r = await sql`update users set coins=coins-${cost}, upgrades=case when upgrades='' then ${key} else upgrades||','||${key} end
      where id=${me.id} and coins>=${cost} and position(','||${key}||',' in ','||upgrades||',')=0 returning *`;
    if (!r[0]) throw new HttpError(400, L.ups(me).includes(key) ? 'You already own this.' : 'Not enough coins.');
    return res.json({ me: L.meOut(r[0]) });
  }
  throw new HttpError(400, 'Unknown action');
});
