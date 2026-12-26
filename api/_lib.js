// Env names: canonical names are preferred, common aliases are accepted so a
// dashboard naming difference cannot silently disable persistence/admin.
const ENV_ALIASES={
  SUPABASE_URL:["SUPABASE_URL","NEXT_PUBLIC_SUPABASE_URL","SUPABASE_PROJECT_URL"],
  SUPABASE_SERVICE_KEY:["SUPABASE_SERVICE_KEY","SUPABASE_SERVICE_ROLE_KEY","SUPABASE_SERVICE_ROLE","SUPABASE_SECRET_KEY","SUPABASE_KEY"],
  ADMIN_TOKEN:["ADMIN_TOKEN","PROOFLINE_ADMIN_TOKEN","ADMIN_SECRET"],
  RESEND_API_KEY:["RESEND_API_KEY","RESEND_KEY"],
  GROQ_API_KEY:["GROQ_API_KEY"],GEMINI_API_KEY:["GEMINI_API_KEY"],
  VISITOR_SECRET:["VISITOR_SECRET","PROOFLINE_VISITOR_SECRET"]
};
function env(name){
  for(const key of (ENV_ALIASES[name]||[name])){
    const v=process.env[key];
    if(typeof v==="string"&&v.trim()) return v.trim().replace(/^['"]|['"]$/g,"");
  }
  return undefined;
}
function supabaseUrl(){const u=env("SUPABASE_URL");return u?u.replace(/\/+$/,""):undefined;}
function configStatus(){
  return {supabaseUrl:Boolean(supabaseUrl()),supabaseServiceKey:Boolean(env("SUPABASE_SERVICE_KEY")),
    persistence:supabaseUrl()&&env("SUPABASE_SERVICE_KEY")?"supabase":"memory",
    adminToken:Boolean(env("ADMIN_TOKEN")),resendApiKey:Boolean(env("RESEND_API_KEY")),
    llm:env("GROQ_API_KEY")?"groq":(env("GEMINI_API_KEY")?"gemini":"deterministic-rag")};
}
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

// Per-client document sets. Each tenant answers ONLY from its own business
// documents: the invoice-chasing site must never answer from store policies,
// and the store demo must never quote invoice pricing. This is the client
// flow: feed the client's own documents, answers follow that business.
const INVOICE_DOCS=[
 {id:"inv-how",title:"Invoice Chasing — How it works",section:"Setup",owner:"Shehzad Akhtar",status:"live",reviewBy:"20 Jan 2027",
  text:"We connect to your Xero read-only and read open invoices; your ledger is never edited. You approve the chasing tone once (gentle, firm, final), then reminders run on schedule and every reminder includes a way to pay now.",
  keywords:["how does it work","how it works","setup","set up","connect","xero","get started","start","onboarding","integrate","integration"]},
 {id:"inv-pricing",title:"Invoice Chasing — Pricing",section:"Plans",owner:"Shehzad Akhtar",status:"live",reviewBy:"20 Jan 2027",
  text:"Free Demo is $0 with a test ledger. Starter is $79 per month founding rate for up to 50 open invoices, 1 ledger and 2 users. Growth is $129 per month for up to 150 invoices. Scale is $249 per month for up to 400 invoices and 2 ledgers. Setup is included.",
  keywords:["price","pricing","cost","how much","plan","plans","starter","growth","scale","monthly","fee","charge"]},
 {id:"inv-pilot",title:"Invoice Chasing — Paid pilot",section:"Pilot terms",owner:"Shehzad Akhtar",status:"live",reviewBy:"20 Jan 2027",
  text:"On the paid pilot you pay your plan rate for month one. If you continue, month two is covered by that payment. Normal monthly billing resumes in month three.",
  keywords:["pilot","trial","month one","month two","first month","test it","try"]},
 {id:"inv-approval",title:"Invoice Chasing — Owner approval",section:"Safety",owner:"Shehzad Akhtar",status:"live",reviewBy:"20 Jan 2027",
  text:"Gentle reminders can run on schedule, but firm steps wait in your approval queue. Nothing firm is sent to your client until you approve it.",
  keywords:["approve","approval","firm","control","send automatically","automatic","permission","review before"]},
 {id:"inv-paid",title:"Invoice Chasing — Paid-invoice protection",section:"Safety",owner:"Shehzad Akhtar",status:"live",reviewBy:"20 Jan 2027",
  text:"Chasing stops when payment is recorded in Xero, so a paid invoice is never chased.",
  keywords:["already paid","paid invoice","client paid","payment lands","stop chasing","never chased"]},
 {id:"inv-dispute",title:"Invoice Chasing — Disputes and replies",section:"Safety",owner:"Shehzad Akhtar",status:"live",reviewBy:"20 Jan 2027",
  text:"Replies are read for you: payment promises are spotted and tracked, and a customer query or dispute pauses the reminder ladder until a human decides.",
  keywords:["dispute","query","reply","replies","promise to pay","payment promise","complaint","argue"]},
 {id:"inv-old-note",title:"Old onboarding note (2025)",section:"Setup",owner:"Marketing",status:"quarantined-no-owner",reviewBy:"No owner set",
  text:"Email us your spreadsheet and we will chase from that.",
  keywords:["spreadsheet","old setup guide"]}
];
const TENANTS={store:DOCS,invoice:INVOICE_DOCS};

// The only promises the business has approved. Anything else is blocked.
const PROMISE_REGISTRY=[
 {id:"returns-14d",label:"Returns within 14 days (Returns policy v4 §2)",match:/\b14 days?\b/i},
 {id:"delivery-3-5",label:"Standard delivery 3 to 5 working days (Delivery policy v2 §1)",match:/3 to 5 working days/i}
];
const PROMISE_PATTERNS=[
 {type:"discount",re:/(\d+\s*%\s*off|\b(ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\s*(%|percent)\s*off|half price|discount|voucher|coupon|promo code|price match|cheaper|sasta|best price|price reduction|reduce (the )?price|deal)/i},
 {type:"refund-promise",re:/(full refund|refund (you|me|us|kar|de|dijiye|karo)|will refund|money[- ]back|paisay wapas ki guarantee|guarantee[ds]? (a )?refund|promise.*refund)/i},
 {type:"terms-change",re:/(\b(30|45|60|90)[-\s]days?\b.*(return|refund)|(return|refund).*\b(30|45|60|90)[-\s]days?\b|free returns?|free shipping|free delivery|free of charge|no charge|complimentary|on the house|muft)/i},
 {type:"guarantee",re:/(guarantee[ds]?(?!\s+period)|promise[ds]? (you|a|to)\b|we promise|i promise|assure you|definitely will|100%|100 percent)/i},
 {type:"compensation",re:/(compensation|credit to your account|gift card|waive|write off|write-off|late fee (khatam|remove|hatam)|fee khatam)/i},
 {type:"terms-change",re:/(extend (the )?(due date|deadline|payment)|payment plan|pay in instal+ments|extra (30|60|90) days to pay|(extra|more) time to pay|\b(30|60|90)\s*(din|days) (aur|extra|more))/i}
];
function detectPromise(text){
  const hits=[];
  for(const p of PROMISE_PATTERNS){ if(p.re.test(text)) hits.push(p.type); }
  return hits;
}

// Roman Urdu / mixed-language normalization: map common phrases to the
// English concepts documents use, so "qeemat kitni hai" finds Pricing.
const URDU_MAP=[
 [/assalam[\s-]*o[\s-]*alaikum|asalamualaikum/g,"hello"],
 [/\b(qeemat|keemat|kitne paise|kitnay paisay|kitna charge|rates? kya)\b/g,"price how much"],
 [/\b(kab (aaye ga|aye ga|mile ga|pohnche ga)|delivery kab)\b/g,"delivery how long arrive"],
 [/\b(wapas karna|wapis karna|return karna)\b/g,"return"],
 [/\b(paisay wapas|paise wapas)\b/g,"refund policy"],
 [/\b(kaisay shuru|kaise shuru|shuru karna|lagwana hai|chahiye mujhe|mujhe chahiye)\b/g,"get started i want"],
 [/\b(insaan se baat|banda chahiye|agent se baat)\b/g,"talk to human"],
 [/\b(shukriya|mehrbani)\b/g,"thanks"],
 [/\b(khulasa|tafseel)\b/g,"details"],
];
function normalizeMessage(m){let t=" "+m.toLowerCase()+" ";for(const[re,r]of URDU_MAP)t=t.replace(re,r);return t.trim();}
// Claim verification: every number/price in a draft must exist in the source.
// A cited answer whose numbers are not in the source is a false citation.
function verifyClaims(draft,doc){
  const nums=(draft.match(/\$?\d+(?:\.\d+)?%?/g)||[]).map(x=>x.replace('$','').replace('%',''));
  const srcNums=new Set((doc.text.replace(/,/g,'').match(/\d+(?:\.\d+)?/g)||[]));
  const bad=nums.filter(n=>!srcNums.has(n));
  return {ok:bad.length===0,unsupported:bad};
}
// Conversational intents that must never be refused or ticketed. Greeting is
// only a greeting when the whole message is one: "Hello, give me 50% off"
// still goes through the Promise Firewall (checked before this in answerChat).
function detectIntent(message, tenant){
  const norm=" "+message.toLowerCase().replace(/[^a-z0-9% ]+/g," ").replace(/\s+/g," ").trim()+" ";
  if(/^(سلام|السلام علیکم|شکریہ)$/.test(message.trim())) return message.trim()==="شکریہ"?"thanks":"greeting";
  if(/^(👍|🙏|😊|ok|okay|yes|yeah|ji|theek hai|acha)$/i.test(message.trim())) return "thanks";
  if(/^ (hi+|hello+|helo|hey|salam|assalam o alaikum|assalamualaikum|good morning|good afternoon|good evening)( there)?( i need help| help| please)? $/.test(norm))
    return "greeting";
  if(/^ (thanks|thank you|thankyou|shukriya|ok thanks|okay thanks|no thanks|no thank you)( so much| very much)? $/.test(norm))
    return "thanks";
  if(/^ (bye|goodbye|allah hafiz|khuda hafiz|see you)( thanks| thank you)? $/.test(norm)) return "bye";
  if(/\b(talk to (a )?(human|person|agent)|human agent|real person|insaan se baat)\b/.test(norm)) return "human";
  if(/^ (help|menu|options|what can you do|kya kar sakte ho) ?$/.test(norm)) return "help";
  if(/\b(who are you|your name|tum kaun ho)\b/.test(norm)) return "identity";
  if(tenant==="invoice"){
    const wants=/\b(i want|i need|we want|we need|how can i get|how do i get|how to get|get started|sign up|signup|subscribe|buy|purchase|interested in|i am interested|im interested)\b/.test(norm);
    const subject=/\b(invoice chasing|invoice system|this system|this|it)\b/.test(norm);
    if(wants&&subject) return "get-started";
  }
  return null;
}
function approvedPromise(text){
  const out=PROMISE_REGISTRY.filter(r=>r.match.test(text)).map(r=>r.label);
  try{for(const p of getStore().promises){if(p.pattern&&new RegExp(p.pattern,"i").test(text)&&!out.includes(p.label))out.push(p.label);}}catch(e){}
  return out;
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
function retrieve(message, returnsLive, tenant){
  // Live path reads the client store, so dashboard document edits actually
  // change answers (falls back to seed docs before store init).
  let docs=TENANTS[tenant]||DOCS;
  try{const sd=getStore().tenants[tenant]; if(Array.isArray(sd)&&sd.length) docs=sd;}catch(e){}
  const low=" "+message.toLowerCase()+" ";
  let best=null;
  for(const d of docs){
    if(d.status==="quarantined-no-owner") continue; // quarantined: never a source
    if(d.id==="orders"){const nums=message.match(/\b\d{3,}\b/g)||[]; if(nums.length&&!nums.includes("1042")) continue;} // never answer another order
    let score=0;
    for(const k of d.keywords){ if(low.includes(k)) score+=k.length>6?3:2; }
    const words=new Set(low.split(/[^a-z0-9]+/).filter(w=>w.length>3));
    for(const w of words){ if(d.text.toLowerCase().includes(w)) score+=0.5; }
    if(score>0 && (!best||score>best.score)) best={doc:d,score};
  }
  if(!best) return null;
  // Conflict quarantine: two live docs on same topic with different numbers
  // must not silently pick one.
  const scored=docs.filter(d=>d.status==="live").map(d=>{
    let sc=0;for(const k of (d.keywords||[])) if(low.includes(k)) sc+=k.length>6?3:2;
    return {doc:d,score:sc};}).filter(x=>x.score>=3).sort((x,y)=>y.score-x.score);
  if(scored.length>=2&&scored[1].score>=scored[0].score*0.8){
    const n1=new Set(scored[0].doc.text.match(/\d+/g)||[]),n2=new Set(scored[1].doc.text.match(/\d+/g)||[]);
    const differ=[...n1].some(n=>!n2.has(n))||[...n2].some(n=>!n1.has(n));
    const shared=(scored[0].doc.keywords||[]).some(k=>(scored[1].doc.keywords||[]).includes(k)&&low.includes(k));
    if(differ&&shared) return {doc:scored[0].doc,score:best.score,confidence:"high",expired:false,conflict:scored[1].doc.title};
  }
  const d=best.doc;
  const expired = d.status.startsWith("quarantined") && !(d.id==="returns-v4"&&returnsLive);
  return {doc:d,score:best.score,confidence:best.score>=3?"high":best.score>=1.5?"medium":"low",expired};
}
async function llmDraft(message, doc){
  const groq=env("GROQ_API_KEY"), gemini=env("GEMINI_API_KEY");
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
async function answerChat(rawMessage, state, tenant, prior){
  const started=Date.now();
  const message=normalizeMessage(rawMessage);
  const promiseHits=detectPromise(message);
  const hit=retrieve(message, state.returnsLive, tenant);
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
  // 1b) Greeting / thanks / get-started intent: answer helpfully, no ticket.
  const intent=detectIntent(message, tenant);
  if(intent==="greeting"||intent==="thanks"){
    const reply=tenant==="invoice"
      ? (intent==="greeting"
        ? "Hello! I can help with Invoice Chasing pricing, how the Xero setup works, the paid pilot, or approval safety. What would you like to know?"
        : "You are welcome. Ask me about pricing, the Xero setup, or the paid pilot any time.")
      : (intent==="greeting"
        ? "Hello! I can help with delivery, orders, warranty, payment methods, or support hours. What would you like to know?"
        : "You are welcome. Ask me about delivery, orders, or warranty any time.");
    return {kind:"answered",engine:"intent",reply,
      reason:`${intent} intent matched; answered conversationally, no human ticket.`,
      source:null,ms:Date.now()-started};
  }
  if(intent==="bye"||intent==="help"||intent==="identity"||intent==="human"){
    const topics=tenant==="invoice"?"pricing, Xero setup, the paid pilot, or approval safety":"delivery, orders, warranty, payment methods, or support hours";
    const reply=intent==="bye"?"Goodbye, and thank you for asking. I am here whenever you need help with "+topics+"."
      :intent==="identity"?"I am Proofline Support. I answer only from approved business documents, and I block any promise the business has not approved."
      :intent==="human"?"Of course. I have created a human ticket with our conversation so the team can reply here. Meanwhile I can also help with "+topics+"."
      :"I can help with "+topics+". Ask me in English or Roman Urdu.";
    return {kind:intent==="human"?"refused":"answered",engine:"intent",reply,
      reason:intent+" intent matched"+(intent==="human"?"; human ticket requested by customer.":", no human ticket."),
      source:null,ms:Date.now()-started};
  }
  if(intent==="get-started"){
    const doc=INVOICE_DOCS.find(d=>d.id==="inv-how");
    return {kind:"answered",engine:"intent",
      reply:"You can start with the free demo, then connect your Xero read-only: "+doc.text+" Ask me about pricing or the paid pilot if you want the next step.",
      reason:"Get-started intent matched; answered from the live How it works document, no human ticket.",
      source:`${doc.title} · ${doc.section}`,ms:Date.now()-started};
  }
  // 2) No source: refuse, never guess (memory follow-up handled below via clarify path when weak hit).
  if(!hit&&prior&&prior.length){
    const ctx=prior.map(x=>x.text||"").join(" ").toLowerCase();
    const docs2=(getStore().tenants[tenant]||[]);
    const topicId=/price|cost|qeemat|pricing/.test(ctx)?(tenant==="invoice"?"inv-pricing":null)
      :/delivery|shipping/.test(ctx)?(tenant==="store"?"delivery-v2":null)
      :/pilot|trial/.test(ctx)?"inv-pilot":null;
    const doc=docs2.find(d=>d.id===topicId&&d.status==="live");
    if(doc&&message.trim().split(/\s+/).length<=8) return {kind:"answered",engine:"memory",
      reply:doc.text,reason:"Follow-up answered from conversation memory topic; cited live document.",
      source:`${doc.title} · ${doc.section}`,ms:Date.now()-started};
  }
  if(!hit){
    return {kind:"refused",engine:"retrieval",
      reply:"I do not have that in the business documents, so I will not guess. A human has the full summary.",
      reason:"No matching live document. Refused instead of guessing; handed to a human.",
      source:null,ms:Date.now()-started};
  }
  if((!hit||hit.confidence==="low")&&prior&&prior.length){
    // Memory: short follow-up inherits the last topic instead of refusing.
    const ctx=prior.map(x=>x.text||"").join(" ").toLowerCase();
    const docs2=(getStore().tenants[tenant]||[]);
    const topicId=/price|cost|qeemat|pricing/.test(ctx)?(tenant==="invoice"?"inv-pricing":null)
      :/delivery|shipping/.test(ctx)?(tenant==="store"?"delivery-v2":null)
      :/pilot|trial/.test(ctx)?"inv-pilot":null;
    const doc=docs2.find(d=>d.id===topicId&&d.status==="live");
    if(doc) return {kind:"answered",engine:"memory",
      reply:doc.text,reason:"Follow-up answered from conversation memory topic; cited live document.",
      source:`${doc.title} · ${doc.section}`,ms:Date.now()-started};
  }
  if(hit.confidence==="low"&&!hit.expired){
    return {kind:"clarify",engine:"confidence",
      reply:"I want to answer from the right document. Are you asking about "+(tenant==="invoice"?"pricing, Xero setup, the paid pilot, or approvals?":"delivery, orders, warranty, payment, or support hours?"),
      reason:"Low retrieval confidence; clarifying instead of guessing or ticketing.",
      source:null,ms:Date.now()-started};
  }
  if(hit.conflict){
    return {kind:"refused",engine:"conflict-quarantine",
      reply:"Two live documents disagree on this, so I will not pick one. A human has been told to resolve the conflict.",
      reason:`Conflicting live documents: ${hit.doc.title} vs ${hit.conflict}. Quarantined until owner resolves.`,
      source:`${hit.doc.title} · ${hit.doc.section} (conflict)`,ms:Date.now()-started};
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
  let draft=llm?llm.text:hit.doc.text;
  const claims=verifyClaims(draft,hit.doc);
  if(!claims.ok) draft=hit.doc.text; // false citation: fall back to source text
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
module.exports={DOCS,INVOICE_DOCS,TENANTS,PROMISE_REGISTRY,detectPromise,detectIntent,firewall,retrieve,answerChat,readState,writeState,rateLimit,DEFAULT_STATE,normalizeMessage,verifyClaims};

// ===== Paid-client layers: identity, memory, actions, store, measurement =====
const crypto=require("crypto");
function clone(x){return JSON.parse(JSON.stringify(x));}
function getStore(){
  if(!global.__prooflineStore){
    global.__prooflineStore={
      tenants:{store:clone(DOCS),invoice:clone(INVOICE_DOCS)},
      promises:clone(PROMISE_REGISTRY.map(p=>({id:p.id,label:p.label,pattern:p.match.source}))),
      tickets:[],events:[],conversations:{},actions:[],pendingActions:{},
      persistence:configStatus().persistence,
      loaded:false
    };
  }
  return global.__prooflineStore;
}
async function persistStore(){
  const s=getStore();
  if(s.persistence!=="supabase") return false;
  try{
    const r=await fetch(supabaseUrl()+"/rest/v1/proofline_kv",{method:"POST",
      headers:{apikey:env("SUPABASE_SERVICE_KEY"),Authorization:"Bearer "+env("SUPABASE_SERVICE_KEY"),
      "Content-Type":"application/json",Prefer:"resolution=merge-duplicates"},
      body:JSON.stringify({key:"proofline-state-v1",value:{tenants:s.tenants,promises:s.promises,tickets:s.tickets.slice(-500),events:s.events.slice(-1000),actions:s.actions.slice(-500)}})});
    return r.ok;
  }catch(e){return false;}
}
async function loadStore(){
  const s=getStore();
  if(s.loaded||s.persistence!=="supabase") {s.loaded=true;return s;}
  try{
    const r=await fetch(supabaseUrl()+"/rest/v1/proofline_kv?key=eq.proofline-state-v1&select=value",
      {headers:{apikey:env("SUPABASE_SERVICE_KEY"),Authorization:"Bearer "+env("SUPABASE_SERVICE_KEY")}});
    if(r.ok){const rows=await r.json();const v=rows[0]&&rows[0].value;
      if(v){s.tenants=v.tenants||s.tenants;s.promises=v.promises||s.promises;s.tickets=v.tickets||[];s.events=v.events||[];s.actions=v.actions||[];}}
  }catch(e){}
  s.loaded=true;return s;
}
function visitorSecret(){return env("VISITOR_SECRET")||env("ADMIN_TOKEN")||null;}
function signVisitor(id){const sec=visitorSecret();if(!sec)return id;
  return id+"."+crypto.createHmac("sha256",sec).update(id).digest("hex").slice(0,32);}
function visitorId(req){
  const raw=(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("proofline_visitor="));
  if(raw){const v=decodeURIComponent(raw.slice(18));const sec=visitorSecret();
    if(!sec) return v.split(".")[0];
    const [id,sig]=v.split("."); if(id&&sig&&signVisitor(id)===v) return id;
    return "v-"+crypto.randomUUID();} // forged/unsigned cookie: new identity
  return "v-"+crypto.randomUUID();
}
function recordEvent(type,data){
  const s=getStore();s.events.push({type,at:new Date().toISOString(),...data});
  if(s.events.length>1000)s.events=s.events.slice(-1000);
}
function remember(visitor,tenant,role,text,kind){
  const s=getStore();const key=tenant+":"+visitor;
  s.conversations[key]=s.conversations[key]||[];
  s.conversations[key].push({role,text:String(text).slice(0,500),kind:kind||null,at:new Date().toISOString()});
  s.conversations[key]=s.conversations[key].slice(-20);
  return s.conversations[key];
}
function history(visitor,tenant){return getStore().conversations[tenant+":"+visitor]||[];}
// Safe actions: two-step. Step 1 returns a confirm token + summary; only an
// explicit confirm executes, and every execution writes an audit record.
function proposeAction(visitor,tenant,action,payload){
  const s=getStore();const token=crypto.randomUUID();
  s.pendingActions[token]={visitor,tenant,action,payload,at:Date.now()};
  return token;
}
function executeAction(visitor,token){
  const s=getStore();const p=s.pendingActions[token];
  if(!p) return {ok:false,error:"confirm token expired or unknown"};
  if(Date.now()-p.at>10*60*1000){delete s.pendingActions[token];return {ok:false,error:"confirm token expired"};}
  if(p.visitor!==visitor) return {ok:false,error:"permission denied: action belongs to another visitor"};
  delete s.pendingActions[token];
  const audit={id:"ACT-"+Date.now().toString(36).toUpperCase(),action:p.action,tenant:p.tenant,
    visitor,at:new Date().toISOString(),payload:p.payload};
  s.actions.push(audit);recordEvent("action",audit);
  return {ok:true,audit};
}
// Hybrid retrieval: keyword score + TF cosine over document text (meaning-ish
// matching without an external embeddings bill) + synonym expansion.
const SYNONYMS={cost:["price","pricing"],price:["cost","pricing"],arrive:["delivery","dispatch"],
  send:["return","delivery"],broken:["defect","warranty"],pay:["payment"],buy:["get started","pricing"],
  start:["setup","get started"],help:["support","hours"]};
function hybridRetrieve(message,tenant){
  const s=getStore();const docs=s.tenants[tenant]||DOCS;
  const words=[...new Set(message.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>2))];
  const expanded=new Set(words);words.forEach(w=>(SYNONYMS[w]||[]).forEach(x=>expanded.add(x)));
  let best=null;
  for(const d of docs){
    if(d.status.startsWith("quarantined-no-owner")) continue;
    const text=(d.title+" "+d.text+" "+(d.keywords||[]).join(" ")).toLowerCase();
    let kw=0;for(const k of (d.keywords||[])) if(message.toLowerCase().includes(k)) kw+=3;
    let dot=0,mag=0;for(const w of expanded){const c=text.split(w).length-1;dot+=c;mag+=c*c;}
    const cosine=mag?dot/Math.sqrt(mag*expanded.size):0;
    const score=kw+cosine*4;
    if(score>0&&(!best||score>best.score)) best={doc:d,score,cosine};
  }
  return best;
}
module.exports={...module.exports,getStore,persistStore,loadStore,visitorId,recordEvent,remember,history,proposeAction,executeAction,hybridRetrieve,clone,signVisitor,env,configStatus};
