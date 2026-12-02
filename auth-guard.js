const IDENTITY_BRIDGE="https://fkiokwwztbyztleeuwks.supabase.co/functions/v1/aqx-time-exchange-bridge";
const LOGIN="https://id.alqurmanix.com/login.html";
const TOKEN_KEY="aqx_time_exchange_service_session";
const LAST_KEY="aqx_time_exchange_last_activity";
const IDLE_MS=15*60*1000;
let token="";
let idleTimer=0;
function cleanUrl(){return location.origin+location.pathname+location.search;}
function goLogin(reason=""){try{sessionStorage.removeItem(TOKEN_KEY);sessionStorage.removeItem(LAST_KEY);}catch{}document.documentElement.style.background="#8f1724";document.body.innerHTML='<main style="min-height:100vh;display:grid;place-items:center;background:#8f1724;color:#fff;font-family:system-ui;text-align:center;padding:24px"><section><h1 style="font-size:26px">تم إيقاف الوصول</h1><p>يلزم تسجيل الدخول واجتياز الفحص الأمني المركزي.</p></section></main>';const u=new URL(LOGIN);u.searchParams.set("return_to",cleanUrl());u.searchParams.set("service","time-exchange");if(reason)u.searchParams.set("reason",reason);location.replace(u.toString());}
function captureHandoff(){
 const params=new URLSearchParams(location.hash.replace(/^#/,""));
 for(const [key,value] of params.entries()){
  if(value && /service|session/i.test(key.replace(/[^a-z]/gi,"")) || (value&&["service_session_token","aqx_service_session_token"].includes(key))){
   sessionStorage.setItem(TOKEN_KEY,value);token=value;break;
  }
 }
 if(location.hash && token) history.replaceState(null,"",cleanUrl());
}
function touch(){sessionStorage.setItem(LAST_KEY,String(Date.now()));}
function installIdleGuard(){
 const activity=()=>touch();
 ["pointerdown","keydown","touchstart","scroll","click"].forEach(n=>addEventListener(n,activity,{passive:true}));
 touch();
 const enforceIdle=()=>{const last=Number(sessionStorage.getItem(LAST_KEY)||0);if(!last||Date.now()-last>IDLE_MS)goLogin("idle-timeout");};
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)enforceIdle();});
 addEventListener("focus",enforceIdle);
 idleTimer=setInterval(()=>{const last=Number(sessionStorage.getItem(LAST_KEY)||0);if(!last||Date.now()-last>IDLE_MS){clearInterval(idleTimer);goLogin("idle-timeout");}},15000);
 addEventListener("pagehide",()=>clearInterval(idleTimer),{once:true});
}
async function call(action,payload={}){
 const response=await fetch(IDENTITY_BRIDGE,{method:"POST",headers:{"Content-Type":"application/json","x-aqx-service-session":token},cache:"no-store",body:JSON.stringify({action,payload})});
 const data=await response.json().catch(()=>({error:"INVALID_SERVER_RESPONSE"}));
 if(response.status===401||response.status===403||response.status===410){goLogin("session-invalid");return null;}
 if(!response.ok)throw new Error(data.error||"تعذر تنفيذ الطلب");
 return data;
}
export async function requireAQXSession(){
 captureHandoff();
 token=token||sessionStorage.getItem(TOKEN_KEY)||"";
 if(!token){goLogin("session-required");return null;}
 const last=Number(sessionStorage.getItem(LAST_KEY)||0);
 if(last&&Date.now()-last>IDLE_MS){goLogin("idle-timeout");return null;}
 installIdleGuard();
 window.aqxTimeExchangeRequest=call;
 try{
  const data=await call("bootstrap");
  if(!data||data.success!==true){document.body.innerHTML='<main style="min-height:100vh;display:grid;place-items:center;background:#fff;color:#26304a;font-family:system-ui;text-align:center;padding:24px"><section><h1>تعذر تحميل حسابك</h1><p>لم يرجع محرك بورصة الوقت بيانات صالحة. أعد المحاولة، وإذا استمرت المشكلة سجّل الدخول من جديد.</p><button onclick="location.reload()">إعادة المحاولة</button> <a href="https://id.alqurmanix.com/login.html?return_to=https%3A%2F%2Ftime.alqurmanix.com%2Fdashboard.html">تسجيل الدخول</a></section></main>';return null;}
  document.documentElement.dataset.aqxAuthenticated="true";
  return {data,userId:data.user_id,request:call};
 }catch(error){
  document.body.innerHTML='<main style="min-height:100vh;display:grid;place-items:center;background:#fff1f2;color:#991b1b;font-family:system-ui;text-align:center;padding:24px"><section><h1>تعذر الاتصال بمحرك بورصة الوقت</h1><p></p><button onclick="location.reload()">إعادة المحاولة</button></section></main>';
  document.querySelector("p").textContent=error.message||"خطأ في الاتصال";
  return null;
 }
}
