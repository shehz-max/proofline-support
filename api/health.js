const {readState}=require("./_lib");
module.exports=(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  res.status(200).json({ok:true,service:"proofline-support",backend:"vercel-serverless",
    llm:process.env.GROQ_API_KEY?"groq":(process.env.GEMINI_API_KEY?"gemini":"deterministic-rag"),
    state:readState(req),time:new Date().toISOString()});
};
