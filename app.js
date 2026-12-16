const K=Core.K,$=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const S={tok:localStorage.getItem(TOKKEY),me:null,cur:null,v:'tree',t:null,colls:[]};
const BGS=['#b7e2bf','#ffd54f','#8ecdf7','#ffb88c','#e79bd6','#c3a6f5','#9be7c4','#f4f7f5'];
const EMO={sock:'🧦','candy-cane':'🍬',cookie:'🍪',star:'⭐',bell:'🔔',gingerbread:'🧸',snowflake:'❄️',mitten:'🧤',bauble:'🔴',wreath:'🎀'};
const POS=[[50,15],[42,29],[58,29],[34,43],[50,41],[66,43],[26,58],[41,56],[59,56],[74,58],[38,74],[62,74]];
const SH=[['l-warm','Warm lights','Glowing lights on every tree','💡'],['l-rgb','Candy lights','Pink party lights','🌈'],['w-snow','Winter snow','Snow falls on every tree','❄️'],['w-spring','Spring petals','Petals drift down','🌸'],['g-pack','Gift pile','More presents under the tree','🎁']];
const WE={'w-snow':'❄','w-spring':'🌸'},LC={'l-warm':'#ffe27a','l-rgb':'#ff6fb5'},WC=['#f5b301','#22c55e','#e53935','#a855f7','#3b82f6','#ff8f00','#14b8a6','#64748b'];
const P=[["Fluffy Star Keychain",5000,"Fluffy-star-1.jpg"],["Doggy Keychain",10000,"dog-keychain-1.jpg"],["Angry & Sad",5000,"angry-and-sad-1.jpg"],["Aesthetic Rings Set",10000,"aesthetic-rings-set-1.jpg"],["Ring Set",10000,"ring-set-1.jpg"],["Flower Rings Set",10000,"flower-rings-set-1.jpg"],["Headphone Keychain",5000,"headphone-keychain-1.jpg"],["Heart & Sword Necklace",5000,"heart-sword-necklace-1.jpg"],["Cute Black Cat",5000,"cute-black-cat-1.jpg"],["Black Ring Set",9000,"black-ring-set-1.jpg"],["BERSERK Necklace",5000,"berserk-necklace-2.jpg"],["Red Rings Set",12000,"red-rings-set-1.jpg"],["Red Heart Necklace",5000,"red-heart-necklace-1.jpg"],["Gothic Necklace",5000,"gothic-necklace-1.jpg"],["Card Keychain",4000,"card-keychain-1.jpg"],["Cute Squeezy Chicken",5000,"squeezy-chicken-1.jpg"],["Dice Keychain",6000,"dice-keychain-1.jpg"]];
/* images with emoji fallback (so the app never looks broken while you add files) */
const fb=i=>{const s=document.createElement('span');s.className='em '+i.className;s.textContent=i.dataset.e;const z=+i.dataset.s;if(z)s.style.cssText=`width:${z}px;height:${z}px;font-size:${z*.78}px`;i.replaceWith(s)};
const IM=(p,e,s,x='')=>`<img src="images/${p}" data-e="${e}" data-s="${s}" class="${x}" ${s?`style="width:${s}px;height:${s}px"`:''} onerror="fb(this)">`;
const AV=(bg,s)=>`<div class="av" style="background:${bg};width:${s}px;height:${s}px">${IM('duck.png','🐥',0)}</div>`;
const lvl=x=>({l:Math.floor(x/K.XPL)+1,p:(x%K.XPL)/K.XPL}),fmt=n=>Math.round(n).toLocaleString('en-US')+' IQD';
function toast(t){const e=$('#toast');e.textContent=t;e.classList.remove('hide');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.add('hide'),2600)}
function modal(h,cb){const m=document.createElement('div');m.className='mask';m.innerHTML='<div class="sheet">'+h+'</div>';m.onclick=e=>{if(e.target===m)m.remove()};$('#app').appendChild(m);cb&&cb(m);return m}
async function call(a,d,hold){try{const r=await API(a,d||{},S.tok);if(r.me&&!hold){S.me=r.me;paintTop()}return r}catch(e){toast(typeof e==='string'?e:'Network error');return null}}
function pic(f,px,circle,cb){const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=c.height=px;const g=c.getContext('2d');if(circle){g.beginPath();g.arc(px/2,px/2,px/2,0,7);g.clip()}const s=Math.max(px/im.width,px/im.height);g.drawImage(im,(px-im.width*s)/2,(px-im.height*s)/2,im.width*s,im.height*s);cb(c.toDataURL('image/webp',.8))};im.src=URL.createObjectURL(f)}
const swatches=(list,sel)=>list.map(c=>`<button data-c="${c}" class="${c==sel?'on':''}" style="background:${c.startsWith('#')?c:`linear-gradient(${K.COLS[c][0]},${K.COLS[c][1]})`}"></button>`).join('');
const pickSw=(m,cb)=>m.querySelectorAll('.sw button').forEach(b=>b.onclick=()=>{m.querySelectorAll('.sw button').forEach(x=>x.classList.toggle('on',x===b));cb(b.dataset.c)});

