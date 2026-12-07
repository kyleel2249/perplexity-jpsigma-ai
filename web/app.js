const AGENTS=[["claude","Claude"],["grok","Grok"],["chatgpt","ChatGPT"],["gemini","Gemini"],["perplexity","Perplexity"]];
const sel=new Set(AGENTS.map(a=>a[0]));let history=[];
const $=id=>document.getElementById(id),ls=localStorage;
$("apiUrl").value=ls.apiUrl||"";$("token").value=ls.token||"";
$("agents").innerHTML=AGENTS.map(([k,n])=>`<div class="agent on" data-k="${k}"><i class="dot"></i><span>${n}</span></div>`).join("");
$("judge").innerHTML=AGENTS.map(([k,n])=>`<option value="${k}">${n}</option>`).join("");
document.querySelectorAll(".agent").forEach(el=>el.onclick=()=>{const k=el.dataset.k;sel.has(k)?sel.delete(k):sel.add(k);el.classList.toggle("on")});
$("cfgBtn").onclick=()=>$("cfg").showModal();
$("saveCfg").onclick=()=>{ls.apiUrl=$("apiUrl").value.replace(/\/$/,"");ls.token=$("token").value;$("cfg").close()};
const esc=s=>String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
$("form").onsubmit=async e=>{e.preventDefault();const q=$("input").value.trim();if(!q||!sel.size)return;
 if(!ls.apiUrl){$("cfg").showModal();return}
 $("input").value="";history.push({role:"user",content:q});
 $("chat").insertAdjacentHTML("beforeend",`<div class="q">${esc(q)}</div><div class="card" id="pend">Asking ${sel.size} agents…</div>`);
 try{const r=await fetch(ls.apiUrl+"/api/multi",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+ls.token},
  body:JSON.stringify({messages:history,providers:[...sel],synthesizer:$("synth").checked?$("judge").value:null})});
  const d=await r.json();if(!r.ok)throw new Error(d.error);
  let h='<div class="grid">'+d.results.map(x=>`<div class="card"><b>${x.provider}</b> · ${x.ms}ms\n${x.error?`<span class="err">${esc(x.error)}</span>`:esc(x.text)}</div>`).join("")+"</div>";
  if(d.synthesis)h+=`<div class="card final"><b>Orchestrator (${d.synthesis.provider})</b>\n${esc(d.synthesis.text||d.synthesis.error)}</div>`;
  $("pend").outerHTML=h;
  history.push({role:"assistant",content:d.synthesis?.text||d.results.find(x=>x.text)?.text||""});
 }catch(err){$("pend").outerHTML=`<div class="card err">${esc(err.message)}</div>`}
 $("chat").scrollTop=1e9};
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js");