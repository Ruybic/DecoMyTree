/* Shared game logic. Runs on the Vercel server (api/index.js) AND in the browser (sim.html). */
(function(g){
const K={
 REG:{mimi_study:'Mimi’s Study Group',class2027:'Class of 2027',nursing_squad:'Nursing Squad',telegram:'Telegram Demo'}, // REGISTERED channels: t.me/<key> -> collectible name. Edit me.
 ORN:['sock','candy-cane','cookie','star','bell','gingerbread','snowflake','mitten','bauble','wreath'],
 COLS:{Green:['#2e9d4a','#0f6b2c'],Emerald:['#3ddc84','#00a51f'],Red:['#ef5350','#b71c1c'],Pink:['#ff8fc7','#d81b78'],Blue:['#5aa9ff','#1d4ed8'],Purple:['#b57bff','#6b21a8'],Gold:['#ffd54f','#c98a00']},
 SHOP:{'l-warm':150,'l-rgb':250,'w-snow':200,'w-spring':200,'g-pack':120},
 WHEEL:[10,50,20,200,30,'G',100,0],XPL:20,SHOW:12};
const slug=s=>{const m=/^https:\/\/t\.me\/(\w{3,32})\/?$/i.exec(s||'');return m?m[1].toLowerCase():''};
function Core(E){
 const err=m=>{throw{m}},lc=s=>String(s||'').toLowerCase();
 const U=n=>E.get('u:'+lc(n)),put=u=>E.set('u:'+lc(u.name),u);
 const pub=u=>({name:u.name,bg:u.bg,coins:u.coins,xp:u.xp,owned:u.owned,gold:u.gold,coll:u.coll,given:u.given,tree:!!u.tree});
 const who=async t=>{const n=t&&await E.get('s:'+t),u=n&&await U(n);return u||err('Please log in again')};
 const login=async u=>{const t=E.rand();await E.set('s:'+t,lc(u.name));return{token:t,me:pub(u)}};
 const canSee=async(o,t,me,pw)=>!t.pw||o.name===me.name||(!!pw&&await E.hash(pw)===t.pw);
 const view=(o,t,me,open)=>({owner:o.name,name:t.name,col:t.col,img:t.img,locked:!!t.pw,hide:!!t.hide,...(open?{tg:t.tg,
  orn:t.orn.slice(-K.SHOW).map(x=>({by:x.by,o:x.o,msg:x.msg,img:x.img&&(x.ok||x.by===me.name)?x.img:undefined,pend:x.img&&!x.ok?1:0}))}:{})});
 const A={
 async signup(d){const n=String(d.name||'').trim();if(!/^\w{3,16}$/.test(n))err('Username: 3-16 letters, numbers or _');
  if(String(d.pass||'').length<6)err('Password needs 6+ characters');if(await U(n))err('That username is taken');
  const u={name:n,pass:await E.hash(d.pass),bg:/^#[0-9a-f]{6}$/i.test(d.bg)?d.bg:'#b7e2bf',coins:100,xp:0,given:0,owned:[],gold:[],coll:{},tree:null,ts:Date.now()};
  await put(u);return login(u)},
 async login(d){const u=await U(d.name);if(!u||u.pass!==await E.hash(d.pass))err('Wrong username or password');return login(u)},
 async approve(d){if(!E.admin||d.key!==E.admin)err('Not allowed');const o=await U(d.owner);if(!o||!o.tree)err('No tree');o.tree.orn.forEach(x=>{if(x.img)x.ok=1});await put(o);return{ok:1}},
 async me(d,me){return{me:pub(me)}},
 async profile(d,me){if(/^#[0-9a-f]{6}$/i.test(d.bg))me.bg=d.bg;await put(me);return{me:pub(me)}},
 async list(d,me){const us=await E.list('u:');return{trees:us.filter(u=>u.tree&&(!u.tree.hide||u.name===me.name)).sort((a,b)=>a.tree.ts-b.tree.ts).map(u=>{const t=u.tree;
  return{owner:u.name,bg:u.bg,name:t.name,col:t.col,img:t.img,locked:!!t.pw,hidden:!!t.hide,tg:(!t.pw||u.name===me.name)?t.tg:''}})}},
 async tree(d,me){const o=await U(d.owner),t=o&&o.tree;if(!t)err('No tree yet');
  if(!await canSee(o,t,me,d.pw)){if(d.pw)err('Wrong password');return view(o,t,me,false)}return view(o,t,me,true)},
 async saveTree(d,me){const t=me.tree||(me.tree={orn:[],ts:Date.now()});
  t.name=(String(d.name||'').trim()||me.name+'’s tree').slice(0,24);t.col=K.COLS[d.col]?d.col:'Green';
  const s=slug(d.tg);if(d.tg&&!s)err('Use a https://t.me/name link');t.tg=s?'https://t.me/'+s:'';
  if(d.img!==undefined){if(!d.img)delete t.img;else if(/^data:image\//.test(d.img)&&d.img.length<90000)t.img=d.img;else err('Image too big')}
  if(d.pw){if(String(d.pw).length<8)err('Password must be 8+ characters');t.pw=await E.hash(d.pw)}else if(d.unlock)t.pw='';
  t.hide=!!d.hide;const reg=K.REG[s]||null;if(reg)me.coll[s]=1; // own channel collectible
  await put(me);return{me:pub(me),reg}},
 async addOrn(d,me){const o=await U(d.owner),t=o&&o.tree;if(!t)err('No tree yet');if(o.name===me.name)err('Decorate your friends’ trees!');
  if(!await canSee(o,t,me,d.pw))err('This tree is locked');
  const x={by:me.name,ts:Date.now(),msg:String(d.msg||'').trim().slice(0,140)};
  if(d.img){if(!/^data:image\//.test(d.img)||d.img.length>40000)err('Bad image');x.img=d.img;x.ok=0}else if(K.ORN.includes(d.o))x.o=d.o;else err('Pick an ornament');
  t.orn.push(x);me.xp+=5;me.coins+=10;me.given++;o.xp+=1;
  const s=slug(t.tg);let got=null;if(x.msg&&s&&K.REG[s]&&!me.coll[s]){me.coll[s]=1;got=K.REG[s]} // message = collectible
  await put(o);await put(me);return{me:pub(me),got}},
 async colls(d,me){const us=(await E.list('u:')).filter(u=>u.tree&&(!u.tree.hide||u.name===me.name)).sort((a,b)=>a.tree.ts-b.tree.ts),seen={},colls=[];
  for(const u of us){const s=slug(u.tree.tg);if(!K.REG[s]||seen[s])continue;seen[s]=1;
   colls.push({slug:s,name:K.REG[s],owner:u.name,col:u.tree.col,locked:!!u.tree.pw,got:!!me.coll[s],gold:me.gold.includes(s),mine:u.name===me.name})}
  return{colls}},
 async buy(d,me){const c=K.SHOP[d.id];if(!c)err('Unknown item');if(me.owned.includes(d.id))err('Already owned');if(me.coins<c)err('Not enough coins');
  me.coins-=c;me.owned.push(d.id);await put(me);return{me:pub(me)}},
 async spin(d,me){if(me.coins<50)err('Need 50 coins');me.coins-=50;const seg=Math.floor(Math.random()*8),w=K.WHEEL[seg];let msg='So close! Try again';
  if(w==='G'){const p=Object.keys(me.coll).filter(s=>!me.gold.includes(s));
   if(p.length){const s=p[Math.floor(Math.random()*p.length)];me.gold.push(s);msg='✨ Golden '+K.REG[s]+'!'}else{me.coins+=100;msg='+100 coins (unlock a collectible for gold!)'}}
  else if(w){me.coins+=w;msg='+'+w+' coins!'}
  await put(me);return{seg,msg,me:pub(me)}}};
 return async(a,d,t)=>{d=d||{};if(a==='signup'||a==='login'||a==='approve')return A[a](d);const f=A[a];if(!f)err('Unknown action');return f(d,await who(t))}}
Core.K=K;Core.slug=slug;g.Core=Core;if(typeof module!=='undefined')module.exports=Core})(typeof window!=='undefined'?window:globalThis);