/* ===== shell ===== */
const SHELL=`<div id="auth" class="hide"></div>
<div class="top hide" id="top"><div class="me"><div id="avw"></div><div class="lv"><b id="lvTxt"></b><div class="bar"><i id="xpBar"></i></div></div></div><div class="coin">🪙 <span id="coinN"></span></div></div>
<div id="views" class="hide"><div class="view" id="v-coll"></div><div class="view on" id="v-tree"></div><div class="view" id="v-others"></div>
<div id="side">${[['settings','⚙️','settingsUI()'],['shop','🛍️','storeUI()'],['spin','🎡','spinUI()']].map(([i,e,f])=>`<button onclick="${f}">${IM('icons/'+i+'.png',e,30)}</button>`).join('')}</div>
<button id="fab" class="btn hide" onclick="communityUI()">⚙ My community</button></div>
<div class="nav hide" id="nav"><div class="nav-in">${[['coll','gift','🎁','Collectibles',''],['tree','tree','🎄','My Tree','mid-b'],['others','users','👥','Trees','']].map(([v,i,e,l,c])=>`<button data-v="${v}" class="${c}"><span class="nico">${IM('icons/'+i+'.png',e,c?40:30)}</span>${l}</button>`).join('')}</div></div>
<div id="toast" class="hide"></div>`;
async function init(){$('#app').innerHTML=SHELL;
 document.querySelectorAll('.nav button').forEach(b=>b.onclick=()=>b.dataset.v==='tree'?setView('tree',{owner:S.me.name}):setView(b.dataset.v));
 if(S.tok){if(await call('me'))return boot();S.tok=null;localStorage.removeItem(TOKKEY)}authUI()}
function paintTop(){const u=S.me;if(!u||!$('#lvTxt'))return;const L=lvl(u.xp),a=$('#avw');if(a.dataset.b!==u.bg){a.dataset.b=u.bg;a.innerHTML=AV(u.bg,56)}
 $('#lvTxt').textContent=`${u.name} · Lv ${L.l}`;$('#xpBar').style.width=L.p*100+'%';const c=$('#coinN');if(c.textContent!=u.coins){c.textContent=u.coins;c.parentNode.classList.add('bump');setTimeout(()=>c.parentNode.classList.remove('bump'),250)}}
function boot(){$('#auth').classList.add('hide');['#top','#views','#nav'].forEach(s=>$(s).classList.remove('hide'));paintTop();setView('tree',{owner:S.me.name})}
function logout(){localStorage.removeItem(TOKKEY);S.tok=S.me=null;authUI()}
function setView(v,o){S.v=v;if(o)S.cur=o;$('#fab').classList.toggle('hide',v!=='others');
 document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));document.querySelectorAll('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));
 ({tree:treeUI,coll:collUI,others:othersUI})[v]()}
const refresh=()=>setView(S.v);

