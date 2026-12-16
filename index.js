const {Redis}=require('@upstash/redis'),crypto=require('crypto'),Core=require('../public/core.js');
const r=new Redis({url:process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL,token:process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN});
const run=Core({
 get:k=>r.get(k),set:(k,v)=>r.set(k,v),
 list:async p=>{const ks=await r.keys(p+'*');return ks.length?(await r.mget(...ks)).filter(Boolean):[]},
 rand:()=>crypto.randomBytes(24).toString('hex'),
 hash:async s=>crypto.scryptSync(String(s),process.env.HASH_SALT||'dmt-change-me',32).toString('hex'),
 admin:process.env.ADMIN_KEY});
module.exports=async(req,res)=>{
 if(req.method!=='POST')return res.status(405).end();
 const{a,d,t}=req.body||{};
 try{res.json(await run(a,d,t))}catch(e){e&&e.m?res.status(400).json({err:e.m}):(console.error(e),res.status(500).json({err:'Server error'}))}};
