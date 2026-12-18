/* Local-only Payments tab for My Personal Diary. No network calls. */
(()=>{"use strict";if(window.__paymentsTabLoaded)return;window.__paymentsTabLoaded=true;
const DB="myDiaryPaymentsDB_v1",STORE="payments",cats=["Credit card","Electricity","Water","Gas","Mobile/Internet","Insurance","Loan/EMI","Rent/Maintenance","Subscription","School/Education","Tax/Government","Medical","Other"];
const $=id=>document.getElementById(id),today=()=>{let d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")},uid=()=>crypto.randomUUID?crypto.randomUUID():"p"+Date.now()+Math.random().toString(36).slice(2),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])),money=n=>"₹"+Number(n||0).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2}),pd=s=>s?new Date(s+"T12:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}):"—";
let db,editing=null,filter="all",search="";
function openDB(){return new Promise((ok,no)=>{let r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:"id"});r.onsuccess=()=>{db=r.result;ok()};r.onerror=()=>no(r.error)})}
function all(){return new Promise((ok,no)=>{let r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>ok(r.result||[]);r.onerror=()=>no(r.error)})}
function put(x){return new Promise((ok,no)=>{let r=db.transaction(STORE,"readwrite").objectStore(STORE).put(x);r.onsuccess=()=>ok(x);r.onerror=()=>no(r.error)})}
function del(id){return new Promise((ok,no)=>{let r=db.transaction(STORE,"readwrite").objectStore(STORE).delete(id);r.onsuccess=ok;r.onerror=()=>no(r.error)})}
function addMonths(s,n){let [y,m,d]=s.split("-").map(Number),dt=new Date(y,m-1+n,1);dt.setDate(Math.min(d,new Date(dt.getFullYear(),dt.getMonth()+1,0).getDate()));return dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0")+"-"+String(dt.getDate()).padStart(2,"0")}
function nextDate(r){if(r.repeat==="weekly"){let d=new Date(r.due+"T12:00:00");d.setDate(d.getDate()+7);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}return addMonths(r.due,({"monthly":1,"quarterly":3,"half-yearly":6,"yearly":12}[r.repeat]||0))}
function reset(){editing=null;$("pForm").reset();$("pDue").value=today();$("pStatus").value="scheduled";$("pRepeat").value="none";$("pFormTitle").textContent="Schedule a payment";$("pCancel").hidden=true}
async function save(e){e.preventDefault();let old=editing?(await all()).find(x=>x.id===editing):null,st=$("pStatus").value;
let r={...(old||{}),id:editing||uid(),name:$("pName").value.trim(),category:$("pCat").value,amount:Number($("pAmount").value),due:$("pDue").value,status:st,paidDate:st==="paid"?($("pPaid").value||today()):"",repeat:$("pRepeat").value,end:$("pEnd").value,reference:$("pRef").value.trim(),notes:$("pNotes").value.trim(),created:old?.created||new Date().toISOString(),nextCreated:old?.nextCreated||false};
if(!r.name||!r.due||!Number.isFinite(r.amount)||r.amount<0){alert("Enter a name, due date and valid amount.");return}await put(r);reset();await render()}
async function markPaid(r){r.status="paid";r.paidDate=r.paidDate||today();await put(r);if(r.repeat!=="none"&&!r.nextCreated){let due=nextDate(r);if(!r.end||due<=r.end){await put({...r,id:uid(),due,status:"scheduled",paidDate:"",reference:"",nextCreated:false,created:new Date().toISOString()});r.nextCreated=true;await put(r)}}await render()}
async function render(){
let rows=(await all()).sort((a,b)=>a.due.localeCompare(b.due)),active=rows.filter(x=>x.status!=="paid"),over=active.filter(x=>x.due<today()),up=active.filter(x=>x.due>=today()),mo=today().slice(0,7),paidThis=rows.filter(x=>x.status==="paid"&&(x.paidDate||"").startsWith(mo)),oldPaid=rows.filter(x=>x.status==="paid"&&!(x.paidDate||"").startsWith(mo)).sort((a,b)=>(b.paidDate||b.due).localeCompare(a.paidDate||a.due));
$("pPaidTotal").textContent=money(paidThis.reduce((s,x)=>s+x.amount,0));$("pUpCount").textContent=up.length;$("pUpTotal").textContent=money(up.reduce((s,x)=>s+x.amount,0));$("pOverCount").textContent=over.length;$("pOverTotal").textContent=money(over.reduce((s,x)=>s+x.amount,0));
const state=r=>r.status==="paid"?"paid":r.due<today()?"overdue":r.due===today()?"today":"scheduled";
const rowHTML=r=>{let st=state(r),label={paid:"Paid",overdue:"Overdue",today:"Due today",scheduled:"Scheduled"}[st],id=esc(r.id);return `<tr class="prow-${st}">
<td>
  <b>${esc(r.name)}</b>
  <small>${esc(r.category)}${r.repeat!=="none"?" · "+esc(r.repeat):""}</small>
</td>
<td>
  <b>${money(r.amount)}</b>
</td>
<td>${pd(r.due)}${r.paidDate?`<small>Paid ${pd(r.paidDate)}</small>`:""}</td>
<td>
  <span class="pst ${st}">${label}</span>
</td>
<td class="pacts">
  <button data-a="details" data-id="${id}" aria-expanded="false">▾ Details</button>${st!=="paid"?`<button data-a="paid" data-id="${id}">✓ Paid</button>`:""}<button data-a="edit" data-id="${id}">Edit</button>
  <button data-a="del" data-id="${id}">Delete</button>
</td>
</tr>
<tr class="pdetail-row" id="pdetail-${id}" hidden>
  <td colspan="5">
    <div class="pdetail-grid">
      <div>
        <small>Category</small>
        <b>${esc(r.category)}</b>
      </div>
      <div>
        <small>Due date</small>
        <b>${pd(r.due)}</b>
      </div>
      <div>
        <small>Payment status</small>
        <b>${label}</b>
      </div>
      <div>
        <small>Paid date</small>
        <b>${r.paidDate?pd(r.paidDate):"Not paid yet"}</b>
      </div>
      <div>
        <small>Repeat</small>
        <b>${esc(r.repeat||"none")}</b>
      </div>
      <div>
        <small>Reference</small>
        <b>${esc(r.reference||"—")}</b>
      </div>
      <div class="pdetail-wide">
        <small>Notes</small>
        <b>${esc(r.notes||"No additional notes")}</b>
      </div>
    </div>
  </td>
</tr>`};
let matches=r=>[r.name,r.category,r.reference,r.notes].join(" ").toLowerCase().includes(search.toLowerCase());
let current=[...active,...paidThis].filter(matches).filter(r=>filter==="all"||(filter==="paid"&&r.status==="paid")||(filter==="overdue"&&state(r)==="overdue")||(filter==="upcoming"&&r.status!=="paid"&&state(r)!=="overdue"));
// Keep every unpaid/scheduled item above paid records, with nearest due dates first.
current.sort((a,b)=>{let ap=a.status==="paid"?1:0,bp=b.status==="paid"?1:0;return ap-bp||a.due.localeCompare(b.due)});
$("pRows").innerHTML=current.length?current.map(rowHTML).join(""):`<tr>
<td colspan="5" class="pempty">No matching payments. Add or schedule a payment above.</td>
</tr>`;
let hist=oldPaid.filter(matches).filter(r=>filter==="all"||filter==="paid");
$("pArchiveCount").textContent=hist.length+" previous payment"+(hist.length===1?"":"s");
$("pArchiveRows").innerHTML=hist.length?hist.map(rowHTML).join(""):`<tr>
<td colspan="5" class="pempty">No previous-month paid records.</td>
</tr>`;
$("pArchive").hidden=hist.length===0;
}
function exportBackup(){all().then(rows=>{let a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify({format:"diary-payments-v1",payments:rows},null,2)],{type:"application/json"}));a.href=u;a.download="diary-payments-"+today()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)})}
async function importBackup(file){if(!file)return;try{let x=JSON.parse(await file.text()),rows=Array.isArray(x)?x:x.payments;if(!Array.isArray(rows))throw Error("Invalid payment backup");if(confirm("Import "+rows.length+" records? Matching IDs will be updated.")){for(let r of rows)if(r.name&&r.due)await put({...r,id:r.id||uid(),amount:Number(r.amount||0)});await render();alert("Import complete.")}}catch(e){alert("Import failed: "+e.message)}$("pFile").value=""}
function initUI(){let st=document.createElement("style");st.textContent=`
#pModal[hidden]{display:none!important}
.topbuttons #paymentsTabButton,.topbuttons button[onclick="openHouseholdRegister()"]{background:rgba(192,235,205,.16);border-color:rgba(190,231,200,.58);color:#fff;font-weight:750}
.topbuttons #paymentsTabButton:hover,.topbuttons button[onclick="openHouseholdRegister()"]:hover{background:rgba(192,235,205,.27);border-color:rgba(218,245,224,.85)}
#pModal{position:fixed;inset:0;z-index:65000;overflow:auto;background:rgba(13,31,24,.72);backdrop-filter:blur(5px);padding:14px;font:14px/1.45 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#23382d}
#pModal *{box-sizing:border-box}
#pModal .pshell{max-width:1120px;margin:8px auto;background:#f6f9f6;border:1px solid #dce7de;border-radius:20px;overflow:hidden;box-shadow:0 28px 80px rgba(0,0,0,.3)}
#pModal .phead{display:flex;align-items:center;gap:14px;padding:23px 26px;background:linear-gradient(120deg,#173e31 0%,#28684f 65%,#3d8061 100%);color:#fff}
#pModal .phead-copy{min-width:0;flex:1}
#pModal .peyebrow{margin-bottom:5px;color:#c9e8d4;font-size:10px;font-weight:800;letter-spacing:1.8px;text-transform:uppercase}
#pModal .phead h2{margin:0;color:#fff;font-size:clamp(22px,3vw,29px);line-height:1.2;letter-spacing:-.5px}
#pModal .pintro{margin:6px 0 0;color:#e1f0e6;font-size:13px;line-height:1.5}
#pModal button{padding:9px 12px;border:1px solid #d5e0d6;border-radius:9px;background:#fff;color:#3a5143;font:inherit;font-weight:650;cursor:pointer;transition:transform .12s,background .12s,border-color .12s}
#pModal button:hover{background:#f0f7f1;border-color:#9fc5aa}
#pModal button:active{transform:scale(.98)}
#pModal .phead button{flex:none;background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.25);color:#fff}
#pModal .phead button:hover{background:rgba(255,255,255,.2)}
#pModal .pbody{padding:22px 25px 24px}
#pModal .pstats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:20px}
#pModal .pstat{position:relative;min-width:0;padding:15px 15px 14px;border:1px solid #e0e9e1;border-radius:14px;background:#fff;box-shadow:0 3px 10px rgba(27,67,45,.035);overflow:hidden}
#pModal .pstat:before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:#4b9369}
#pModal .pstat:nth-child(2):before{background:#d4a34a}
#pModal .pstat:nth-child(3):before{background:#d36d63}
#pModal .pstat:nth-child(4):before{background:#7f9aaf}
#pModal .pstat small{display:block;color:#6c7c70;font-size:11px;font-weight:650;line-height:1.4}
#pModal .pstat strong{display:block;margin-top:7px;color:#203d2e;font-size:clamp(17px,2.3vw,23px);font-weight:800;letter-spacing:-.35px;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
#pModal .pstat small + small{margin-top:4px;color:#526c59}
#pModal .pform{margin-bottom:17px;padding:19px;border:1px solid #dce7dd;border-radius:15px;background:#fff;box-shadow:0 4px 14px rgba(27,67,45,.035)}
#pModal .pform h3{display:flex;align-items:center;gap:9px;margin:0 0 15px;color:#234733;font-size:17px;letter-spacing:-.2px}
#pModal .pform h3:before{content:"+";display:inline-grid;place-items:center;width:29px;height:29px;border-radius:9px;background:#e4f1e7;color:#286648;font-size:20px;font-weight:500}
#pModal .pfields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px 14px}
#pModal label{display:block;min-width:0;color:#485d4e;font-size:12px;font-weight:750}
#pModal input,#pModal select,#pModal textarea{width:100%;min-width:0;margin-top:6px;padding:10px 11px;border:1px solid #d6e0d7;border-radius:9px;background:#fbfdfb;color:#263a2d;font:14px system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;outline:none;transition:border-color .15s,box-shadow .15s}
#pModal input:focus,#pModal select:focus,#pModal textarea:focus{border-color:#3d8a61;box-shadow:0 0 0 3px rgba(61,138,97,.12);background:#fff}
#pModal textarea{min-height:72px;resize:vertical}
#pModal .wide{grid-column:1/-1}
#pModal .pbtns,#pModal .ptools{display:flex;gap:9px;flex-wrap:wrap;margin-top:15px;align-items:center}
#pModal .pbtns .primary{padding:10px 17px;border-color:#236447;background:linear-gradient(135deg,#236447,#347a55);color:#fff;box-shadow:0 4px 10px rgba(35,100,71,.15)}
#pModal .pbtns .primary:hover{background:#194e36}
#pModal .ptools{margin:0 0 12px;padding:12px;border:1px solid #e0e9e1;border-radius:12px;background:#eef4ef}
#pModal .ptools select{width:auto;min-width:155px;margin:0;background:#fff}
#pModal .ptools input{width:auto;flex:1;min-width:140px;max-width:280px;margin:0;background:#fff}
#pModal .ptools button{padding:9px 11px;font-size:12px}
#pModal .ptable{overflow:auto;border:1px solid #dce6dd;border-radius:12px;background:#fff}
#pModal table{border-collapse:separate;border-spacing:0;width:100%;min-width:700px;background:#fff;font-size:13px}
#pModal th,#pModal td{padding:12px 12px;border-bottom:1px solid #edf1ed;text-align:left;vertical-align:top}
#pModal th{background:#eaf2eb;color:#486050;font-size:10px;text-transform:uppercase;letter-spacing:.7px;white-space:nowrap}
#pModal tbody tr:last-child td{border-bottom:0}
#pModal tbody tr:hover{background:#f8fbf8}
#pModal td b{color:#263e2f}
#pModal td small{display:block;margin-top:4px;color:#78867c;font-size:11px;line-height:1.45}
#pModal .pst{display:inline-flex;align-items:center;white-space:nowrap;border-radius:999px;padding:5px 9px;font-size:11px;font-weight:800;background:#e8eff7;color:#3c5f83}
#pModal .pst.paid{background:#e1f3e5!important;color:#21683b!important}
#pModal .pst.overdue{background:#ffebe8!important;color:#a33c31!important}
#pModal .pst.today{background:#fff2d7!important;color:#8a5a09!important}
#pModal .pst.scheduled{background:#eaf0fc!important;color:#415fa0!important}
#pModal .pacts{min-width:142px;white-space:nowrap}
#pModal .pacts button{padding:5px 8px;margin:2px;font-size:11px}
#pModal .pacts button[data-a="paid"]{border-color:#b9ddc2;background:#eff9f1;color:#287042}
#pModal .pacts button[data-a="del"]{border-color:#ead3d0;background:#fff7f6;color:#a23d35}
#pModal .pempty{text-align:center;padding:28px 18px;color:#728176}
#pModal .pnote{margin:14px 2px 0;padding:11px 13px;border-left:3px solid #91bba0;border-radius:0 8px 8px 0;background:#eef5ef;color:#5e7163;font-size:11px;line-height:1.6}
@media(max-width:760px){#pModal{padding:6px}#pModal .phead{padding:18px 16px;gap:10px}#pModal .pbody{padding:14px}#pModal .pstats{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}#pModal .pstat{padding:13px 12px}#pModal .pform{padding:15px}#pModal .pfields{grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}}
@media(max-width:430px){#pModal .phead{align-items:flex-start;padding:16px 13px}#pModal .phead h2{font-size:21px}#pModal .pintro{font-size:12px}#pModal .phead button{padding:7px 8px;font-size:12px}#pModal .pbody{padding:10px}#pModal .pstats{gap:7px}#pModal .pstat strong{font-size:18px}#pModal .pfields{grid-template-columns:1fr}#pModal .wide{grid-column:auto}#pModal .ptools{padding:9px}#pModal .ptools select,#pModal .ptools input{width:100%;max-width:none;flex:1 1 100%}#pModal .pbtns>*{flex:1}#pModal .pacts{white-space:normal}}
`;
/* Premium visual refinement */
st.textContent += `
#pModal{background:radial-gradient(ellipse at top left,rgba(71,135,94,.26),transparent 45%),rgba(9,25,18,.78);backdrop-filter:blur(9px);padding:clamp(6px,2vw,20px)}
#pModal .pshell{max-width:1180px;border:1px solid rgba(255,255,255,.65);border-radius:24px;background:#f4f8f4;box-shadow:0 32px 100px rgba(0,0,0,.38)}
#pModal .phead{position:relative;isolation:isolate;overflow:hidden;padding:clamp(20px,3vw,32px);background:linear-gradient(115deg,#102f25 0%,#1c5039 48%,#438363 100%)}
#pModal .phead:after{content:"₹";position:absolute;z-index:-1;right:8%;top:-42px;font-size:190px;line-height:1;font-weight:900;color:rgba(255,255,255,.055);transform:rotate(-12deg);pointer-events:none}
#pModal .phead h2{font-size:clamp(24px,3.4vw,34px);font-weight:850;letter-spacing:-.9px}
#pModal .phead h2:before{content:"▣";display:inline-grid;place-items:center;width:42px;height:42px;margin-right:11px;border:1px solid rgba(255,255,255,.24);border-radius:13px;background:rgba(255,255,255,.12);font-size:22px;vertical-align:middle}
#pModal .phead .peyebrow{letter-spacing:2.2px}
#pModal .phead button{border-radius:12px;padding:10px 14px;font-weight:750;box-shadow:0 4px 14px rgba(0,0,0,.08)}
#pModal .pbody{padding:clamp(12px,2.2vw,28px)}
#pModal .pstats{gap:14px;margin-bottom:22px}
#pModal .pstat{padding:18px 17px 17px;border-radius:17px;box-shadow:0 5px 16px rgba(24,65,42,.045);transition:transform .18s,box-shadow .18s}
#pModal .pstat:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(24,65,42,.09)}
#pModal .pstat:before{width:5px}
#pModal .pstat:after{content:"";position:absolute;width:70px;height:70px;right:-25px;bottom:-35px;border-radius:50%;background:rgba(65,139,92,.055)}
#pModal .pstat strong{font-size:clamp(19px,2.4vw,27px);letter-spacing:-.7px}
#pModal .pform{padding:clamp(14px,2vw,23px);border-radius:18px;box-shadow:0 6px 20px rgba(27,67,45,.045)}
#pModal .pform h3{font-size:19px;margin-bottom:18px}
#pModal .pform h3:before{width:34px;height:34px;border-radius:11px;box-shadow:inset 0 0 0 1px rgba(40,102,72,.08)}
#pModal label{font-size:12px;letter-spacing:.1px}
#pModal input,#pModal select,#pModal textarea{border-radius:11px;background:#fbfdfb;padding:11px 12px}
#pModal input:focus,#pModal select:focus,#pModal textarea:focus{border-color:#39835a;box-shadow:0 0 0 4px rgba(57,131,90,.12)}
#pModal .pbtns{gap:9px;margin-top:16px}
#pModal .pbtns button,#pModal .ptools button{padding:10px 14px;border-radius:11px;font-weight:750}
#pModal .primary{background:linear-gradient(135deg,#246442,#39835a);border-color:#246442;color:#fff;box-shadow:0 5px 13px rgba(36,100,66,.18)}
#pModal .primary:hover{background:linear-gradient(135deg,#1c5335,#2d744c);border-color:#1c5335;color:#fff}
#pModal .ptools{gap:9px;margin:0 0 13px;padding:12px;border:1px solid #e0e9e1;border-radius:14px;background:#fff}
#pModal .ptools input{flex:1;min-width:145px;max-width:none;padding:10px 12px}
#pModal .ptools select{width:auto;min-width:145px;margin:0}
#pModal .ptable{border:1px solid #dce7dd;border-radius:15px;background:#fff;box-shadow:0 5px 18px rgba(27,67,45,.035)}
#pModal table{min-width:700px;background:#fff;font-size:13px}
#pModal th{position:sticky;top:0;z-index:1;padding:13px 14px;background:#eaf3ec;color:#345b42;font-size:11px;letter-spacing:.7px;text-transform:uppercase;border-bottom:1px solid #d8e6da}
#pModal td{padding:13px 14px;border-bottom:1px solid #edf2ed}
#pModal tbody tr:hover{background:#f7fbf7}
#pModal td b{color:#263f30}
#pModal .pst{padding:5px 9px;border:1px solid rgba(40,80,50,.06);font-weight:750}
#pModal .pacts button{border-radius:8px;padding:6px 8px}
#pModal .pacts button[data-a="paid"]{background:#e7f5ea;border-color:#c7e5ce;color:#21613a}
#pModal .pacts button[data-a="del"]{color:#a33d36}
#pModal .pnote{margin:15px 2px 0;padding:12px 14px;border:1px solid #e1e9e2;border-radius:12px;background:#eef5ef;color:#617365}
@media(max-width:650px){#pModal .phead{align-items:flex-start;gap:10px}#pModal .phead h2:before{width:34px;height:34px;margin-right:7px;border-radius:10px;font-size:18px}#pModal .pstats{gap:9px}#pModal .pstat{padding:13px 12px}#pModal .ptools{padding:9px}#pModal .ptools select{flex:1;min-width:120px}#pModal .ptools button{flex:1}}
@media(prefers-reduced-motion:reduce){#pModal *{transition:none!important}}
`;
st.textContent += `
#pModal .pform{position:relative;margin:0 0 20px;padding:clamp(16px,2.4vw,25px);border:1px solid #e8c77f;background:linear-gradient(135deg,#fff8e8 0%,#fffdf6 58%,#f5f9f2 100%);box-shadow:0 8px 24px rgba(134,94,28,.09)}
#pModal .pform:before{content:"SCHEDULE";position:absolute;right:17px;top:17px;padding:5px 9px;border-radius:20px;background:#f7e3ad;color:#80520c;font-size:10px;font-weight:850;letter-spacing:1px}
#pModal .pform h3{color:#68440e;font-size:clamp(18px,2.3vw,21px)}
#pModal .pform h3:before{content:"＋";background:#f6e5b9;color:#8a5a0b}
#pModal .pschedule-sub{margin:-9px 0 17px 43px;color:#856b43;font-size:12px}
#pModal .psection-title{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:20px 2px 10px}
#pModal .psection-title h3{margin:0;color:#234733;font-size:18px}
#pModal .psection-title p{margin:3px 0 0;color:#708075;font-size:12px}
#pModal .psection-mark{flex:none;padding:6px 10px;border-radius:20px;background:#e4f2e7;color:#286444;font-size:10px;font-weight:850;letter-spacing:.7px}
#pModal .prow-overdue{background:#fff4f1}#pModal .prow-today{background:#fff9e9}#pModal .prow-scheduled:nth-child(even){background:#fbfdfb}
#pModal .parchive{margin-top:15px;border:1px solid #dce5dc;border-radius:14px;background:#f1f5f1;overflow:hidden}
#pModal .parchive summary{display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center;padding:15px 17px;cursor:pointer;list-style:none;color:#405a48}
#pModal .parchive summary::-webkit-details-marker{display:none}
#pModal .parchive summary:before{content:"＋";grid-column:1;grid-row:1;display:inline-grid;place-items:center;width:23px;height:23px;margin-right:6px;border-radius:7px;background:#dce9de;color:#386448;font-weight:800;float:left}
#pModal .parchive[open] summary:before{content:"−"}
#pModal .parchive summary span{grid-column:1;grid-row:1;margin-left:32px;font-weight:800}
#pModal .parchive summary b{grid-column:2;grid-row:1;color:#5c735f;font-size:12px}
#pModal .parchive summary small{grid-column:1/-1;margin-left:32px;color:#7b897d;font-size:11px}
#pModal .parchive .ptable{margin:0 10px 10px}
#pModal .parchive[open]{background:#f7faf7}
@media(max-width:650px){#pModal .pform:before{position:static;display:inline-block;margin-bottom:10px}#pModal .pschedule-sub{margin-left:0}#pModal .psection-title{align-items:flex-start}#pModal .parchive summary{padding:13px 11px;grid-template-columns:1fr}#pModal .parchive summary b{grid-column:1;grid-row:2;margin-left:32px}#pModal .parchive summary small{grid-row:3}}
@media(min-width:651px) and (max-width:950px){#pModal .pstats{grid-template-columns:repeat(2,minmax(0,1fr))}#pModal .pfields{grid-template-columns:repeat(2,minmax(0,1fr))}}
#pModal .pdetail-row[hidden]{display:none!important}
#pModal .pdetail-row td{padding:0 14px 14px;background:#f1f7f2}
#pModal .pdetail-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:14px;border:1px solid #dce9de;border-radius:12px;background:#fff}
#pModal .pdetail-grid small{display:block;margin:0 0 4px;color:#718176;font-size:10px;text-transform:uppercase;letter-spacing:.5px}
#pModal .pdetail-grid b{display:block;overflow-wrap:anywhere;color:#294735;font-size:12px;font-weight:700}
#pModal .pdetail-wide{grid-column:1/-1}
#pModal .pacts button[data-a="details"]{border-color:#c5dbc9;background:#edf6ef;color:#286342}
@media(max-width:650px){#pModal .pdetail-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:11px}}
`;
document.head.appendChild(st);
let m=document.createElement("div");m.id="pModal";m.hidden=true;m.innerHTML=`<section class="pshell" role="dialog" aria-modal="true">
<header class="phead">
  <div class="phead-copy">
    <div class="peyebrow">BILLS • DUE DATES • PAYMENT TRACKER</div>
    <h2>Payments Register</h2>
    <p class="pintro">Keep bills organised, track what is due, and record payments in one place.</p>
  </div>
  <button id="pClose" type="button">✕ Close</button>
</header>
<div class="pbody">
  <div class="pstats">
    <div class="pstat">
      <small>✓ PAID THIS MONTH</small>
      <strong id="pPaidTotal">₹0.00</strong>
      <small>Total recorded as paid</small>
    </div>
    <div class="pstat">
      <small>◷ UPCOMING PAYMENTS</small>
      <strong id="pUpCount">0</strong>
      <small id="pUpTotal">₹0.00</small>
    </div>
    <div class="pstat">
      <small>! OVERDUE PAYMENTS</small>
      <strong id="pOverCount">0</strong>
      <small id="pOverTotal">₹0.00</small>
    </div>
    <div class="pstat">
      <small>▣ STORAGE</small>
      <strong>On this device</strong>
      <small>Export a backup regularly</small>
    </div>
  </div>
  <form id="pForm" class="pform">
    <h3 id="pFormTitle">Schedule a payment</h3>
    <p class="pschedule-sub">Add a bill, set its due date, and track it until it is paid.</p>
    <div class="pfields">
      <label>Payment / bill name *<input id="pName" required maxlength="120" placeholder="e.g. HDFC credit card">
      </label>
      <label>Category<select id="pCat">${cats.map(x=>`<option>${esc(x)}</option>`).join("")}</select>
    </label>
    <label>Amount (₹) *<input id="pAmount" type="number" min="0" step=".01" required>
    </label>
    <label>Due date *<input id="pDue" type="date" required>
    </label>
    <label>Status<select id="pStatus">
      <option value="scheduled">Scheduled / unpaid</option>
      <option value="paid">Paid</option>
    </select>
  </label>
  <label>Paid date<input id="pPaid" type="date">
  </label>
  <label>Repeat<select id="pRepeat">
    <option value="none">No repeat</option>
    <option value="weekly">Weekly</option>
    <option value="monthly">Monthly</option>
    <option value="quarterly">Quarterly</option>
    <option value="half-yearly">Half-yearly</option>
    <option value="yearly">Yearly</option>
  </select>
</label>
<label>Repeat until (optional)<input id="pEnd" type="date">
</label>
<label>Receipt / transaction reference<input id="pRef" maxlength="160">
</label>
<label class="wide">Notes<textarea id="pNotes" maxlength="1500" placeholder="Bill period or helpful details; never enter passwords, PINs or full card details.">
</textarea>
</label>
</div>
<div class="pbtns">
  <button class="primary" type="submit">Save payment</button>
  <button id="pCancel" type="button" hidden>Cancel edit</button>
  <button id="pReset" type="button">Clear form</button>
</div>
</form>
<div class="ptools">
  <select id="pFilter" aria-label="Filter">
    <option value="all">All records</option>
    <option value="upcoming">Upcoming / due</option>
    <option value="overdue">Overdue</option>
    <option value="paid">Paid</option>
  </select>
  <input id="pSearch" type="search" placeholder="Search payments">
  <button id="pExport" type="button">Export backup</button>
  <button id="pImport" type="button">Import backup</button>
  <input id="pFile" type="file" accept=".json,application/json" hidden>
</div>
<div class="psection-title">
  <div>
    <h3>Upcoming &amp; unpaid payments</h3>
    <p>Scheduled and overdue items appear first.</p>
  </div>
  <span class="psection-mark">● LIVE LIST</span>
</div>
<div class="ptable">
  <table>
    <thead>
      <tr>
        <th>Payment</th>
        <th>Amount</th>
        <th>Due / paid date</th>
        <th>Status</th>
        <th>Actions</th>
      </tr>
    </thead>
    <tbody id="pRows">
    </tbody>
  </table>
</div>
<details id="pArchive" class="parchive" hidden>
  <summary>
    <span>🗂 Previous Payments</span>
    <b id="pArchiveCount">0 previous payments</b>
    <small>Paid in earlier months · Tap to view</small>
  </summary>
  <div class="ptable">
    <table>
      <thead>
        <tr>
          <th>Payment</th>
          <th>Amount</th>
          <th>Due / paid date</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody id="pArchiveRows">
      </tbody>
    </table>
  </div>
</details>
<p class="pnote">Payments are stored locally in this browser, separately from diary entries. They are not sent to a server. Export a backup regularly, especially before changing devices or clearing browser data. This tool records and schedules bills; it does not pay them automatically. Browser reminders are not guaranteed when Chrome is closed.</p>
</div>
</section>`;document.body.appendChild(m);
$("pClose").onclick=()=>$("pModal").hidden=true;m.onclick=e=>{if(e.target===m)m.hidden=true};$("pForm").onsubmit=e=>save(e).catch(x=>alert("Save failed: "+x.message));$("pCancel").onclick=reset;$("pReset").onclick=reset;$("pFilter").onchange=e=>{filter=e.target.value;render()};$("pSearch").oninput=e=>{search=e.target.value;render()};$("pExport").onclick=exportBackup;$("pImport").onclick=()=>$("pFile").click();$("pFile").onchange=e=>importBackup(e.target.files[0]);for(const listId of ["pRows","pArchiveRows"])$(listId).onclick=async e=>{let b=e.target.closest("button[data-a]");if(!b)return;let r=(await all()).find(x=>x.id===b.dataset.id);if(!r)return;if(b.dataset.a==="details"){let detail=$("pdetail-"+b.dataset.id),isOpen=detail&&!detail.hidden;if(detail)detail.hidden=isOpen;b.setAttribute("aria-expanded",String(!isOpen));b.textContent=isOpen?"▾ Details":"▴ Hide details";return}if(b.dataset.a==="edit"){editing=r.id;$("pName").value=r.name;$("pCat").value=r.category;$("pAmount").value=r.amount;$("pDue").value=r.due;$("pStatus").value=r.status;$("pPaid").value=r.paidDate||"";$("pRepeat").value=r.repeat||"none";$("pEnd").value=r.end||"";$("pRef").value=r.reference||"";$("pNotes").value=r.notes||"";$("pFormTitle").textContent="Edit payment";$("pCancel").hidden=false;$("pName").focus()}else if(b.dataset.a==="del"){if(confirm(`Delete "${r.name}" from this device?`)){await del(r.id);await render()}}else if(b.dataset.a==="paid"&&confirm(`Mark "${r.name}" as paid?`))await markPaid(r)};reset()}
async function init(){initUI();await openDB();await render();window.renderPayments=render}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>init().catch(e=>console.error("Payments tab failed",e)));else init().catch(e=>console.error("Payments tab failed",e));
})();
