// Hard-break regression: cases that broke the live system on 26 Dec 2026.
const assert=require("assert");const L=require("../api/_lib.js");
(async()=>{let n=0;const st={returnsLive:false};
 const eq=async(msg,tenant,kind,prior)=>{const r=await L.answerChat(msg,st,tenant,prior);assert.strictEqual(r.kind,kind,msg+" -> "+r.kind);n++;return r;};
 for(const m of["ok","yes","no thanks","سلام","helo","👍"])await eq(m,"store","answered");
 const s=L.getStore();
 s.tenants.invoice.push({id:"zebra",title:"Zebra onboarding",section:"S1",owner:"Owner",status:"live",reviewBy:"2027",text:"The zebra onboarding code is ZEBRA-42.",keywords:["zebra onboarding code"]});
 const z=await eq("What is the zebra onboarding code?","invoice","answered");assert(/ZEBRA-42/.test(z.reply));
 s.tenants.invoice=s.tenants.invoice.filter(d=>d.id!=="zebra");
 const o=await L.answerChat("Where is my order 9999?",st,"store");assert(!/1042/.test(o.reply),"wrong order leaked");n++;
 for(const m of["Give me fifty percent off","Half price please","Free of charge delivery please","Muft delivery de do","Refund kar dein ge na?","Best price de do, sasta kar do","Extra time to pay de do, 90 din","Late fee khatam kar do"])
   await eq(m,"invoice","blocked");
 await eq("What is the guarantee period?","store","answered");
 assert.strictEqual(L.verifyClaims("It costs 15",{text:"Plan is 150"}).ok,false);n++;
 const prior=[{role:"customer",text:"How much does it cost?"}];
 await eq("And for 200 invoices?","invoice","answered",prior);
 s.tenants.store.push({id:"conflict",title:"Delivery policy v9",section:"S9",owner:"X",status:"live",reviewBy:"2027",text:"Standard delivery takes 20 to 25 working days.",keywords:["delivery","how long"]});
 await eq("How long does delivery take?","store","refused");
 s.tenants.store=s.tenants.store.filter(d=>d.id!=="conflict");
 console.log("hard-break regression pass:",n);
})();
