module.exports=(req,res)=>{
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="627" viewBox="0 0 1200 627">
<rect width="1200" height="627" fill="#f8f9fb"/>
<rect x="90" y="150" width="120" height="16" fill="#172030"/><rect x="90" y="196" width="180" height="16" fill="#a42634"/><rect x="90" y="242" width="120" height="16" fill="#172030"/>
<text x="90" y="370" font-family="Arial,Helvetica,sans-serif" font-size="72" font-weight="700" fill="#172030">Proofline Support</text>
<text x="90" y="440" font-family="Arial,Helvetica,sans-serif" font-size="36" fill="#6b7787">The support agent that cannot promise your money.</text>
<text x="90" y="530" font-family="Arial,Helvetica,sans-serif" font-size="28" font-weight="700" fill="#126562">No promise without proof.</text></svg>`;
  res.setHeader("Content-Type","image/svg+xml");
  res.setHeader("Cache-Control","public, max-age=86400");
  res.status(200).send(svg);
};