/* ===== auth: only the avatar BACKGROUND is chosen (everyone is the duck) ===== */
let mode='login',abg=BGS[0];
function authUI(){const su=mode==='signup',a=$('#auth'),u0=$('#u')?.value||'',p0=$('#p')?.value||'';['#top','#views','#nav'].forEach(s=>$(s).classList.add('hide'));a.classList.remove('hide');
 a.innerHTML=`<div style="display:grid;place-items:center">${AV(su?abg:BGS[0],110)}</div><h1>Deco My Tree</h1><div class="sub">${su?'Create your account':'Welcome back!'}</div>
 ${su?`<b style="font-size:13px">Pick your background</b><div class="sw">${swatches(BGS,abg)}</div>`:''}
 <input class="inp" id="u" placeholder="Username" maxlength="16" autocomplete="username"><input class="inp" id="p" type="password" placeholder="Password" autocomplete="${su?'new-password':'current-password'}">
 <button class="btn" style="width:100%" onclick="doAuth()">${su?'Create account':'Log in'}</button>
 <div class="hint">${su?'Already have an account? <a onclick="mode=\'login\';authUI()">Log in</a>':'New here? <a onclick="mode=\'signup\';authUI()">Create a new account</a>'}</div>`;
 $('#u').value=u0;$('#p').value=p0;if(su)pickSw(a,c=>{abg=c;$('.av').style.background=c})}
async function doAuth(){const r=await call(mode,{name:$('#u').value.trim(),pass:$('#p').value,bg:abg});if(r){S.tok=r.token;localStorage.setItem(TOKKEY,r.token);boot()}}

/* ===== tree ===== */
async function treeUI(){const el=$('#v-tree'),{owner,pw}=S.cur,mine=owner===S.me.name;
 if(mine&&!S.me.tree){el.innerHTML=`<div class="mid"><div>${IM('icons/tree.png','🌲',96)}<h3>No tree yet</h3><p>Grow your own and let friends decorate it.</p><button class="btn" style="font-size:17px;padding:16px 26px" onclick="communityUI()">＋ Make your own tree</button></div></div>`;return}
 const t=await call('tree',{owner,pw});if(!t||!t.orn)return setView('others');S.t=t;
 const col=K.COLS[t.col],o=S.me.owned,li=o.find(x=>x[0]==='l'),wx=o.find(x=>x[0]==='w');
 const sl=POS.map((p,i)=>{const x=t.orn[i],st=`left:${p[0]}%;top:${p[1]}%`;if(!x)return `<div class="slot empty" style="${st}"></div>`;
  return `<div class="slot" style="${st}" onclick="orn(${i})">${x.img?`<img class="circ" src="${x.img}">`:x.pend?'<span class="em">⏳</span>':IM('ornaments/'+x.o+'.png',EMO[x.o],0)}${x.msg?'<i class="cm">💬</i>':''}</div>`}).join('');
 const gifts=['#e53935','#3b82f6','#a855f7','#f5b301'].slice(0,o.includes('g-pack')?4:2).map((c,i)=>`<div class="pres" style="background:${c};${i%2?'right':'left'}:${4+i*8}%;transform:rotate(${i%2?6:-5}deg)"></div>`).join('');
 const snow=wx?Array.from({length:22},()=>`<i style="left:${Math.random()*100}%;animation-duration:${5+Math.random()*6}s;animation-delay:-${Math.random()*8}s;font-size:${10+Math.random()*12}px">${WE[wx]}</i>`).join(''):'';
 el.innerHTML=`<div class="tname">${esc(t.name)}<small>${mine?'Your tree':'by '+esc(t.owner)}${t.locked?' 🔒':''}</small>${t.tg?`<a class="tgp" href="${esc(t.tg)}" target="_blank" rel="noopener">${IM('icons/telegram.png','✈️',16)}View on Telegram</a>`:''}</div><div class="weather">${snow}</div>
 <div class="stage"><div class="tree ${li?'lights':''}" style="--c1:${col[0]};--c2:${col[1]};--lg:${LC[li]||'#fff'}"><div class="tier t1"></div><div class="tier t2"></div><div class="tier t3"></div><div class="trunk"></div><span class="topstar">${IM('ornaments/star.png','⭐',0)}</span>${sl}${gifts}</div></div>
 <div class="dock">${mine?'<button class="btn big ghost" disabled style="opacity:1">🎄 This is your tree</button>':`<button class="nv" onclick="setView('others')">‹</button><button class="btn big" onclick="addUI()">＋ Add ornament</button>`}</div>`}
