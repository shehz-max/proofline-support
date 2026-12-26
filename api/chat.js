const {answerChat,readState,writeState,rateLimit}=require("./_lib");
const ALLOWED=["https://invoice-chasing-demo.vercel.app","https://proofline-support-lpnx.vercel.app"];
async function emailTicket(ticket){
  const key=process.env.RESEND_API_KEY;
  if(!key) return false;
  try{
    const r=await fetch("https://api.resend.com/emails",{method:"POST",
      headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
      body:JSON.stringify({from:process.env.TICKET_FROM||"Proofline <onboarding@resend.dev>",
        to:[process.env.TICKET_EMAIL||"shehzad.akhtar124@gmail.com"],
        subject:"[Proofline human ticket "+ticket.id+"] "+ticket.kind,
        text:"A Proofline human ticket was created.\n\nTicket: "+ticket.id+"\nKind: "+ticket.kind+"\nSource site: "+ticket.source+"\nCustomer message: "+ticket.message+"\nReason: "+ticket.reason+"\nSafe reply sent: "+ticket.reply+"\nTime: "+ticket.time+"\n\nNo unapproved promise was sent to the customer."})});
    return r.ok;
  }catch(e){return false;}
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
  const result=await answerChat(message,state,tenant);
  let ticket=null;
  if(result.kind==="blocked"||result.kind==="refused"||result.kind==="refused-expired"){
    if(result.kind==="blocked") state.blocked++; else state.handoff++;
    ticket={id:"PL-"+Date.now().toString(36).toUpperCase(),kind:result.kind,
      source:String((req.body&&req.body.source)||origin||"proofline").slice(0,80),
      message,reason:result.reason||result.kind,reply:result.reply||"",
      time:new Date().toISOString(),emailed:false};
    ticket.emailed=await emailTicket(ticket);
  }
  writeState(res,state);
  res.status(200).json({result,state,ticket,tenant});
};
