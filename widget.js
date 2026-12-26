// Proofline widget: embed with <script src="https://proofline-support-lpnx.vercel.app/widget.js" defer></script>
(function(){var API="https://proofline-support-lpnx.vercel.app/api/chat";
var css="#pl-btn{position:fixed;right:18px;bottom:18px;z-index:9999;background:#172030;color:#fff;border:0;border-radius:999px;padding:12px 18px;font:600 14px system-ui;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.25)}#pl-box{position:fixed;right:18px;bottom:72px;z-index:9999;width:min(360px,calc(100vw - 36px));background:#fff;border:1px solid #e2e8f0;border-radius:16px;box-shadow:0 16px 48px rgba(0,0,0,.2);font:14px system-ui;display:none;overflow:hidden}#pl-head{background:#172030;color:#fff;padding:12px 16px;font-weight:700}#pl-head small{display:block;font-weight:400;opacity:.8}#pl-msgs{height:260px;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px}.pl-m{padding:8px 11px;border-radius:12px;max-width:88%;line-height:1.45}.pl-u{background:#172030;color:#fff;align-self:flex-end}.pl-a{background:#f1f5f9;align-self:flex-start}.pl-block{background:#fef2f2;border:1px solid #fecaca}.pl-src{font-size:11px;color:#64748b;margin-top:4px}#pl-form{display:flex;border-top:1px solid #e2e8f0}#pl-in{flex:1;border:0;padding:12px;font:14px system-ui;outline:none}#pl-send{border:0;background:#a42634;color:#fff;padding:0 16px;font-weight:700;cursor:pointer}";
var s=document.createElement("style");s.textContent=css;document.head.appendChild(s);
var b=document.createElement("button");b.id="pl-btn";b.textContent="Ask support";document.body.appendChild(b);
var box=document.createElement("div");box.id="pl-box";
var TENANT=(document.currentScript&&document.currentScript.dataset&&document.currentScript.dataset.tenant)||(location.hostname.indexOf("invoice-chasing")===0?"invoice":"store");
var GREET=TENANT==="invoice"?"Hi, ask me about invoice chasing: pricing, Xero setup, approvals or the paid pilot. Unapproved promises are blocked and sent to a human.":"Hi, ask me about delivery, returns, warranty or payment. Unapproved promises are blocked and sent to a human.";
box.innerHTML='<div id="pl-head">Proofline Support<small>No promise without proof. Human ticket on block.</small></div><div id="pl-msgs"><div class="pl-m pl-a">'+GREET+'</div></div><form id="pl-form"><input id="pl-in" placeholder="Type your question" maxlength="500" autocomplete="off"><button id="pl-send">Send</button></form>';
document.body.appendChild(box);
b.onclick=function(){box.style.display=box.style.display==="block"?"none":"block";};
var msgs=box.querySelector("#pl-msgs"),form=box.querySelector("#pl-form"),input=box.querySelector("#pl-in");
function add(text,cls,src){var d=document.createElement("div");d.className="pl-m "+cls;d.textContent=text;if(src){var p=document.createElement("div");p.className="pl-src";p.textContent=src;d.appendChild(p);}msgs.appendChild(d);msgs.scrollTop=msgs.scrollHeight;return d;}
form.onsubmit=function(e){e.preventDefault();var q=input.value.trim();if(!q)return;input.value="";add(q,"pl-u");var wait=add("Checking policy...","pl-a");
fetch(API,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:q,source:location.hostname,tenant:TENANT})})
.then(function(r){return r.json();}).then(function(d){wait.remove();var r=d.result||{};
if(r.kind==="blocked"){add((r.reply||"That promise is not approved.")+" Human ticket "+(d.ticket?d.ticket.id:"")+" created"+(d.ticket&&d.ticket.emailed?" and emailed to the owner.":"."),"pl-a pl-block",r.reason||"Promise Firewall");}
else if(r.kind==="refused"||r.kind==="refused-expired"){add((r.reply||"I cannot answer that from approved documents.")+" Human ticket "+(d.ticket?d.ticket.id:"")+" created"+(d.ticket&&d.ticket.emailed?" and emailed to the owner.":"."),"pl-a pl-block",r.reason||"No approved source");}
else{add(r.reply||r.answer||"No answer.","pl-a",r.citation||r.source||"");}})
.catch(function(){wait.remove();add("Backend unreachable. No fake answer given. Please try again.","pl-a pl-block");});};
})();
