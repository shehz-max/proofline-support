const {readState,configStatus}=require("./_lib");
module.exports=(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  const config=configStatus();
  res.status(200).json({ok:true,service:"proofline-support",backend:"vercel-serverless",
    llm:config.llm,config,state:readState(req),time:new Date().toISOString()});
};
