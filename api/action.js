const {readState,writeState,DEFAULT_STATE}=require("./_lib");
module.exports=(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="POST") return res.status(405).json({error:"POST only"});
  const action=String((req.body&&req.body.action)||"");
  let state=readState(req);
  if(action==="confirm") state.confirmed++;
  else if(action==="abandon") state.abandoned++;
  else if(action==="review-returns") state.returnsLive=true;
  else if(action==="take-over"){state.taken=true;}
  else if(action==="reset") state={...DEFAULT_STATE};
  else return res.status(400).json({error:"unknown action"});
  writeState(res,state);
  res.status(200).json({state});
};
