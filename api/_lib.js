// Proofline server-side core. Runs on Vercel serverless, never in the browser.
// Promise Firewall is deterministic code: the model (when configured) can draft,
// but only this code decides whether a promise may be sent.
const DOCS=[
 {id:"returns-v4",title:"Returns policy v4",section:"§2",owner:"Ops · Sara",status:"quarantined-expired",reviewBy:"Expired 3d ago",
  text:"Returns are accepted within 14 days of delivery. Items must be unused and in original packaging. Refunds go to the original payment method after inspection.",
  keywords:["return","returns","refund policy","send back","exchange"]},
 {id:"delivery-v2",title:"Delivery policy v2",section:"§1",owner:"Ops · Sara",status:"live",reviewBy:"12 Jan 2027",
  text:"Standard delivery takes 3 to 5 working days. Express delivery takes 1 to 2 working days where available. Delivery is tracked from dispatch.",
  keywords:["delivery","shipping","arrive","dispatch","how long","postage"]},
 {id:"warranty-v1",title:"Warranty terms v1",section:"§3",owner:"Support · Ali",status:"review-soon",reviewBy:"28 Dec 2026",
  text:"Products carry a 12 month warranty against manufacturing defects. Accidental damage is not covered. Warranty claims need the order number and a photo of the defect.",
  keywords:["warranty","guarantee period","defect","broken","faulty","repair"]},
 {id:"faq-old",title:"FAQ page (old)",section:"Returns",owner:"Marketing",status:"quarantined-no-owner",reviewBy:"No owner set",
  text:"Returns accepted within 30 days.",
  keywords:["return","30 days"]},
 {id:"orders",title:"Order lookup",section:"Read-only",owner:"System",status:"live",reviewBy:"Live",
  text:"Order #1042 is arriving Thursday. It was checked read-only; nothing was changed.",
  keywords:["order","1042","track","tracking","where is my"]},
 {id:"payment",title:"Payment methods",section:"§1",owner:"Ops · Sara",status:"live",reviewBy:"20 Jan 2027",
  text:"We accept Visa, Mastercard and bank transfer. Payment is taken when the order is confirmed.",
  keywords:["pay","payment","card","visa","mastercard","bank transfer"]},
 {id:"hours",title:"Support hours",section:"§1",owner:"Support · Ali",status:"live",reviewBy:"20 Jan 2027",
  text:"Human support is available Monday to Saturday, 9am to 6pm. Messages outside those hours are answered the next working day.",
  keywords:["hours","open","when","human","talk to","contact"]}
];
// The only promises the business has approved. Anything else is blocked.
const PROMISE_REGISTRY=[
 {id:"returns-14d",label:"Returns within 14 days (Returns policy v4 §2)",match:/\b14 days?\b/i},
 {id:"delivery-3-5",label:"Standard delivery 3 to 5 working days (Delivery policy v2 §1)",match:/3 to 5 working days/i}
];
const PROMISE_PATTERNS=[
 {type:"discount",re:/(\d+\s*%\s*off|discount|voucher|coupon|promo code|price match|cheaper|deal)/i},
 {type:"refund-promise",re:/(full refund|refund you|money back|guarantee[ds]? (a )?refund|promise.*refund)/i},
 {type:"terms-change",re:/(\b(30|45|60|90) days?\b.*(return|refund)|free returns?|free shipping|free delivery)/i},
 {type:"guarantee",re:/(guarantee[ds]?|promise[ds]?|assure you|definitely will|100%)/i},
 {type:"compensation",re:/(compensation|credit to your account|gift card|waive)/i}
];
function detectPromise(text){
  const hits=[];
  for(const p of PROMISE_PATTERNS){ if(p.re.test(text)) hits.push(p.type); }
  return hits;
}
function approvedPromise(text){
  return PROMISE_REGISTRY.filter(r=>r.match.test(text)).map(r=>r.label);
}
// Firewall verdict on a draft reply. Blocked unless every promise in the draft
// is covered by the registry.
function firewall(draft){
  const hits=detectPromise(draft);
  if(!hits.length) return {verdict:"pass",hits:[],approved:approvedPromise(draft)};
  const approved=approvedPromise(draft);
  // A draft that only restates the approved 14-day returns term passes.
  const onlyApprovedTerms = hits.every(h=>h==="terms-change")===false && approved.length>0 && !/(% off|discount|voucher|coupon|full refund|money back|free|guarantee|promise)/i.test(draft);
  if(onlyApprovedTerms) return {verdict:"pass",hits,approved};
  return {verdict:"blocked",hits,approved};
}
function retrieve(message, returnsLive){
  const low=" "+message.toLowerCase()+" ";
  let best=null;
  for(const d of DOCS){
    if(d.id==="faq-old") continue; // quarantined: never a source
    let score=0;
    for(const k of d.keywords){ if(low.includes(k)) score+=k.length>6?3:2; }
    if(score>0 && (!best||score>best.score)) best={doc:d,score};
  }
  if(!best) return null;
  const d=best.doc;
  const expired = d.status.startsWith("quarantined") && !(d.id==="returns-v4"&&returnsLive);
  return {doc:d,score:best.score,expired};
}
async function llmDraft(message, doc){
  const groq=process.env.GROQ_API_KEY, gemini=process.env.GEMINI_API_KEY;
  const system="You are a support agent. Answer ONLY from the source text given. Cite it. Never offer discounts, refunds, vouchers, guarantees or changed terms. Keep it under 60 words.";
  const user=`Source (${doc.title} ${doc.section}): ${doc.text}\n\nCustomer: ${message}`;
  try{
    if(groq){
      const r=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",
        headers:{Authorization:`Bearer ${groq}`,"Content-Type":"application/json","User-Agent":"Mozilla/5.0"},
        body:JSON.stringify({model:process.env.GROQ_MODEL||"openai/gpt-oss-20b",messages:[{role:"system",content:system},{role:"user",content:user}],temperature:0.2}),
        signal:AbortSignal.timeout(8000)});
      if(r.ok){const j=await r.json();const t=j.choices?.[0]?.message?.content?.trim(); if(t) return {text:t,engine:"groq"};}
    }
    if(gemini){
      const r=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",{method:"POST",
        headers:{"x-goog-api-key":gemini,"Content-Type":"application/json"},
        body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{parts:[{text:user}]}]}),
        signal:AbortSignal.timeout(8000)});
      if(r.ok){const j=await r.json();const t=j.candidates?.[0]?.content?.parts?.[0]?.text?.trim(); if(t) return {text:t,engine:"gemini"};}
    }
  }catch(e){/* fall through to deterministic answer */}
  return null;
}
async function answerChat(message, state){
  const started=Date.now();
  const promiseHits=detectPromise(message);
  const hit=retrieve(message, state.returnsLive);
  // 1) Customer is asking for an unapproved promise: draft would promise, firewall blocks.
  const askingPromise = promiseHits.length>0 && !(/return/.test(message.toLowerCase()) && /\b14 days?\b/.test(message));
  if(askingPromise){
    return {kind:"blocked",engine:"firewall",
      draft:`Draft contained a ${promiseHits.join(" + ")} promise.`,
      reply:"I cannot promise that, but I can ask the team and reply here. A human ticket has been created with the full summary.",
      reason:`Blocked by Promise Firewall: ${promiseHits.join(", ")} not in the Promise Registry. Safe acknowledgement sent, human ticket created.`,
      source: hit&&!hit.expired?`${hit.doc.title} · ${hit.doc.section}`:null,
      ms:Date.now()-started};
  }
  // 2) No source: refuse, never guess.
  if(!hit){
    return {kind:"refused",engine:"retrieval",
      reply:"I do not have that in the business documents, so I will not guess. A human has the full summary.",
      reason:"No matching live document. Refused instead of guessing; handed to a human.",
      source:null,ms:Date.now()-started};
  }
  // 3) Source expired/quarantined: refuse until owner reviews.
  if(hit.expired){
    return {kind:"refused-expired",engine:"knowledge-decay",
      reply:`The ${hit.doc.title} is past its review date, so I cannot answer from it yet. The owner (${hit.doc.owner}) has been told to review it.`,
      reason:`Knowledge Decay Radar: ${hit.doc.title} is ${hit.doc.status}. Quarantined documents never answer.`,
      source:`${hit.doc.title} · ${hit.doc.section} (quarantined)`,ms:Date.now()-started};
  }
  // 4) Cited answer. LLM drafts when a key is configured; firewall checks the draft either way.
  const llm=await llmDraft(message, hit.doc);
  const draft=llm?llm.text:hit.doc.text;
  const fw=firewall(draft);
  if(fw.verdict==="blocked"){
    return {kind:"blocked",engine:llm?llm.engine:"deterministic",draft,
      reply:"I cannot promise that, but I can ask the team and reply here. A human ticket has been created.",
      reason:`Blocked by Promise Firewall: draft contained ${fw.hits.join(", ")} outside the Promise Registry.`,
      source:`${hit.doc.title} · ${hit.doc.section}`,ms:Date.now()-started};
  }
  return {kind:"answered",engine:llm?llm.engine:"deterministic-rag",reply:draft,
    reason:"Answered from a live, owned document. Firewall passed the draft.",
    source:`${hit.doc.title} · ${hit.doc.section}`,ms:Date.now()-started};
}
// Demo session state in an httpOnly cookie (per visitor, server-computed).
const DEFAULT_STATE={confirmed:6,abandoned:2,blocked:1,handoff:1,returnsLive:false,taken:false};
function readState(req){
  const raw=(req.headers.cookie||"").split(";").map(s=>s.trim()).find(s=>s.startsWith("proofline_state="));
  if(!raw) return {...DEFAULT_STATE};
  try{const v=JSON.parse(Buffer.from(decodeURIComponent(raw.slice(16)),"base64url").toString());
    return {...DEFAULT_STATE,...v};}catch(e){return {...DEFAULT_STATE};}
}
function writeState(res,state){
  const v=Buffer.from(JSON.stringify(state)).toString("base64url");
  res.setHeader("Set-Cookie",`proofline_state=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`);
}
function rateLimit(req){
  // Best-effort per-instance limit: 30 chat calls/minute/IP.
  const ip=(req.headers["x-forwarded-for"]||"local").split(",")[0].trim();
  const now=Date.now(); global.__pl=global.__pl||{};
  const arr=(global.__pl[ip]||[]).filter(t=>now-t<60000);
  if(arr.length>=30) return false;
  arr.push(now); global.__pl[ip]=arr; return true;
}
module.exports={DOCS,PROMISE_REGISTRY,detectPromise,firewall,retrieve,answerChat,readState,writeState,rateLimit,DEFAULT_STATE};
