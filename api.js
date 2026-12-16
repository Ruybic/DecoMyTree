/* PRODUCTION backend: talks to /api (Vercel function + Upstash Redis) */
const TOKKEY='dmt_tok';
const API=async(a,d,t)=>{const r=await fetch('/api',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({a,d,t})});
 const j=await r.json().catch(()=>({err:'Server error'}));if(!r.ok)throw j.err;return j};
