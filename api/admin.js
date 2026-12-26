// Client dashboard API. Protected by ADMIN_TOKEN env (set in Vercel settings,
// never in chat). Shows each tenant's documents, promise registry and layers.
// Documents are code/env-fed in this demo; the dashboard makes that visible
// instead of hiding it, and is the surface a DB-backed editor plugs into.
const {TENANTS,PROMISE_REGISTRY}=require("./_lib");
module.exports=(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  const token=process.env.ADMIN_TOKEN;
  if(!token) return res.status(503).json({error:"ADMIN_TOKEN not configured in Vercel settings"});
  const given=(req.headers.authorization||"").replace(/^Bearer /,"");
  if(given!==token) return res.status(401).json({error:"unauthorized"});
  const tenants={};
  for(const [name,docs] of Object.entries(TENANTS))
    tenants[name]=docs.map(d=>({id:d.id,title:d.title,section:d.section,owner:d.owner,status:d.status,reviewBy:d.reviewBy}));
  res.status(200).json({tenants,promiseRegistry:PROMISE_REGISTRY.map(p=>({id:p.id,label:p.label})),
    layers:["identity","conversation","knowledge","retrieval","answer","promise-firewall","actions","human-handoff","memory","measurement"],
    ticketEmail:process.env.RESEND_API_KEY?"configured":"pending RESEND_API_KEY",
    llm:process.env.GROQ_API_KEY?"groq":(process.env.GEMINI_API_KEY?"gemini":"deterministic-rag")});
};