function orn(i){const x=S.t.orn[i];modal(`<div style="text-align:center"><div style="display:grid;place-items:center">${x.img?`<img class="circ" style="width:120px" src="${x.img}">`:IM('ornaments/'+x.o+'.png',EMO[x.o],120)}</div><h2 style="margin-top:10px">from ${esc(x.by)}</h2><p style="font-weight:700;color:var(--t2)">${x.msg?esc(x.msg):'No message'}</p>${x.pend?'<p class="note">⏳ Waiting for moderator approval</p>':''}</div>`)}
function addUI(){let sel=null,img=null;const t=S.t,reg=K.REG[Core.slug(t.tg)],c2=K.COLS[t.col][1];
 modal(`<h2>Hang something 🎄</h2><div class="grid5">${K.ORN.map((x,i)=>`<button data-i="${i}">${IM('ornaments/'+x+'.png',EMO[x],0)}</button>`).join('')}<button data-i="up"><span class="up">＋</span></button></div><div class="nm2" id="nm">Choose one</div>
 <div id="upz" class="hide"><div class="warn">⚠ Your image is reviewed by a moderator before others see it. NSFW content = permanent ban.</div><input type="file" accept="image/*" id="f" class="inp"><label class="chk"><input type="checkbox" id="ag"> I agree to the review &amp; the rules</label></div>
 <input class="inp" id="msg" maxlength="140" placeholder="Leave a message on this tree">${reg?`<div class="task">💬 Leave a message to unlock the <b style="color:${c2}">${esc(reg)}</b> collectible</div>`:''}
 <button class="btn" style="width:100%;margin-top:6px" id="go">Hang it (+5 XP)</button>`,m=>{
  m.querySelectorAll('.grid5 button').forEach(b=>b.onclick=()=>{m.querySelectorAll('.grid5 button').forEach(x=>x.classList.toggle('on',x===b));sel=b.dataset.i;m.querySelector('#upz').classList.toggle('hide',sel!=='up');m.querySelector('#nm').textContent=sel==='up'?'Upload your own':K.ORN[sel]});
  m.querySelector('#f').onchange=e=>e.target.files[0]&&pic(e.target.files[0],96,1,d=>img=d);
  m.querySelector('#go').onclick=async()=>{if(sel===null)return toast('Pick an ornament');const d={owner:t.owner,pw:S.cur.pw,msg:m.querySelector('#msg').value};
   if(sel==='up'){if(!m.querySelector('#ag').checked||!img)return toast('Choose an image and accept the rules');d.img=img}else d.o=K.ORN[sel];
   const r=await call('addOrn',d);if(!r)return;m.remove();toast(r.got?'🎁 '+r.got+' collectible unlocked!':'+5 XP · +10 coins');treeUI()}})}

