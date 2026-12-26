// Client dashboard API (paid-client): document CRUD, promise registry,
// ticket inbox, measurement events, export/import. Protected by ADMIN_TOKEN
// set by the owner in Vercel settings, never in chat. Persistence is
// Supabase when SUPABASE_URL + SUPABASE_SERVICE_KEY are set, else in-memory
// per instance (reported honestly in the response).
const {getStore,loadStore,persistStore,recordEvent}=require("./_lib");
module.exports=async(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  const token=process.env.ADMIN_TOKEN;
  if(!token) return res.status(503).json({error:"ADMIN_TOKEN not configured in Vercel settings",
    setup:["Vercel project > Settings > Environment Variables","Add ADMIN_TOKEN (long random value)","Add SUPABASE_URL + SUPABASE_SERVICE_KEY for durable database","Add RESEND_API_KEY for ticket auto-email","Redeploy"]});
  const given=(req.headers.authorization||"").replace(/^Bearer /,"");
  if(given!==token) return res.status(401).json({error:"unauthorized"});
  const s=await loadStore();
  const body=req.body||{};
  if(req.method==="GET"){
    return res.status(200).json({tenants:s.tenants,promiseRegistry:s.promises,
      tickets:s.tickets.slice(-100),events:s.events.slice(-100),actions:s.actions.slice(-100),
      persistence:s.persistence,
      layers:["identity","conversation","knowledge","retrieval","answer","promise-firewall","actions","human-handoff","memory","measurement"],
      ticketEmail:process.env.RESEND_API_KEY?"configured":"pending RESEND_API_KEY",
      llm:process.env.GROQ_API_KEY?"groq":(process.env.GEMINI_API_KEY?"gemini":"deterministic-rag")});
  }
  const tenant=body.tenant==="invoice"?"invoice":"store";
  if(req.method==="POST"&&body.op==="upsert-doc"){
    const d=body.doc||{};
    if(!d.id||!d.title||!d.text||!d.owner) return res.status(400).json({error:"doc id, title, text, owner required"});
    const doc={id:String(d.id).slice(0,60),title:String(d.title).slice(0,160),section:String(d.section||"§1").slice(0,40),
      owner:String(d.owner).slice(0,80),status:["live","review-soon","quarantined-expired","quarantined-no-owner"].includes(d.status)?d.status:"live",
      reviewBy:String(d.reviewBy||"").slice(0,40),text:String(d.text).slice(0,4000),
      keywords:Array.isArray(d.keywords)?d.keywords.map(String).slice(0,30):[]};
    const i=s.tenants[tenant].findIndex(x=>x.id===doc.id);
    if(i>=0)s.tenants[tenant][i]=doc;else s.tenants[tenant].push(doc);
    recordEvent("doc-upsert",{tenant,id:doc.id});await persistStore();
    return res.status(200).json({ok:true,doc,persistence:s.persistence});
  }
  if(req.method==="POST"&&body.op==="delete-doc"){
    s.tenants[tenant]=s.tenants[tenant].filter(x=>x.id!==body.id);
    recordEvent("doc-delete",{tenant,id:body.id});await persistStore();
    return res.status(200).json({ok:true});
  }
  if(req.method==="POST"&&body.op==="review-doc"){
    const d=s.tenants[tenant].find(x=>x.id===body.id);
    if(!d) return res.status(404).json({error:"doc not found"});
    d.status="live";d.reviewBy=String(body.reviewBy||"Reviewed").slice(0,40);
    recordEvent("doc-review",{tenant,id:d.id});await persistStore();
    return res.status(200).json({ok:true,doc:d});
  }
  if(req.method==="POST"&&body.op==="upsert-promise"){
    const p=body.promise||{};
    if(!p.id||!p.label) return res.status(400).json({error:"promise id and label required"});
    const item={id:String(p.id).slice(0,60),label:String(p.label).slice(0,200),pattern:String(p.pattern||"").slice(0,200)};
    const i=s.promises.findIndex(x=>x.id===item.id);
    if(i>=0)s.promises[i]=item;else s.promises.push(item);
    recordEvent("promise-upsert",{id:item.id});await persistStore();
    return res.status(200).json({ok:true,promise:item});
  }
  if(req.method==="POST"&&body.op==="import"){
    if(body.tenants){if(typeof body.tenants!=="object"||!Array.isArray(body.tenants.store)||!Array.isArray(body.tenants.invoice))return res.status(400).json({error:"tenants.store and tenants.invoice arrays required"});s.tenants=body.tenants;}
    if(body.promises){if(!Array.isArray(body.promises))return res.status(400).json({error:"promises array required"});s.promises=body.promises;}
    recordEvent("import",{});await persistStore();
    return res.status(200).json({ok:true});
  }
  return res.status(400).json({error:"unknown op"});
};
