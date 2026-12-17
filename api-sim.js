/* SIMULATION backend: runs the SAME core.js in the browser on localStorage. No server needed.
   Open sim.html. Tap the 🧪 button to switch user, add users, approve images, reset. */
const TOKKEY='dmt_sim_tok',PASS='test1234';
const E={get:async k=>JSON.parse(localStorage.getItem('sim:'+k)||'null'),set:async(k,v)=>localStorage.setItem('sim:'+k,JSON.stringify(v)),
 list:async p=>Object.keys(localStorage).filter(k=>k.startsWith('sim:'+p)).map(k=>JSON.parse(localStorage.getItem(k))),
 rand:()=>[...crypto.getRandomValues(new Uint32Array(4))].join('-'),
 hash:async s=>{if(crypto.subtle){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('sim'+s));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}let h=5381;for(const c of 'sim'+s)h=h*33^c.charCodeAt(0);return String(h>>>0)},
 admin:'sim'};
const run=Core(E);
const API=async(a,d,t)=>{try{return await run(a,d,t)}catch(e){throw e&&e.m?e.m:String(e)}};
const BG=['#b7e2bf','#ffd54f','#8ecdf7','#ffb88c','#e79bd6','#c3a6f5'];
async function mk(name,col,slug,pw,hide){const r=await run('signup',{name,pass:PASS,bg:BG[Math.random()*6|0]});
 await run('saveTree',{name:slug?Core.K.REG[slug]:name+'’s tree',col,tg:slug?'https://t.me/'+slug:'',pw,hide},r.token);return r.token}
async function seed(){if(await E.get('seeded'))return;
 const z={};for(const[n,c,s,p]of[['Mimi','Green','mimi_study'],['Ziad','Red','class2027'],['Noor','Pink','nursing_squad'],['Omar','Blue',''],['Lina','Purple','telegram','secret123']])z[n]=await mk(n,c,s,p);
 await run('addOrn',{owner:'Mimi',o:'star',msg:'Merry Xmas!'},z.Ziad);await run('addOrn',{owner:'Mimi',o:'bell',msg:'Hi from Noor'},z.Noor);await run('addOrn',{owner:'Ziad',o:'cookie'},z.Omar);
 await E.set('seeded',1)}
const READY=seed().then(()=>{setTimeout(panelBtn,300)});
async function login(n){const t=E.rand();await E.set('s:'+t,n.toLowerCase());S.tok=t;localStorage.setItem(TOKKEY,t);document.querySelector('.mask.sim')?.remove();await call('me');boot()}
function panelBtn(){const b=document.createElement('button');b.textContent='🧪';b.style.cssText='position:fixed;left:8px;bottom:110px;z-index:999;width:46px;height:46px;border-radius:50%;background:#14231a;color:#fff;font-size:22px;box-shadow:0 3px 10px #0006';b.onclick=panel;document.body.appendChild(b)}
async function panel(){const us=await E.list('u:'),me=S.me&&S.me.name;
 const m=document.createElement('div');m.className='mask sim';m.style.position='fixed';m.innerHTML=`<div class="sheet"><h2>🧪 Test mode</h2><p class="note" style="margin-bottom:8px">Sim passwords are <b>${PASS}</b>. Lina's tree password is <b>secret123</b>. Registered: ${Object.keys(Core.K.REG).join(', ')}</p>
 <b style="font-size:13px">Switch user (act as them)</b><div style="display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 14px">${us.map(u=>`<button class="btn sm ${u.name===me?'':'ghost'}" data-u="${u.name}">${u.name}${u.tree?' 🎄':''}</button>`).join('')}</div>
 <b style="font-size:13px">Add user</b><input class="inp" id="sn" placeholder="Username" maxlength="16"><select class="inp" id="ss"><option value="">No Telegram link</option>${Object.entries(Core.K.REG).map(([k,v])=>`<option value="${k}">Registered: ${v}</option>`).join('')}<option value="notreg">Unregistered channel</option></select>
 <select class="inp" id="sc">${Object.keys(Core.K.COLS).map(c=>`<option>${c}</option>`).join('')}</select><label class="chk"><input type="checkbox" id="sl"> Lock tree (password secret123)</label><button class="btn" id="sa" style="width:100%;margin-bottom:12px">Create &amp; switch</button>
 <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost sm" id="sx">+500 coins (me)</button><button class="btn ghost sm" id="sp2">Approve all pending images</button><button class="btn ghost sm" id="sr" style="color:#d32f2f">Reset everything</button></div></div>`;
 m.onclick=e=>{if(e.target===m)m.remove()};$('#app').appendChild(m);
 m.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>login(b.dataset.u));
 m.querySelector('#sa').onclick=async()=>{const n=m.querySelector('#sn').value.trim(),s=m.querySelector('#ss').value;if(!n)return toast('Enter a name');
  try{const r=await run('signup',{name:n,pass:PASS,bg:BG[0]});const sl=m.querySelector('#sl').checked;
   await run('saveTree',{name:s&&s!=='notreg'?Core.K.REG[s]:n+'’s tree',col:m.querySelector('#sc').value,tg:s?'https://t.me/'+(s==='notreg'?'random_chan':s):'',pw:sl?'secret123':''},r.token);login(n)}catch(e){toast(e.m||'Error')}};
 m.querySelector('#sx').onclick=async()=>{if(!me)return;const u=await E.get('u:'+me.toLowerCase());u.coins+=500;await E.set('u:'+me.toLowerCase(),u);await call('me');toast('+500 coins')};
 m.querySelector('#sp2').onclick=async()=>{for(const u of us)if(u.tree)await run('approve',{owner:u.name,key:'sim'});toast('Approved');refresh()};
 m.querySelector('#sr').onclick=()=>{if(confirm('Wipe all sim data?')){Object.keys(localStorage).filter(k=>k.startsWith('sim:')).forEach(k=>localStorage.removeItem(k));localStorage.removeItem(TOKKEY);location.reload()}}}