/* ===== my community (Trees tab, bottom right): image, name, colour, Telegram, lock, hide ===== */
async function communityUI(){const t=S.me.tree?await call('tree',{owner:S.me.name}):{};if(!t)return;let col=t.col||'Green',img;
 modal(`<h2>🌲 My community</h2><div class="cprev"><div class="rav" id="pv"></div><div><button class="btn ghost sm" id="pi">Upload image</button><button class="btn ghost sm" id="pr">Remove image</button></div></div><input type="file" accept="image/*" id="pf" class="hide">
 <input class="inp" id="tn" maxlength="24" placeholder="Community / tree name" value="${esc(t.name||'')}"><b style="font-size:13px">Colour</b><div class="sw">${swatches(Object.keys(K.COLS),col)}</div>
 <input class="inp" id="tt" placeholder="Telegram link  https://t.me/yourchannel" value="${esc(t.tg||'')}"><input class="inp" id="tp" type="password" placeholder="${t.locked?'New password (empty = keep)':'Lock with a password (8+ chars, optional)'}">
 ${t.locked?'<label class="chk"><input type="checkbox" id="ul"> Remove the password lock</label>':''}<label class="chk"><input type="checkbox" id="hd" ${t.hide?'checked':''}> Hide my tree from the Trees list</label>
 <p class="note" style="margin-bottom:10px">🔒 Locked trees never show the Telegram link. Registered channels unlock a collectible.</p><button class="btn" id="sv" style="width:100%">${S.me.tree?'Save':'Plant it'}</button>`,m=>{
  const draw=()=>{const [c1,c2]=K.COLS[col],v=img===undefined?t.img:img,pv=m.querySelector('#pv');pv.style.setProperty('--c1',c1);pv.style.setProperty('--c2',c2);pv.innerHTML=v?`<img src="${v}">`:IM('icons/tree.png','🎄',0)};draw();
  pickSw(m,c=>{col=c;draw()});m.querySelector('#pi').onclick=()=>m.querySelector('#pf').click();m.querySelector('#pr').onclick=()=>{img='';draw()};
  m.querySelector('#pf').onchange=e=>e.target.files[0]&&pic(e.target.files[0],160,1,d=>{img=d;draw()});
  m.querySelector('#sv').onclick=async()=>{const r=await call('saveTree',{name:m.querySelector('#tn').value,col,tg:m.querySelector('#tt').value.trim(),img,pw:m.querySelector('#tp').value,unlock:m.querySelector('#ul')?.checked,hide:m.querySelector('#hd').checked});
   if(!r)return;m.remove();if(r.reg)toast('🎁 '+r.reg+' collectible unlocked!');refresh()}})}

/* ===== trees tab ===== */
async function othersUI(){const r=await call('list');if(!r)return;const p=P[Math.random()*P.length|0];
 $('#v-others').innerHTML=`<div class="spons" onclick="open44()"><div class="pic">🎁<img src="images/44store/${p[2]}" onerror="this.remove()"><span class="tag">SPONSORED</span></div><div class="inf"><span class="adtag">44 STORE · AD</span><div class="nm">${esc(p[0])}</div><div><span class="old">${fmt(p[1])}</span> <span class="pct">-20%</span></div><div><span class="sale">${fmt(p[1]*.8)}</span></div></div></div>
 <div class="h2" style="margin-bottom:10px">Community trees</div>${r.trees.map(x=>{const[c1,c2]=K.COLS[x.col];return `<div class="row" style="--c1:${c1};--c2:${c2}" onclick="openTree('${x.owner}',${x.locked})"><div class="rav">${x.img?`<img src="${x.img}">`:IM('icons/tree.png','🎄',0)}</div>
  <div class="nm"><div>${esc(x.name)}</div><small>${AV(x.bg,20)}${esc(x.owner)}${x.hidden?' · 🙈 hidden':''}</small></div>${x.tg?`<a class="tg" href="${esc(x.tg)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${IM('icons/telegram.png','✈️',18)}Telegram</a>`:''}${x.locked?'<span>🔒</span>':''}</div>`}).join('')||'<p class="note">No trees yet. Be the first!</p>'}`}
function openTree(o,locked){if(!locked||o===S.me.name)return setView('tree',{owner:o});
 modal(`<h2>🔒 Private tree</h2><input class="inp" id="pp" type="password" placeholder="Password"><button class="btn" style="width:100%" id="ok">Unlock</button>`,m=>m.querySelector('#ok').onclick=()=>{const pw=m.querySelector('#pp').value;m.remove();setView('tree',{owner:o,pw})})}
function open44(){const d=document.createElement('div');d.id='store44';d.innerHTML='<iframe src="44.html" title="44 Store"></iframe><button class="x" onclick="this.parentNode.remove()">✕</button>';$('#app').appendChild(d)}

