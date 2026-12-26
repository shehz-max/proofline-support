const {answerChat,readState,writeState,rateLimit}=require("./_lib");
module.exports=async(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="POST") return res.status(405).json({error:"POST only"});
  if(!rateLimit(req)) return res.status(429).json({error:"Too many messages. Wait a minute and try again."});
  const message=String((req.body&&req.body.message)||"").trim().slice(0,500);
  if(!message) return res.status(400).json({error:"message is required"});
  const state=readState(req);
  const result=await answerChat(message,state);
  if(result.kind==="blocked") state.blocked++;
  if(result.kind==="refused"||result.kind==="refused-expired") state.handoff++;
  writeState(res,state);
  res.status(200).json({result,state});
};
