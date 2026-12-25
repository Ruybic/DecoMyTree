const L = require('./_lib'); const { sql, route } = L;

module.exports = route(async (req, res) => {
  const me = await L.getUser(req);
  const rows = await sql`select c.*, t.tree_name, t.lock_hash, t.hide, t.avatar as t_avatar,
      (${me ? me.id : 0} > 0 and exists(select 1 from ornaments o where o.tree_id=c.target_tree and o.author_id=${me ? me.id : 0} and o.deleted=false)) as got
    from collectibles c join users t on t.id=c.target_tree order by c.id asc`;
  res.json({ items: rows.map((c, i) => {
    const hidden = !!(c.lock_hash && c.hide);
    return { id: c.id, no: i + 1, rarity: c.rarity, treeNo: c.target_tree, treeName: hidden ? null : c.tree_name, hiddenTree: hidden,
             got: !!c.got, name: c.got ? c.name : null, image: c.got ? c.image : null, descr: c.got ? c.descr : '' };
  }) });
});