/* ===== collectibles: 2D images, unlocked by commenting on that community's tree ===== */
async function collUI(){const r=await call('colls');if(!r)return;S.colls=r.colls;const got=r.colls.filter(c=>c.got).length;
 $('#v-coll').innerHTML=`<div class="ctop"><div><div class="h2">Collectibles</div><div class="note">Leave a message on a community's tree to unlock it</div></div><div class="cbig">${got}<span>/${r.colls.length}</span></div></div>
 <div class="cgrid">${r.colls.map((c,i)=>{const[c1,c2]=K.COLS[c.col];return `<div class="cc ${c.got?'':'lock'}" style="--c1:${c1};--c2:${c2}" onclick="collView(${i})"><div class="cf"><div class="ci">${IM('collectibles/'+c.slug+'.jpg','🎁',0)}<b>${esc(c.name)}</b></div></div>${c.got?'':'<div class="q">?</div>'}${c.gold?'<span class="badge">✦ GOLD</span>':''}</div>`}).join('')}</div>
 ${r.colls.length?'':'<p class="note">No registered communities have a tree yet.</p>'}<p class="note" style="margin-top:14px;text-align:center">Win golden versions on the spin wheel 🎡</p>`}
function collView(i){const c=S.colls[i],c2=K.COLS[c.col][1];
 modal(`<div style="text-align:center"><h2>${esc(c.name)}${c.gold?' ✦':''}</h2><div style="display:grid;place-items:center;border-radius:20px;padding:8px;background:linear-gradient(135deg,${K.COLS[c.col][0]}33,${c2}33)">${IM('collectibles/'+c.slug+'.jpg','🎁',0,'big-img')}</div>
 ${c.got?`<div class="task">✅ Unlocked${c.mine?' · your own community':''}</div>`:`<div class="task">Comment on <b style="color:${c2}">${esc(c.name)}</b>'s tree</div><button class="btn" style="width:100%" onclick="this.closest('.mask').remove();openTree('${c.owner}',${c.locked})">Go to tree</button>`}</div>`)}

/* ===== store / spin / settings (top-right stack) ===== */
function storeUI(){modal(`<h2>🛍 Store</h2>${SH.map(s=>`<div class="item">${IM('shop/'+s[0]+'.jpg',s[3],56,'sq')}<b>${s[1]}<small>${s[2]}</small></b><button class="btn" data-id="${s[0]}">${S.me.owned.includes(s[0])?'Owned':K.SHOP[s[0]]+' 🪙'}</button></div>`).join('')}`,m=>m.querySelectorAll('[data-id]').forEach(b=>b.onclick=async()=>{
 if(S.me.owned.includes(b.dataset.id))return;const r=await call('buy',{id:b.dataset.id});if(r){b.textContent='Owned';toast('Unlocked!');if(S.v==='tree')treeUI()}}))}
let rot=0;
function spinUI(){modal(`<h2 style="text-align:center">🎡 Spin the wheel</h2><div class="ww"><div class="ptr">▼</div><div class="wheel" id="wh" style="background:conic-gradient(${WC.map((c,i)=>`${c} ${i*45}deg ${i*45+45}deg`).join(',')})">${K.WHEEL.map((w,i)=>`<span style="transform:translate(-50%,-50%) rotate(${i*45+22.5}deg) translateY(calc(var(--R)*-1))">${w==='G'?'✦ GOLD':w===0?'TRY':'🪙'+w}</span>`).join('')}</div></div>
 <p style="text-align:center;font-weight:700;margin-bottom:10px">50 🪙 per spin · coins or a golden collectible</p><button class="btn" style="width:100%" id="sp">Spin</button>`,m=>m.querySelector('#sp').onclick=async function(){
  const r=await call('spin',{},1);if(!r)return;this.disabled=true;rot+=360*6+(360-(r.seg+.5)*45)-(rot%360);$('#wh').style.transform=`rotate(${rot}deg)`;
  setTimeout(()=>{S.me=r.me;paintTop();toast(r.msg);this.disabled=false},5200)})}
function settingsUI(){modal(`<h2>⚙️ Settings</h2><p style="font-weight:700;margin-bottom:12px">Signed in as <b>${esc(S.me.name)}</b></p><b style="font-size:13px">Avatar background</b><div class="sw">${swatches(BGS,S.me.bg)}</div>
 <p class="note" style="margin-bottom:12px">Community image, Telegram link and privacy live in the Trees tab → “My community”.</p><button class="btn" style="width:100%" onclick="this.closest('.mask').remove();logout()">Log out</button>`,m=>pickSw(m,c=>call('profile',{bg:c})))}
Promise.resolve(typeof READY!=='undefined'?READY:0).then(init);
