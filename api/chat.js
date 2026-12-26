const {answerChat,readState,writeState,rateLimit,visitorId,remember,history,recordEvent,getStore,loadStore,persistStore,proposeAction,executeAction,signVisitor,env}=require("./_lib");
const ALLOWED=["https://invoice-chasing-demo.vercel.app","https://proofline-support-lpnx.vercel.app"];
async function emailTicket(ticket){
  const key=env("RESEND_API_KEY");
  if(!key){
    if(process.env.TICKET_WEBHOOK_URL){
      try{const r=await fetch(process.env.TICKET_WEBHOOK_URL,{method:"POST",
        headers:{"Content-Type":"application/json"},body:JSON.stringify(ticket)});
        return {ok:r.ok,error:r.ok?null:"webhook HTTP "+r.status};}catch(e){return {ok:false,error:"webhook request failed"};}
    }
    return {ok:false,error:"RESEND_API_KEY not configured"};
  }
  try{
    const r=await fetch("https://api.resend.com/emails",{method:"POST",
      headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
      body:JSON.stringify({from:process.env.TICKET_FROM||"Proofline <onboarding@resend.dev>",
        to:[process.env.TICKET_EMAIL||"shehzad.akhtar124@gmail.com"],
        subject:"[Proofline human ticket "+ticket.id+"] "+ticket.kind,
        text:"A Proofline human ticket was created.\n\nTicket: "+ticket.id+"\nKind: "+ticket.kind+"\nSource site: "+ticket.source+"\nCustomer message: "+ticket.message+"\nReason: "+ticket.reason+"\nSafe reply sent: "+ticket.reply+"\nTime: "+ticket.time+"\n\nNo unapproved promise was sent to the customer."})});
    if(r.ok) return {ok:true,error:null};
    let detail="";
    try{const j=await r.json();detail=String(j.message||j.name||"").slice(0,200);}catch(e){}
    return {ok:false,error:"Resend HTTP "+r.status+(detail?": "+detail:"")};
  }catch(e){return {ok:false,error:"Resend request failed"};}
}
module.exports=async(req,res)=>{
  const origin=req.headers.origin||"";
  if(ALLOWED.includes(origin)){res.setHeader("Access-Control-Allow-Origin",origin);res.setHeader("Vary","Origin");}
  res.setHeader("Access-Control-Allow-Methods","POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers","Content-Type");
  res.setHeader("Cache-Control","no-store");
  if(req.method==="OPTIONS") return res.status(204).end();
  if(req.method!=="POST") return res.status(405).json({error:"POST only"});
  if(!rateLimit(req)) return res.status(429).json({error:"Too many messages. Wait a minute and try again."});
  const message=String((req.body&&req.body.message)||"").trim().slice(0,500);
  if(!message) return res.status(400).json({error:"message is required"});
  const state=readState(req);
  // Tenant is bound to the site, not trusted from the client: the invoice
  // demo always answers from invoice-chasing documents, the Proofline site
  // from the sample-store documents.
  let tenant="store";
  if(origin==="https://invoice-chasing-demo.vercel.app") tenant="invoice";
  else if(req.body&&req.body.tenant==="invoice"&&origin==="https://proofline-support-lpnx.vercel.app") tenant="invoice";
  await loadStore();
  const visitor=visitorId(req);
  // Safe actions: explicit confirm executes; request creates confirm step.
  if(req.body&&req.body.confirmToken){
    const done=executeAction(visitor,String(req.body.confirmToken));
    await persistStore();
    return res.status(done.ok?200:403).json({action:done,visitor});
  }
  const actionMatch=message.match(/\b(request (a )?callback|call me back|book (a )?call)\b/i);
  if(actionMatch){
    const token=proposeAction(visitor,tenant,"request-callback",{message});
    remember(visitor,tenant,"customer",message,"action-proposed");
    return res.status(200).json({result:{kind:"confirm",engine:"actions",
      reply:"I can request a human callback for you. Please confirm and the team will be notified.",
      reason:"Safe action proposed; nothing executed until the customer confirms."},
      confirmToken:token,visitor,tenant});
  }
  const prior=history(visitor,tenant);
  const result=await answerChat(message,state,tenant,prior);
  result.memoryTurns=prior.length;
  remember(visitor,tenant,"customer",message,result.kind);
  remember(visitor,tenant,"agent",result.reply||"",result.kind);
  recordEvent("chat",{tenant,visitor,kind:result.kind});
  let ticket=null;
  if(result.kind==="blocked"||result.kind==="refused"||result.kind==="refused-expired"){
    if(result.kind==="blocked") state.blocked++; else state.handoff++;
    ticket={id:"PL-"+Date.now().toString(36).toUpperCase(),kind:result.kind,
      source:String((req.body&&req.body.source)||origin||"proofline").slice(0,80),
      message,reason:result.reason||result.kind,reply:result.reply||"",
      time:new Date().toISOString(),emailed:false};
    const emailResult=await emailTicket(ticket);
    ticket.emailed=emailResult.ok;ticket.emailError=emailResult.error;
    ticket.visitor=visitor;ticket.history=history(visitor,tenant).slice(-10);
    getStore().tickets.push(ticket);await persistStore();
  }
  const stateCookie=Buffer.from(JSON.stringify(state)).toString("base64url");
  res.setHeader("Set-Cookie",[`proofline_state=${stateCookie}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`,
    `proofline_visitor=${signVisitor(visitor)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`]);
  res.status(200).json({result,state,ticket,tenant,visitor});
};
