/* Admin API (self-contained). Needs ALL THREE passwords (ADMIN_PASS_1/2/3) on every request. 8 wrong tries = 15 min lockout per IP. */
const{Redis}=require('@upstash/redis'),crypto=require('crypto');
const r=new Redis({url:process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL,token:process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN});
const E={get:k=>r.get(k),set:(k,v)=>r.set(k,v),del:k=>r.del(k),keys:p=>r.keys(p+'*'),
 list:async p=>{const ks=await r.keys(p+'*');return ks.length?(await r.mget(...ks)).filter(Boolean):[]},
 rand:()=>crypto.randomBytes(24).toString('hex'),
 hash:async s=>crypto.scryptSync(String(s),process.env.HASH_SALT||'dmt-change-me',32).toString('hex')};
const Core=(()=>{const module={};
/* Shared game logic. Runs on the Vercel server (api/index.js) AND in the browser (sim.html). */
(function(g){
const K={
 REG:{mimi_study:'Mimi’s Study Group',class2027:'Class of 2027',nursing_squad:'Nursing Squad',telegram:'Telegram Demo'}, // REGISTERED channels: t.me/<key> -> collectible name. Edit me.
 ORN:['sock','candy-cane','cookie','star','bell','gingerbread','snowflake','mitten','bauble','wreath'],
 COLS:{Green:['#2e9d4a','#0f6b2c'],Emerald:['#3ddc84','#00a51f'],Red:['#ef5350','#b71c1c'],Pink:['#ff8fc7','#d81b78'],Blue:['#5aa9ff','#1d4ed8'],Purple:['#b57bff','#6b21a8'],Gold:['#ffd54f','#c98a00']},
 SHOP:{'w-snow':200,'l-warm':150,'l-rgb':250,'g-pack':120},
 WHEEL:[10,50,'G',20,100,'G',30,200],XPL:20,SHOW:12,SPIN_MS:6*36e5};
let R=K.REG; // live registry: Redis key cfg:reg (editable in the admin page) or the defaults above
const slug=s=>{const m=/^https:\/\/t\.me\/(\w{3,32})\/?$/i.exec(s||'');return m?m[1].toLowerCase():''};
function Core(E){
 const getReg=async()=>(await E.get('cfg:reg'))||K.REG;
 const err=m=>{throw{m}},lc=s=>String(s||'').toLowerCase();
 const U=n=>E.get('u:'+lc(n)),put=u=>E.set('u:'+lc(u.name),u);
 const pub=u=>({name:u.name,bg:u.bg,coins:u.coins,xp:u.xp,owned:u.owned,gold:u.gold,coll:u.coll,given:u.given,tree:!!u.tree,spunAt:u.spunAt||0});
 const who=async t=>{const n=t&&await E.get('s:'+t),u=n&&await U(n);if(!u)err('Please log in again');if(u.banned)err('This account is banned');if(Array.isArray(u.gold))u.gold={};return u};
 const login=async u=>{const t=E.rand();await E.set('s:'+t,lc(u.name));return{token:t,me:pub(u)}};
 const canSee=async(o,t,me,pw)=>!t.pw||o.name===me.name||(!!pw&&await E.hash(pw)===t.pw);
 const view=(o,t,me,open)=>{const hid=Date.now()<(t.reveal||0);return{owner:o.name,name:t.name,col:t.col,img:t.img,locked:!!t.pw,hide:!!t.hide,reveal:t.reveal||0,...(open?{tg:t.tg,reg:R[slug(t.tg)]||null,
  orn:t.orn.slice(-K.SHOW).map(x=>({by:x.by,o:x.o,hasMsg:x.msg?1:0,msg:(!hid||x.by===me.name)?x.msg:undefined,img:x.img&&(x.ok||x.by===me.name)?x.img:undefined,pend:x.img&&!x.ok?1:0}))}:{})}};
 const A={
 async signup(d){const n=String(d.name||'').trim();if(!/^\w{3,16}$/.test(n))err('Username: 3-16 letters, numbers or _');
  if(String(d.pass||'').length<6)err('Password needs 6+ characters');if(await U(n))err('That username is taken');
  const u={name:n,pass:await E.hash(d.pass),bg:/^#[0-9a-f]{6}$/i.test(d.bg)?d.bg:'#b7e2bf',coins:100,xp:0,given:0,owned:[],gold:{},coll:{},tree:null,ts:Date.now()};
  await put(u);return login(u)},
 async login(d){const u=await U(d.name);if(!u||u.pass!==await E.hash(d.pass))err('Wrong username or password');if(u.banned)err('This account is banned');return login(u)},
 async me(d,me){return{me:pub(me)}},
 async profile(d,me){if(/^#[0-9a-f]{6}$/i.test(d.bg))me.bg=d.bg;await put(me);return{me:pub(me)}},
 async list(d,me){const us=await E.list('u:');return{trees:us.filter(u=>u.tree&&(!u.tree.hide||u.name===me.name)).sort((a,b)=>a.tree.ts-b.tree.ts).map(u=>{const t=u.tree;
  return{owner:u.name,bg:u.bg,name:t.name,col:t.col,img:t.img,locked:!!t.pw,hidden:!!t.hide,tg:(!t.pw||u.name===me.name)?t.tg:''}})}},
 async tree(d,me){const o=await U(d.owner),t=o&&o.tree;if(!t)err('No tree yet');
  if(!await canSee(o,t,me,d.pw)){if(d.pw)err('Wrong password');return view(o,t,me,false)}return view(o,t,me,true)},
 async saveTree(d,me){const t=me.tree||(me.tree={orn:[],ts:Date.now()});
  t.name=(String(d.name||'').trim()||me.name+'’s tree').slice(0,24);t.col=K.COLS[d.col]?d.col:'Green';
  const s=slug(d.tg);if(d.tg&&!s)err('Use a https://t.me/name link');t.tg=s?'https://t.me/'+s:'';
  if(d.img!==undefined){if(!d.img)delete t.img;else if(/^data:image\//.test(d.img)&&d.img.length<120000)t.img=d.img;else err('Image too big')}
  if(d.reveal!==undefined){const r=+d.reveal;t.reveal=r>0?Math.min(r,Date.now()+400*864e5):0} // when ornament messages unlock
  if(d.pw){if(String(d.pw).length<8)err('Password must be 8+ characters');t.pw=await E.hash(d.pw)}else if(d.unlock)t.pw='';
  t.hide=!!d.hide;const reg=R[s]||null;if(reg)me.coll[s]=1; // own channel collectible
  await put(me);return{me:pub(me),reg}},
 async addOrn(d,me){const o=await U(d.owner),t=o&&o.tree;if(!t)err('No tree yet');if(o.name===me.name)err('Decorate your friends’ trees!');
  if(!await canSee(o,t,me,d.pw))err('This tree is locked');
  const msg=String(d.msg||'').trim().slice(0,140);if(!msg)err('Write a message first (even one letter)');
  const x={by:me.name,ts:Date.now(),msg};
  if(d.img){if(!/^data:image\//.test(d.img)||d.img.length>60000)err('Bad image');x.img=d.img;x.ok=0}else if(K.ORN.includes(d.o))x.o=d.o;else err('Pick an ornament');
  t.orn.push(x);me.xp+=5;me.coins+=10;me.given++;o.xp+=1;
  const s=slug(t.tg);let got=null;if(s&&R[s]&&!me.coll[s]){me.coll[s]=1;got=R[s]} // first message on a registered tree = collectible
  await put(o);await put(me);return{me:pub(me),got}},
 async colls(d,me){const us=(await E.list('u:')).filter(u=>u.tree&&(!u.tree.hide||u.name===me.name)).sort((a,b)=>a.tree.ts-b.tree.ts),seen={},colls=[];
  for(const u of us){const s=slug(u.tree.tg);if(!R[s]||seen[s])continue;seen[s]=1;
   colls.push({slug:s,name:R[s],owner:u.name,col:u.tree.col,locked:!!u.tree.pw,got:!!me.coll[s],gold:me.gold[s]||0,mine:u.name===me.name})}
  return{colls}},
 async buy(d,me){const c=K.SHOP[d.id];if(!c)err('Unknown item');if(me.owned.includes(d.id))err('Already owned');if(me.coins<c)err('Not enough coins');
  me.coins-=c;me.owned.push(d.id);await put(me);return{me:pub(me)}},
 async spin(d,me){const left=(me.spunAt||0)+K.SPIN_MS-Date.now();if(left>0)err('Next free spin in '+Math.ceil(left/6e4)+' min');
  me.spunAt=Date.now();const seg=Math.floor(Math.random()*8),w=K.WHEEL[seg];let msg,sl=null,n=0;
  if(w==='G'){const p=Object.keys(me.coll).filter(s=>R[s]&&(me.gold[s]||0)<4); // only collectibles you own; new ones count automatically
   if(p.length){sl=p[Math.floor(Math.random()*p.length)];n=me.gold[sl]=(me.gold[sl]||0)+1;msg='✨ Golden edge for '+R[sl]+' ('+n+'/4)'}
   else{me.coins+=100;msg='+100 coins (own a collectible to win gold edges!)'}}
  else{me.coins+=w;msg='+'+w+' coins!'}
  await put(me);return{seg,msg,slug:sl,name:sl?R[sl]:null,n,me:pub(me)}}};
 return async(a,d,t)=>{d=d||{};R=await getReg();if(a==='signup'||a==='login')return A[a](d);const f=A[a];if(!f)err('Unknown action');return f(d,await who(t))}}
Core.K=K;Core.slug=slug;g.Core=Core;if(typeof module!=='undefined')module.exports=Core})(typeof window!=='undefined'?window:globalThis);

return module.exports})();
const Admin=(()=>{const module={};
/* Admin logic (shared by api/admin.js on Vercel and admin-sim.html). Store E needs get/set/del/keys/list/hash. */
(function(g){
function Admin(E){
 const err=m=>{throw{m}},lc=s=>String(s||'').toLowerCase(),C=typeof Core!=='undefined'?Core:require('./core.js');
 const U=async n=>{const u=await E.get('u:'+lc(n));if(!u)err('No such user');return u},put=u=>E.set('u:'+lc(u.name),u);
 const T=async n=>{const u=await U(n);if(!u.tree)err('No tree');return u};
 const idx=(u,ts)=>{const i=u.tree.orn.findIndex(x=>x.ts===+ts);if(i<0)err('Ornament not found');return i};
 const kill=async n=>{for(const k of await E.keys('s:'))if(await E.get(k)===lc(n))await E.del(k)};
 const reg=async()=>(await E.get('cfg:reg'))||C.K.REG;
 const A={
 async stats(){const us=await E.list('u:');let orn=0,pend=0;us.forEach(u=>u.tree&&u.tree.orn.forEach(x=>{orn++;if(x.img&&!x.ok)pend++}));return{users:us.length,trees:us.filter(u=>u.tree).length,orn,pend}},
 async pending(){const out=[];(await E.list('u:')).forEach(u=>u.tree&&u.tree.orn.forEach(x=>{if(x.img&&!x.ok)out.push({owner:u.name,ts:x.ts,by:x.by,msg:x.msg,img:x.img})}));return{pending:out.sort((a,b)=>a.ts-b.ts)}},
 async approve(d){const u=await T(d.owner);u.tree.orn[idx(u,d.ts)].ok=1;await put(u);return{ok:1}},
 async approveAll(){let n=0;for(const u of await E.list('u:'))if(u.tree){let c=0;u.tree.orn.forEach(x=>{if(x.img&&!x.ok){x.ok=1;c++}});if(c){await put(u);n+=c}}return{n}},
 async rm(d){const u=await T(d.owner);u.tree.orn.splice(idx(u,d.ts),1);await put(u);return{ok:1}},
 async users(){return{users:(await E.list('u:')).sort((a,b)=>a.ts-b.ts).map(u=>({name:u.name,coins:u.coins,xp:u.xp,given:u.given,banned:!!u.banned,coll:Object.keys(u.coll||{}),gold:Array.isArray(u.gold)?{}:u.gold||{},owned:u.owned,spunAt:u.spunAt||0,tree:!!u.tree}))}},
 async userSet(d){const u=await U(d.name);if(Array.isArray(u.gold))u.gold={};u.coll=u.coll||{};
  if(d.coins!==undefined)u.coins=Math.max(0,+d.coins|0);if(d.xp!==undefined)u.xp=Math.max(0,+d.xp|0);if(d.resetSpin)u.spunAt=0;
  if(d.banned!==undefined){u.banned=!!d.banned;if(u.banned)await kill(u.name)}
  if(d.pass){if(String(d.pass).length<6)err('Password needs 6+ characters');u.pass=await E.hash(d.pass);await kill(u.name)}
  if(d.grant)u.coll[d.grant]=1;if(d.revoke){delete u.coll[d.revoke];delete u.gold[d.revoke]}
  if(d.goldSlug){u.coll[d.goldSlug]=1;u.gold[d.goldSlug]=Math.max(0,Math.min(4,+d.goldN|0))}
  await put(u);return{ok:1}},
 async delUser(d){const u=await U(d.name);await E.del('u:'+lc(u.name));await kill(u.name);return{ok:1}},
 async trees(){return{trees:(await E.list('u:')).filter(u=>u.tree).sort((a,b)=>a.tree.ts-b.tree.ts).map(u=>{const t=u.tree;return{owner:u.name,name:t.name,col:t.col,tg:t.tg,locked:!!t.pw,hide:!!t.hide,n:t.orn.length,pend:t.orn.filter(x=>x.img&&!x.ok).length}})}},
 async tree(d){const u=await T(d.owner),t=u.tree;return{owner:u.name,name:t.name,col:t.col,tg:t.tg,img:t.img,locked:!!t.pw,hide:!!t.hide,reveal:t.reveal||0,orn:t.orn.map(x=>({ts:x.ts,by:x.by,o:x.o,msg:x.msg,img:x.img,ok:x.ok}))}},
 async treeSet(d){const u=await T(d.owner),t=u.tree;if(d.hide!==undefined)t.hide=!!d.hide;if(d.unlock)t.pw='';if(d.delImg)delete t.img;
  if(d.reveal!==undefined)t.reveal=+d.reveal||0;if(d.name)t.name=String(d.name).slice(0,24);await put(u);return{ok:1}},
 async delTree(d){const u=await T(d.owner);u.tree=null;await put(u);return{ok:1}},
 async reg(){return{reg:await reg()}},
 async regSet(d){const o={};for(const[k,v]of Object.entries(d.reg||{})){const s=lc(k);if(!/^\w{3,32}$/.test(s)||!String(v).trim())err('Bad channel: '+k);o[s]=String(v).trim().slice(0,40)}await E.set('cfg:reg',o);return{ok:1}}};
 return async(op,d)=>{const f=A[op];if(!f)err('Unknown action');return f(d||{})}}
g.Admin=Admin;if(typeof module!=='undefined')module.exports=Admin})(typeof window!=='undefined'?window:globalThis);

return module.exports})();
const run=Admin(E);
const same=(a,b)=>{const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&crypto.timingSafeEqual(x,y)};
module.exports=async(req,res)=>{
 if(req.method!=='POST')return res.status(405).end();
 const P=[1,2,3].map(i=>process.env['ADMIN_PASS_'+i]);
 if(P.some(x=>!x))return res.status(500).json({err:'Set ADMIN_PASS_1, ADMIN_PASS_2 and ADMIN_PASS_3 in Vercel'});
 const ip=String(req.headers['x-forwarded-for']||'x').split(',')[0].trim(),fk='adm:f:'+ip,fails=+(await r.get(fk))||0;
 if(fails>=8)return res.status(429).json({err:'Too many attempts. Try again in 15 minutes.'});
 const{p,op,d}=req.body||{},good=Array.isArray(p)&&p.length===3&&p.map((x,i)=>same(x,P[i])).every(Boolean);
 if(!good){await r.set(fk,fails+1,{ex:900});return res.status(401).json({err:'Wrong passwords'})}
 if(fails)await r.del(fk);
 try{res.json(await run(op,d))}catch(e){e&&e.m?res.status(400).json({err:e.m}):(console.error(e),res.status(500).json({err:'Server error'}))}};
