import { requireAQXSession } from "./auth-guard.js?v=20261211-bridgefix3";
const auth = await requireAQXSession();
if (!auth) throw new Error("AQX session required");
const live = auth.data;
const $ = selector => document.querySelector(selector);
const api = auth.request;
const currentUserId = live.user_id;
const toLocal = v => { if(!v) return ""; const d=new Date(v); return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16); };
const bookingStatus = b => b.status==="requested"?"طلب جديد":b.status==="accepted"?(b.scheduled_start?(b.schedule_confirmed_at?"موعد مؤكد":"موعد مقترح"):"مقبول · بانتظار تحديد الموعد"):b.status==="completed"?"مكتمل":b.status==="declined"?"مرفوض":b.status==="cancelled"?"ملغي":b.status==="in_progress"?"قيد التنفيذ":b.status==="disputed"?"قيد النزاع":"بانتظار التأكيد";
const offerTitle = id => live.offers.find(x=>x.id===id)?.title || "خدمة";
const demo = {
 profile:live.profile||{},trust:live.trust||{completed_exchanges:0,approved_reviews:0,average_rating:null,verified_skills:0},skills:live.skills||[],notifications:live.notifications||[],unreadNotifications:Number(live.unread_notifications||0),
 balance:live.balance, earned:live.earned, spent:live.spent, held:live.held||0,
 bookings:live.bookings.map(b=>({id:b.id,service:b.offer?.title||offerTitle(b.offer_id),person:(b.requester_id===currentUserId?b.provider_id:b.requester_id).slice(0,8),date:b.scheduled_start?new Date(b.scheduled_start).toLocaleString("ar-EG",{dateStyle:"medium",timeStyle:"short"}):"لم يحدد بعد",hours:b.duration_minutes/60,status:bookingStatus(b),kind:["requested","accepted","in_progress","awaiting_confirmation","disputed"].includes(b.status)?"قادمة":"سابقة",raw:b})),
 offers:live.offers.filter(x=>x.provider_id===currentUserId).map(x=>({id:x.id,name:x.title,category:x.category?.name||"—",duration:x.duration_minutes/60,availability:x.status==="active"?"متاح":"متوقف",description:x.description,delivery_label:x.delivery_mode==="in_person"?"حضوري":x.delivery_mode==="hybrid"?"عن بُعد أو حضوري":"عن بُعد",location_label:[x.city,x.country_code].filter(Boolean).join(" · ")||"غير محدد",raw:x})),
 ledger:live.ledger.map(x=>({date:new Date(x.created_at).toLocaleDateString("ar-EG"),type:x.entry_type==="earned"?"اكتساب":"استخدام",detail:x.description||"حركة رصيد",change:(Number(x.amount)>=0?"+":"")+Number(x.amount).toFixed(2),balance:"—"})),
 reviews:live.reviews.map(x=>({name:x.reviewer_id.slice(0,8),stars:"★".repeat(x.rating)+"☆".repeat(5-x.rating),service:"حجز مكتمل",comment:x.comment||""})),
 disputes:live.disputes.map(x=>({id:x.id,subject:x.reason,status:x.status,date:new Date(x.created_at).toLocaleDateString("ar-EG")})),
 catalog:live.offers.filter(x=>x.status==="active").map(x=>({id:x.id,name:x.title,category:x.category?.name||"خدمات",provider:x.provider_id.slice(0,8),rating:"—",reviews:0,hours:x.duration_minutes/60,description:x.description,provider_id:x.provider_id})),
 requests:live.bookings.filter(x=>x.requester_id===currentUserId),
 inboundRequests:live.bookings.filter(x=>x.provider_id===currentUserId).map(x=>({id:x.id,service:x.offer?.title||offerTitle(x.offer_id),requester:x.requester_id.slice(0,8),requesterRating:"—",hours:x.duration_minutes/60,created:new Date(x.created_at).toLocaleString("ar-EG"),note:x.notes||"—",status:bookingStatus(x),appointment:toLocal(x.scheduled_start)})),
 filters:{category:"الكل",query:""}
};
function persistDemo(){}
const nav=[["dashboard","⌂","نظرة عامة","dashboard.html"],["market","⌕","سوق الخدمات","marketplace.html"],["bookings","▦","حجوزاتي","bookings.html"],["inbox","↙","الطلبات الواردة","provider-requests.html"],["offers","◇","خدماتي المعروضة","offers.html"],["ledger","◷","رصيد الوقت والسجل","time-ledger.html"],["trust","☆","التقييمات والنزاعات","trust-center.html"],["membership","✧","العضوية والمزايا","membership.html"],["account","◎","ملفي الشخصي","account.html"],["notifications","♧","الإشعارات","notifications.html"]];
const page=document.body.dataset.page||"dashboard";
const titles={dashboard:"لوحة المستخدم",market:"سوق الخدمات",bookings:"حجوزاتي",inbox:"الطلبات الواردة",offers:"خدماتي المعروضة",ledger:"رصيد الوقت والسجل",trust:"التقييمات والنزاعات",membership:"العضوية والمزايا",account:"ملفي الشخصي",notifications:"مركز الإشعارات"};
const fmt=n=>Number(n).toFixed(2);
const esc=value=>String(value??"").replace(/[&<>"']/g,ch=>ch==="&"?"&amp;":ch==="<"?"&lt;":ch===">"?"&gt;":ch==='"'?"&quot;":"&#39;");
function shell(content){
 const links=nav.map(([key,ico,label,url])=>`<a class="side-link ${page===key?"active":""}" href="./${url}"><span>${ico}</span>${label}</a>`).join("");
 return `<header class="dash-topbar"><button class="menu-toggle" type="button" data-menu-toggle aria-label="فتح القائمة الجانبية" aria-expanded="false">☰</button><a class="brand" href="./dashboard.html"><span class="brand-mark">AQX</span><span><b>TIME EXCHANGE</b><small>بورصة الوقت العالمية</small></span></a><div class="top-actions"><span class="demo-chip">● جلسة AQX نشطة</span><button class="reset-demo" data-reset-demo>خروج آمن</button><a class="market-link" href="./marketplace.html">السوق ↗</a></div></header><div class="dashboard-shell"><aside class="sidebar" id="member-sidebar"><a class="member-mini" href="./account.html"><div class="avatar">م</div><div><strong>عضو AQX</strong><small>حساب AQX موثق</small></div></a><nav class="side-nav" aria-label="القائمة الجانبية">${links}</nav><div class="sidebar-note"><span>مبدأ بورصة الوقت</span><p>ساعة خدمة مكتملة = ساعة رصيد. الوقت ليس نقودًا ولا يُشترى أو يُباع أو يُسحب.</p></div></aside><button class="sidebar-scrim" type="button" data-menu-close aria-label="إغلاق القائمة الجانبية"></button><main id="app-main" class="main-content">${content}<footer class="dash-footer"><b>AQX TIME EXCHANGE</b><span>البيانات مرتبطة بمحرك بورصة الوقت.</span></footer></main></div><div class="toast" id="toast" role="status" aria-live="polite"></div>`;
}
function head(kicker,title,sub,action=""){return `<div class="page-heading"><div><span class="eyebrow">${kicker}</span><h1>${title}</h1><p>${sub}</p></div>${action}</div>`;}
function stats(items){return `<section class="metric-grid">${items.map(([label,value,note,ico])=>`<article class="metric-card"><div class="metric-head"><span>${label}</span><b>${ico}</b></div><strong class="metric-value">${value}</strong><small>${note}</small></article>`).join("")}</section>`;}
function table(headers,rows){return `<div class="table-wrap"><table><thead><tr>${headers.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.length?rows.join(""):`<tr><td colspan="${headers.length}" class="table-empty">لا توجد بيانات في هذا العرض.</td></tr>`}</tbody></table></div>`;}
let marketState={offers:[],loading:false,error:"",offset:0,limit:20,hasMore:false,category:"الكل",query:"",country:"",city:"",mode:""};
let matchState={interests:[],matches:[],loading:false,error:"",message:""};
function smartMatchSection(){
 const chips=matchState.interests.map(x=>'<span class="match-chip">'+esc(x.skill_name)+' <button type="button" aria-label="حذف الاهتمام '+esc(x.skill_name)+'" data-interest-remove="'+esc(x.id)+'">×</button></span>').join("");
 const cards=matchState.matches.map(x=>'<article class="match-card"><div class="match-card-top"><span class="match-score">توافق '+esc(x.match_score)+'%</span><span class="service-category">'+esc(x.matched_skill)+'</span></div><h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p><div class="match-provider"><span class="mini-avatar">'+esc((x.provider_name||"A").slice(0,1))+'</span><span>'+esc(x.provider_name)+'</span><span class="match-rating">'+(x.average_rating===null?"لا يوجد تقييم بعد":"★ "+esc(x.average_rating)+" · "+esc(x.approved_review_count)+" تقييم معتمد")+'</span></div><div class="market-meta"><span>⌖ '+esc([x.provider_city,x.provider_country_code].filter(Boolean).join(" · ")||"الموقع غير محدد")+'</span><span>◈ '+(x.delivery_mode==="in_person"?"حضوري":x.delivery_mode==="hybrid"?"مرن":"عن بُعد")+'</span><span>◷ '+fmt(Number(x.duration_minutes||0)/60)+' ساعة</span></div><div class="match-reasons">'+(x.match_reasons||[]).map(v=>'<span>'+esc(v)+'</span>').join("")+'</div><div class="match-card-action"><button class="primary-action small" type="button" data-request="'+esc(x.offer_id)+'">اطلب الخدمة</button><small>'+(x.completed_exchanges?esc(x.completed_exchanges)+' تبادل مكتمل':'عضو جديد في المجتمع')+'</small></div></article>').join("");
 const body=matchState.loading?'<div class="match-empty">نبحث عن فرص منشورة تناسب اهتماماتك…</div>':matchState.error?'<div class="match-empty match-error">'+esc(matchState.error)+'</div>':cards?'<div class="match-grid">'+cards+'</div>':'<div class="match-empty"><b>'+esc(matchState.message||"ابدأ بإضافة المهارات التي تبحث عنها.")+'</b><p>'+(matchState.interests.length?"سنقارن اهتماماتك بالعروض المنشورة والملفات العامة والتقييمات المعتمدة.":"أضف مهارة أو مجالًا تريد تعلمه أو الحصول على خدمة فيه.")+'</p></div>';
 return '<section class="panel smart-match-panel"><div class="panel-heading"><div><span class="eyebrow">AQX SMART MATCH</span><h2>فرص مصممة حسب اهتماماتك</h2></div><span class="panel-count">مطابقة فعلية من السوق</span></div><p class="trust-note">اكتب ما تبحث عنه، وسيقارن المحرك ذلك بالخدمات المنشورة، مع مراعاة الموقع والتقييمات المعتمدة. لا تظهر توصية إلا إذا وُجد عرض حقيقي.</p><form id="smart-interest-form" class="match-interest-form"><label class="market-field"><span>المهارة أو الخدمة التي تبحث عنها</span><input name="skill_name" required minlength="2" maxlength="80" placeholder="مثال: تعلم اللغة الإنجليزية"></label><button class="primary-action small" type="submit">أضف وابدأ المطابقة</button></form>'+(chips?'<div class="match-chips">'+chips+'</div>':'')+body+'</section>';
}
function market(){
 const cats=["الكل",...live.categories.map(x=>x.name)];
 const shown=marketState.offers.filter(x=>marketState.category==="الكل"||x.category===marketState.category);
 const cards=shown.map(x=>'<article class="service-card"><div class="service-top"><span class="service-category">'+esc(x.category)+'</span><span class="rating">عرض منشور</span></div><h2>'+esc(x.name)+'</h2><p>'+esc(x.description)+'</p><div class="provider-line"><span class="mini-avatar">'+esc(x.provider.slice(0,1))+'</span><span>مقدم الخدمة<strong>'+esc(x.provider)+'</strong></span></div><div class="market-meta"><span>⌖ '+esc([x.city,x.country].filter(Boolean).join(" · ")||"الموقع غير محدد")+'</span><span>◈ '+esc(x.delivery_label)+'</span></div><div class="service-bottom"><span><b>'+fmt(x.hours)+'</b> ساعة خدمة</span><button class="primary-action small" data-request="'+esc(x.id)+'">اطلب الخدمة</button></div></article>').join("");
 const resultText=marketState.loading?"جارٍ البحث في عروض المجتمع العالمي…":marketState.error?esc(marketState.error):cards||"لا توجد خدمات مطابقة في هذه الصفحة. جرّب تعديل البحث أو الفلاتر.";
 return head("تبادل المهارات والخبرات","سوق الخدمات العالمي","اكتشف خدمات الأعضاء المنشورة، وابحث حسب الدولة والمدينة وطريقة تقديم الخدمة.",'<a class="primary-action" href="./offers.html">اعرض خدمتك ←</a>')+smartMatchSection()+
 '<section class="panel search-panel"><div class="market-search-main"><label class="market-field market-keyword"><span>ابحث عن خدمة أو مهارة</span><input id="market-search" type="search" placeholder="مثال: تصميم، ترجمة، برمجة…" value="'+esc(marketState.query)+'"></label><label class="market-field"><span>الدولة (اختياري)</span><input id="market-country" maxlength="2" placeholder="رمز الدولة مثل EG" value="'+esc(marketState.country)+'"></label><label class="market-field"><span>المدينة</span><input id="market-city" maxlength="80" placeholder="اسم المدينة" value="'+esc(marketState.city)+'"></label></div><div class="market-search-filters"><label class="market-field"><span>التصنيف</span><select id="market-category">'+cats.map(c=>'<option '+(marketState.category===c?"selected":"")+'>'+esc(c)+'</option>').join("")+'</select></label><label class="market-field"><span>طريقة تقديم الخدمة</span><select id="market-mode"><option value="">كل الطرق</option><option value="remote" '+(marketState.mode==="remote"?"selected":"") +'>عن بُعد</option><option value="in_person" '+(marketState.mode==="in_person"?"selected":"") +'>حضوري</option><option value="hybrid" '+(marketState.mode==="hybrid"?"selected":"") +'>عن بُعد أو حضوري</option></select></label><button type="button" class="secondary-action market-reset" data-market-reset>مسح الفلاتر</button><span class="result-count">'+(marketState.loading?"…":shown.length+" خدمة")+'</span></div></section>'+
 '<section class="market-results-head"><div><span class="eyebrow">اكتشاف عالمي</span><b>الخدمات المتاحة</b></div><small>النتائج من العروض المنشورة في قاعدة البيانات</small></section>'+
 (marketState.loading?'<section class="panel market-loading"><span class="loading-orbit"></span><b>نبحث لك عن أفضل تطابق…</b><small>يتم تحديث النتائج من السوق المباشر</small></section>':marketState.error?'<section class="panel empty-state market-error"><b>تعذر تحميل نتائج السوق</b><p>'+esc(marketState.error)+'</p><button type="button" class="secondary-action" data-market-retry>إعادة المحاولة</button></section>':cards?'<section class="service-grid" id="service-grid">'+cards+'</section>':'<section class="panel empty-state" id="service-grid"><div class="empty-icon">⌕</div><b>لا توجد خدمات مطابقة حاليًا</b><p>جرّب كلمة بحث أخرى أو غيّر الدولة والمدينة وطريقة تقديم الخدمة.</p></section>')+
 '<section class="market-pagination"><button class="secondary-action" type="button" data-market-prev '+(marketState.offset===0||marketState.loading?"disabled":"") +'>السابق</button><span>صفحة '+(Math.floor(marketState.offset/marketState.limit)+1)+'</span><button class="primary-action small" type="button" data-market-next '+(!marketState.hasMore||marketState.loading?"disabled":"") +'>التالي</button></section>'+
 '<p class="demo-footnote">لا تظهر في السوق إلا الخدمات المنشورة. بيانات مقدمي الخدمات لا تتضمن تقييمات غير معتمدة.</p>';
}
function dashboard(){
 return head("أهلاً بك في مجتمع AQX","مساحة العضو","تابع نشاطك، رصيدك، خدماتك، وحجوزاتك من مكان واحد.",'<a class="primary-action" href="./marketplace.html">اكتشف الخدمات ←</a>')+
 '<div class="demo-banner"><b>حساب AQX مباشر</b><span>تستخدم الصفحة جلسة AQX مركزية وبيانات قاعدة البيانات الفعلية.</span></div>'+
 stats([["رصيد الوقت المتاح",fmt(demo.balance)+" س","متاح للاستخدام في الخدمات","◷"],["حجوزات نشطة",demo.bookings.filter(x=>x.kind==="قادمة").length,"طلبات ومواعيد فعلية","▦"],["خدمات منشورة",demo.offers.length,"خدماتك في السوق","◇"],["إجمالي الوقت المكتسب",fmt(demo.earned)+" س","من خدمات مكتملة","✧"]])+
 '<section class="content-grid"><article class="panel"><div class="panel-heading"><div><span class="eyebrow">القادم</span><h2>الحجوزات القادمة</h2></div><a href="./bookings.html">كل الحجوزات ←</a></div>'+table(["الخدمة","الطرف الآخر","الموعد","الحالة"],demo.bookings.filter(x=>x.kind==="قادمة").map(x=>`<tr><td>${esc(x.service)}</td><td>${esc(x.person)}</td><td>${esc(x.date)}</td><td><span class="state-pill">${esc(x.status)}</span></td></tr>`))+'</article><article class="panel"><div class="panel-heading"><div><span class="eyebrow">آخر نشاط</span><h2>حركة رصيد الوقت</h2></div><a href="./time-ledger.html">السجل الكامل ←</a></div>'+table(["العملية","التفاصيل","التغيير"],demo.ledger.slice(0,3).map(x=>`<tr><td>${esc(x.type)}</td><td>${esc(x.detail)}</td><td class="positive">${esc(x.change)}</td></tr>`))+'</article></section>'+
 '<section class="quick-pages">'+nav.slice(1).map(([k,ico,label,url])=>`<a class="quick-page" href="./${url}"><span>${ico}</span><div><b>${label}</b><small>افتح صفحة ${label}</small></div><i>←</i></a>`).join("")+'</section>';
}
function providerRequests(){
 const pending=demo.inboundRequests.filter(x=>["طلب جديد","مقبول · بانتظار تحديد الموعد","موعد مؤكد"].includes(x.status)).length;
 const cards=demo.inboundRequests.map(x=>`<article class="panel request-card"><div class="panel-heading"><div><span class="eyebrow">${esc(x.id)} · ${esc(x.created)}</span><h2>${esc(x.service)}</h2></div><span class="state-pill">${esc(x.status)}</span></div><div class="content-grid"><div><b>طالب الخدمة</b><p>${esc(x.requester)} · ★ ${esc(x.requesterRating)}</p><b>المدة المطلوبة</b><p>${fmt(x.hours)} ساعة</p><b>تفاصيل الطلب</b><p>${esc(x.note)}</p></div><div><b>الموعد</b><p>${esc(x.appointment||"لم يُحدد بعد")}</p>${["موعد مقترح","مكتمل"].includes(x.status)?`<a class="primary-action small" href="./execution-room.html?booking=${esc(x.id)}">افتح غرفة التنفيذ ←</a>`:""}${x.status==="طلب جديد"?`<div class="action-row"><button class="primary-action small" data-incoming-accept="${esc(x.id)}">قبول الطلب</button><button class="secondary-action" data-incoming-reject="${esc(x.id)}">رفض الطلب</button></div>`:x.status==="مقبول · بانتظار تحديد الموعد"?`<label>اقترح موعدًا<input type="datetime-local" data-appointment-input="${esc(x.id)}" value="${x.appointment||""}"></label><button class="primary-action small" data-incoming-schedule="${esc(x.id)}">إرسال الموعد المقترح</button>`:x.status==="موعد مقترح"?`<span class="state-pill">بانتظار تأكيد الموعد من طالب الخدمة</span><a class="text-action" href="./execution-room.html?booking=${esc(x.id)}">غرفة التنفيذ</a>`:x.status==="موعد مؤكد"?`<button class="primary-action small" data-incoming-start="${esc(x.id)}">بدء تنفيذ الخدمة</button><a class="text-action" href="./execution-room.html?booking=${esc(x.id)}">غرفة التنفيذ</a>`:x.status==="قيد التنفيذ"?`<button class="primary-action small" data-incoming-complete="${esc(x.id)}">تأكيد إتمام الخدمة</button><a class="primary-action small" href="./execution-room.html?booking=${esc(x.id)}">غرفة التنفيذ</a>`:x.status==="مكتمل"?`<span class="state-pill">تم احتساب ${fmt(x.hours)} ساعة في رصيدك الفعلي</span>`:""}</div></div></article>`).join("");
 return head("إدارة خدماتك","الطلبات الواردة","تابع طلبات الأعضاء على خدماتك، واقبل أو ارفض، ثم اقترح موعدًا وتابع الإتمام.")+
 stats([["كل الطلبات",demo.inboundRequests.length,"طلبات وصلت لخدماتك","↙"],["تحتاج إجراء",pending,"قبول أو تحديد موعد","◷"],["مكتملة",demo.inboundRequests.filter(x=>x.status==="مكتمل").length,"طلبات تم تنفيذها","✓"],["مرفوضة",demo.inboundRequests.filter(x=>x.status==="مرفوض").length,"طلبات لم يتم قبولها","—"]])+
 (cards||'<section class="panel empty-state">لا توجد طلبات واردة حاليًا. عند طلب أحد الأعضاء خدمة منشورة باسمك ستظهر هنا.</section>')+
 '<p class="demo-footnote">تُدار الطلبات والحجوزات عبر محرك بورصة الوقت وقاعدة البيانات.</p>';
}
function bookings(){
 const rows=demo.bookings.map(x=>{
  const raw=x.raw||{},actions=[];
  if(raw.status==="accepted"&&raw.scheduled_start&&!raw.schedule_confirmed_at&&raw.requester_user_id===currentUserId)actions.push('<button class="text-action" data-confirm-schedule="'+x.id+'">تأكيد الموعد</button>');
  if(["requested","accepted"].includes(raw.status))actions.push('<button class="text-action" data-cancel="'+x.id+'">إلغاء الحجز</button>');
  if(raw.status==="in_progress"&&raw.provider_id===currentUserId)actions.push('<button class="text-action" data-booking-confirm="'+x.id+'">تأكيد الإتمام</button>');
  actions.push('<a class="text-action" href="./execution-room.html?booking='+x.id+'">غرفة التنفيذ</a>');
  return '<tr><td><b>'+x.id.slice(0,8)+'</b></td><td>'+x.service+'</td><td>'+x.person+'</td><td>'+x.date+'</td><td>'+fmt(x.hours)+' س</td><td><span class="state-pill">'+x.status+'</span></td><td>'+actions.join(' · ')+'</td></tr>';
 });
 return head("إدارة المواعيد","حجوزاتي","طلبات واردة وصادرة، حجوزات قادمة، وسجل الخدمات المكتملة.")+
 stats([["كل الحجوزات",demo.bookings.length,"سجلات فعلية","▦"],["قادمة",demo.bookings.filter(x=>x.kind==="قادمة").length,"تحتاج متابعة","◷"],["مكتملة",demo.bookings.filter(x=>x.status==="مكتمل").length,"خدمات تم تنفيذها","✓"],["طلبات صادرة",demo.requests.length,"من سوق الخدمات","＋"]])+
 '<section class="panel"><div class="panel-heading"><div><span class="eyebrow">كل الأنشطة</span><h2>قائمة الحجوزات</h2></div><a href="./marketplace.html">اطلب خدمة جديدة ←</a></div>'+table(["رقم","الخدمة","مقدم/طالب الخدمة","الموعد","المدة","الحالة","إجراء"],rows)+'</section>';
}
function offers(){
 const rows=demo.offers.map(x=>`<tr><td><b>${esc(x.id)}</b></td><td>${esc(x.name)}<small class="cell-sub">${esc(x.description)}</small></td><td>${esc(x.category)}</td><td>${fmt(x.duration)} س</td><td>${esc(x.delivery_label)}</td><td>${esc(x.location_label)}</td><td><span class="state-pill">${x.availability}</span></td><td><button class="text-action" data-toggle-offer="${esc(x.id)}">${x.availability==="متاح"?"إيقاف":"إعادة نشر"}</button></td></tr>`);
 const categoryOptions=live.categories.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("");
 const localZone=Intl.DateTimeFormat().resolvedOptions().timeZone||live.profile?.timezone||"UTC";
 const country=live.profile?.country_code||"",city=live.profile?.city||"";
 return head("شارك مهاراتك","خدماتي المعروضة","انشر خدمة مع موقعها وطريقة تقديمها لتصل إلى الأعضاء المناسبين حول العالم.")+
 `<section class="panel form-panel"><div class="panel-heading"><div><span class="eyebrow">إضافة عرض جديد</span><h2>انشر خدمة للمجتمع</h2></div><span class="state-pill">مجاني لكل الأعضاء</span></div><form id="offer-form" class="demo-form"><label>اسم الخدمة<input name="name" required maxlength="80" placeholder="مثال: تعليم أساسيات التصميم"></label><label>التصنيف<select name="category_id" required>${categoryOptions}</select></label><label>مدة الخدمة بالساعات<input name="duration" type="number" min=".25" max="8" step=".25" value="1" required></label><label>طريقة تقديم الخدمة<select name="delivery_mode"><option value="remote">عن بُعد</option><option value="in_person">حضوري</option><option value="hybrid">عن بُعد أو حضوري</option></select></label><label>رمز الدولة (اختياري)<input name="country_code" maxlength="2" pattern="[A-Za-z]{2}" value="${esc(country)}" placeholder="EG"></label><label>المدينة (اختياري)<input name="city" maxlength="80" value="${esc(city)}" placeholder="القاهرة"></label><label class="wide">المنطقة الزمنية<input name="timezone" required maxlength="80" value="${esc(localZone)}" placeholder="Africa/Cairo"><small class="field-hint">تُقترح تلقائيًا من إعدادات جهازك، ويمكنك تعديلها.</small></label><label class="wide">وصف الخدمة<textarea name="description" rows="3" required placeholder="اشرح ما الذي سيحصل عليه طالب الخدمة…"></textarea></label><button class="primary-action" type="submit">إضافة العرض الفعلي ←</button></form></section><section class="panel"><div class="panel-heading"><div><span class="eyebrow">إدارة عروضك</span><h2>الخدمات المنشورة</h2></div><span class="panel-count">${demo.offers.length} عروض</span></div>${table(["الرمز","الخدمة","التصنيف","المدة","طريقة التقديم","الموقع","الحالة","إجراء"],rows)}</section>`;
}
function ledger(){
 return head("شفافية رصيد الوقت","رصيد الوقت والسجل","كل اكتساب أو استخدام موثق في كشف حساب واضح.")+stats([["الرصيد المتاح",fmt(demo.balance)+" ساعة","الرصيد الفعلي","◷"],["إجمالي المكتسب",fmt(demo.earned)+" ساعة","من تنفيذ الخدمات","＋"],["إجمالي المستخدم",fmt(demo.spent)+" ساعة","في طلب خدمات الآخرين","−"],["الوقت المحجوز في خزنة AQX",fmt(demo.held)+" ساعة","رصيد محمي مرتبط بحجوزات مقبولة","◈"]])+'<section class="panel"><div class="panel-heading"><div><span class="eyebrow">كشف الحساب</span><h2>سجل الحركات</h2></div><button class="secondary-action" data-export>طباعة / حفظ السجل</button></div>'+table(["التاريخ","نوع الحركة","التفاصيل","التغيير","الرصيد بعد الحركة"],demo.ledger.map(x=>`<tr><td>${esc(x.date)}</td><td><span class="state-pill">${esc(x.type)}</span></td><td>${esc(x.detail)}</td><td class="${x.change.startsWith("+")?"positive":"negative"}">${esc(x.change)} ساعة</td><td>${esc(x.balance)} ساعة</td></tr>`))+'<div class="rule-note"><b>قاعدة أساسية:</b> رصيد الوقت منفصل عن USD ومحفظة AQX وأي نقاط. لا شراء أو بيع أو شحن أو سحب أو استرداد أو تحويل ساعات إلى أموال.</div></section>';
}
function trust(){
 const completed=live.bookings.filter(b=>b.status==="completed");
 const disputeEligible=live.bookings.filter(b=>["accepted","in_progress","awaiting_confirmation"].includes(b.status));
 const disputeOptions=disputeEligible.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.offer?.title||offerTitle(b.offer_id))+' · '+(b.requester_id===currentUserId?'أنت طالب الخدمة':'أنت مقدم الخدمة')+'</option>').join("");
 const bookingOptions=completed.map(b=>{
  const other=b.requester_id===currentUserId?b.provider_id:b.requester_id;
  const service=b.offer?.title||offerTitle(b.offer_id);
  return '<option value="'+esc(b.id)+'">'+esc(service)+' · العضو '+esc(String(other||"").slice(0,8))+'</option>';
 }).join("");
 const hasCompleted=completed.length>0;
 return head("المجتمع الآمن","التقييمات والنزاعات","التقييم بعد إنجاز الخدمة، ومسار واضح لحماية حقوق الطرفين.")+
 '<section class="content-grid"><article class="panel"><div class="panel-heading"><div><span class="eyebrow">سمعتك</span><h2>تقييمات استلمتها</h2></div><span class="rating">تقييمات الأعضاء المسجلة</span></div>'+
 (demo.reviews.length?demo.reviews.map(x=>`<div class="review-item"><div class="review-head"><b>${esc(x.name)}</b><span class="rating">${esc(x.stars)}</span></div><small>${esc(x.service)}</small><p>${esc(x.comment)}</p></div>`).join(""):'<div class="empty-state compact"><strong>لا توجد تقييمات مستلمة بعد</strong><p>ستظهر التقييمات المعتمدة هنا بعد إتمام الخدمات.</p></div>')+
 '</article><article class="panel"><div class="panel-heading"><div><span class="eyebrow">حماية الحقوق</span><h2>النزاعات وطلبات المراجعة</h2></div><span class="panel-count">'+demo.disputes.length+' طلب</span></div>'+
 (demo.disputes.length?demo.disputes.map(x=>`<div class="dispute-item"><b>${esc(x.id)} · ${esc(x.subject)}</b><small>${esc(x.date)}</small><span class="state-pill">${esc(x.status)}</span></div>`).join(""):'<div class="empty-state compact"><strong>لا توجد نزاعات مسجلة</strong><p>يمكنك فتح نزاع متعلق بحجز مؤهل عند الحاجة.</p></div>')+
 '</article></section>'+
 '<section class="panel form-panel"><div class="panel-heading"><div><span class="eyebrow">حماية حقوقك</span><h2>فتح نزاع متعلق بحجز</h2></div></div>'+
 '<p class="trust-note">اختر حجزًا مؤهلًا من حسابك واشرح المشكلة. ستراجع المنظومة أهلية الحجز وصلاحية طلبك قبل تسجيل النزاع.</p>'+
 '<form id="dispute-form" class="demo-form"><label class="wide">الحجز<select name="booking_id" required '+(disputeEligible.length?'':'disabled')+'><option value="">اختر الحجز محل النزاع</option>'+disputeOptions+'</select></label>'+
 '<label class="wide">تفاصيل المشكلة<textarea name="reason" required minlength="10" maxlength="5000" rows="3" placeholder="اشرح ما حدث بوضوح، دون مشاركة كلمات مرور أو بيانات حساسة"></textarea></label>'+
 '<div class="wide"><button class="primary-action" type="submit" '+(disputeEligible.length?'':'disabled')+'>إرسال طلب النزاع</button></div></form>'+
 (disputeEligible.length?'':'<div class="empty-state compact"><strong>لا يوجد حجز مؤهل حاليًا</strong><p>يمكن فتح النزاع عند وجود حجز مقبول أو قيد التنفيذ أو بانتظار تأكيد الإتمام.</p></div>')+
 '</section>'+
 '<section class="panel form-panel"><div class="panel-heading"><div><span class="eyebrow">بعد إتمام الحجز</span><h2>قيّم تجربة التبادل</h2></div></div>'+
 '<p class="trust-note">اختر حجزًا مكتملًا من حسابك. لا يمكن إرسال تقييم مرتبط بحجز غير مكتمل، ويظل اعتماد التقييم خاضعًا لقواعد المراجعة.</p>'+
 '<form id="review-form" class="demo-form">'+
 '<label class="wide">الحجز المكتمل<select name="booking_id" required '+(hasCompleted?'':'disabled')+'><option value="">اختر الحجز الذي تريد تقييمه</option>'+bookingOptions+'</select></label>'+
 '<label>التقييم<select name="stars"><option value="5">★★★★★ · 5</option><option value="4">★★★★☆ · 4</option><option value="3">★★★☆☆ · 3</option><option value="2">★★☆☆☆ · 2</option><option value="1">★☆☆☆☆ · 1</option></select></label>'+
 '<label class="wide">تعليقك<textarea name="comment" required maxlength="5000" rows="2" placeholder="اكتب ملاحظتك عن التجربة"></textarea></label>'+
 '<div class="wide"><button class="primary-action" type="submit" '+(hasCompleted?'':'disabled')+'>إرسال التقييم المرتبط بالحجز</button></div></form>'+
 (hasCompleted?'':'<div class="empty-state compact"><strong>لا توجد حجوزات مكتملة مؤهلة حاليًا</strong><p>بعد إتمام أول تبادل، سيظهر الحجز هنا لتقييم الطرف الآخر.</p></div>')+
 '</section>';
}
function membership(){
 const benefits=[["إحصائيات متقدمة","تحليل الأداء والطلب ومعدلات إكمال الخدمات."],["أدوات تنظيم وجدولة","تقويم موسّع وتنبيهات وتنظيم أوقات التوفر."],["إدارة الفرق والمؤسسات","إدارة أعضاء وأدوار ومساحات عمل جماعية."]];
 return head("عضوية عادلة وشفافة","العضوية والمزايا","كل الوظائف الأساسية مجانية عالميًا؛ المدفوع للمزايا الإضافية فقط.")+'<section class="membership-hero"><div><span class="eyebrow">العضوية الأساسية</span><h2>ابدأ وشارك واستفد مجانًا</h2><p>لا تحتاج إلى اشتراك لتصفح الخدمات أو نشرها أو طلبها أو الحجز أو اكتساب واستخدام رصيد الوقت أو التقييمات أو النزاعات.</p><span class="free-stamp">مجانية عالميًا · الوظائف الأساسية كاملة</span></div><div class="hero-mark">AQX<br><small>TIME</small></div></section><section class="panel"><div class="panel-heading"><div><span class="eyebrow">مزايا اختيارية</span><h2>مساحة التطوير المدفوع</h2></div><span class="state-pill">معاينة فعلية</span></div><div class="paid-grid">'+benefits.map((x,i)=>`<article class="paid-card"><div class="paid-icon">${["▥","◷","♧"][i]}</div><h3>${x[0]}</h3><p>${x[1]}</p><button class="secondary-action" data-preview="${i}">معاينة الميزة</button></article>`).join("")+'</div><div class="paid-preview" id="paid-preview">اختر ميزة لعرض نموذجها الفعلي.</div><div class="rule-note">لم تُعتمد بعد أسماء الباقات أو الأسعار أو دورات الفوترة؛ لذلك لا يوجد شراء أو تفعيل اشتراك هنا. لا تُحجب أي وظيفة أساسية خلف اشتراك مدفوع.</div></section>';
}
function notifications(){
 const unread=demo.notifications.filter(x=>!x.read_at).length;
 const rows=demo.notifications.map(x=>{
  const isRead=!!x.read_at,href=x.notification_type==="message_received"&&x.payload?.booking_id?"./execution-room.html?booking="+encodeURIComponent(x.payload.booking_id):"./bookings.html";
  const icon=x.notification_type==="message_received"?"✉":x.notification_type==="booking_completed"?"✓":x.notification_type==="booking_disputed"?"⚑":x.notification_type==="appointment_proposed"||x.notification_type==="appointment_confirmed"?"◷":"◈";
  return '<article class="notification-item '+(isRead?"is-read":"is-unread")+'"><span class="notification-icon">'+icon+'</span><div class="notification-copy"><div class="notification-title"><b>'+esc(x.title||"إشعار من AQX")+'</b><small>'+esc(new Date(x.created_at).toLocaleString("ar-EG",{dateStyle:"medium",timeStyle:"short"}))+'</small></div><p>'+esc(x.body||"يوجد تحديث جديد في حسابك.")+'</p><div class="notification-actions"><a href="'+href+'">فتح التفاصيل ←</a>'+(isRead?'<span class="notification-read-label">تمت القراءة</span>':'<button class="text-action" type="button" data-notification-read="'+esc(x.id)+'">تحديد كمقروء</button>')+'</div></div></article>';
 }).join("");
 return head("ابقَ على اطلاع","مركز الإشعارات","كل تحديثات طلباتك ومواعيدك ورسائلك في مكان واحد.",'<button class="secondary-action" type="button" data-notifications-read-all '+(unread?"":"disabled")+'>تعليم الكل كمقروء</button>')+
 stats([["إشعارات غير مقروءة",unread,"تحتاج إلى الاطلاع","●"],["كل الإشعارات",demo.notifications.length,"آخر 50 تحديثًا","♧"],["إشعارات مقروءة",demo.notifications.length-unread,"تمت مراجعتها","✓"]])+
 '<section class="panel notification-panel"><div class="panel-heading"><div><span class="eyebrow">التحديثات الشخصية</span><h2>آخر نشاط على حسابك</h2></div><span class="panel-count">'+unread+' جديد</span></div>'+
 (rows?'<div class="notification-list">'+rows+'</div>':'<div class="empty-state"><div class="empty-icon">♧</div><strong>لا توجد إشعارات حتى الآن</strong><p>ستظهر هنا تحديثات الطلبات والحجوزات والمواعيد والرسائل تلقائيًا.</p></div>')+
 '</section>';
}
function account(){
 const p=demo.profile,t=demo.trust,done=Number(t.completed_exchanges||0),reviews=Number(t.approved_reviews||0),avg=t.average_rating;
 const badges=[];
 if(done>=1)badges.push("أول إنجاز");
 if(done>=5)badges.push("صانع قيمة");
 if(done>=10)badges.push("عضو مؤثر");
 if(reviews>=3&&Number(avg)>=4.5)badges.push("تقدير المجتمع");
 const initials=(p.display_name||"AQX").trim().split(/\\s+/).slice(0,2).map(x=>x[0]).join("");
 const avatar=p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="الصورة الشخصية" loading="lazy">':esc(initials||"AQX");
 const skillRows=demo.skills.map(x=>'<article class="skill-row"><div><b>'+esc(x.skill_name)+'</b><small>'+ (x.verification_status==="verified"?"مهارة موثقة":x.verification_status==="evidence_submitted"?"تم إرسال رابط الإثبات · بانتظار التحقق":"مهارة معلنة ذاتيًا · غير موثقة")+'</small>'+(x.evidence_url?'<a href="'+esc(x.evidence_url)+'" target="_blank" rel="noopener noreferrer">عرض الإثبات</a>':"")+'</div><button class="text-action" type="button" data-skill-delete="'+esc(x.id)+'">حذف</button></article>').join("");
 return head("ملف العضو العالمي","هويتك ومهاراتك","مساحتك المهنية داخل شبكة AQX. بيانات الهوية المركزية وتسجيل الدخول يظلان كما هما.")+
 '<section class="profile-hero"><div class="profile-avatar">'+avatar+'</div><div><h2>'+esc(p.display_name||"عضو AQX")+'</h2><p>معرّف العضو: <b dir="ltr">'+esc(currentUserId)+'</b></p><span class="state-pill">جلسة AQX موثقة</span><p>'+esc([p.city,p.country_code].filter(Boolean).join(" · ")||"أضف موقعك لتعريف المجتمع بك")+'</p></div></section>'+
 '<section class="trust-grid">'+
 '<article class="trust-stat"><b>'+done+'</b><span>تبادلات مكتملة</span><small>من الحجوزات الفعلية</small></article>'+
 '<article class="trust-stat"><b>'+reviews+'</b><span>تقييمات معتمدة</span><small>بعد مراجعة المحتوى</small></article>'+
 '<article class="trust-stat"><b>'+(avg===null||avg===undefined?"—":Number(avg).toFixed(2)+"/5")+'</b><span>متوسط التقييم</span><small>لا يظهر قبل وجود تقييمات</small></article>'+
 '<article class="trust-stat"><b>'+Number(t.verified_skills||0)+'</b><span>مهارات موثقة</span><small>الادعاءات الذاتية لا تُحسب</small></article></section>'+
 '<section class="panel"><div class="panel-heading"><div><span class="eyebrow">إنجازات موثقة</span><h2>أوسمة رحلتك</h2></div><span class="panel-count">'+badges.length+' وسام</span></div>'+
 (badges.length?'<div class="badge-row">'+badges.map(x=>'<span class="achievement-badge">✦ '+x+'</span>').join("")+'</div>':'<div class="empty-state compact"><strong>رحلتك تبدأ بأول تبادل ناجح</strong><p>الأوسمة تُمنح تلقائيًا عند تحقق إنجازات حقيقية، ولا يمكن شراؤها.</p></div>')+
 '<p class="trust-note">مؤشرات الثقة هنا وصفية وشفافة؛ لا يوجد تقييم سري أو عقوبة آلية، ولا تُحتسب إلا التقييمات المعتمدة والتبادلات المكتملة.</p></section>'+
 '<section class="panel form-panel"><div class="panel-heading"><div><span class="eyebrow">الملف العام</span><h2>تحديث بياناتك</h2></div></div><form id="profile-form" class="demo-form">'+
 '<label>الاسم الظاهر<input name="display_name" required minlength="2" maxlength="70" value="'+esc(p.display_name||"عضو AQX")+'"></label>'+
 '<label>رابط الصورة الشخصية (اختياري)<input name="avatar_url" type="url" placeholder="https://" value="'+esc(p.avatar_url||"")+'"></label>'+
 '<label class="wide">نبذة عنك<textarea name="bio" rows="3" maxlength="500" placeholder="عرّف المجتمع بخبرتك وما تحب تقديمه">'+esc(p.bio||"")+'</textarea></label>'+
 '<label>رمز الدولة<input name="country_code" maxlength="2" placeholder="EG" value="'+esc(p.country_code||"")+'"></label>'+
 '<label>المحافظة / المنطقة<input name="region" maxlength="80" value="'+esc(p.region||"")+'"></label>'+
 '<label>المدينة<input name="city" maxlength="80" value="'+esc(p.city||"")+'"></label>'+
 '<label>المنطقة الزمنية (IANA)<input name="timezone" required value="'+esc(p.timezone&&p.timezone!=="UTC"?p.timezone:(Intl.DateTimeFormat().resolvedOptions().timeZone||p.timezone||"UTC"))+'" placeholder="Africa/Cairo"></label>'+
 '<label>لغة العرض<select name="locale"><option value="ar" '+(p.locale==="ar"?"selected":"")+'>العربية</option><option value="en" '+(p.locale==="en"?"selected":"")+'>English</option></select></label>'+
 '<div class="wide"><button class="primary-action" type="submit">حفظ الملف الشخصي</button></div></form></section>'+
 '<section class="panel form-panel"><div class="panel-heading"><div><span class="eyebrow">AQX Skill Passport</span><h2>جواز المهارات</h2></div><span class="panel-count">'+demo.skills.length+' مهارة</span></div>'+
 '<p class="trust-note">أضف المهارات التي تقدمها. ستظهر بوضوح كمهارات معلنة ذاتيًا حتى يراجعها فريق التوثيق؛ إرسال رابط لا يعني اعتماد المهارة تلقائيًا.</p>'+
 '<form id="skill-form" class="demo-form"><label>اسم المهارة<input name="skill_name" required minlength="2" maxlength="60" placeholder="مثال: التصميم الجرافيكي"></label><label>رابط إثبات (اختياري)<input name="evidence_url" type="url" placeholder="رابط أعمال أو شهادة يبدأ بـ https://"></label><div class="wide"><button class="primary-action" type="submit">إضافة إلى جواز المهارات</button></div></form>'+
 (demo.skills.length?'<div class="skill-list">'+skillRows+'</div>':'<div class="empty-state compact"><strong>جوازك ينتظر أول مهارة</strong><p>أضف مهاراتك وخبراتك لتسهيل اكتشافك في مجتمع بورصة الوقت.</p></div>')+
 '</section>'+
 '<section class="panel"><h2>حماية الحساب والهوية</h2><ul class="clean-list"><li>تسجيل الدخول والتحقق من الجلسة من بوابة AQX المركزية.</li><li>الاسم والبريد ووسائل الدخول الأساسية تُدار من حساب AQX المركزي.</li><li>ملف بورصة الوقت لا يغيّر كلمة المرور أو جلسات الهوية المركزية.</li></ul><a class="secondary-action" href="https://id.alqurmanix.com/login.html">إدارة حساب AQX المركزي</a></section>';
}
const renderers={dashboard,market,bookings,inbox:providerRequests,offers,ledger,trust,membership,account,notifications};
$("#app").innerHTML=shell((renderers[page]||dashboard)());
if(page==="market"){loadMarketOffers(true);loadSmartMatches();}
function toast(msg){const el=$("#toast");if(!el)return;el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600);}
function renderMarket(){const app=$("#app");if(!app||page!=="market")return;app.innerHTML=shell(market());}
let marketTimer=0,marketRequest=0;
async function loadSmartMatches(){
 if(page!=="market")return;
 matchState.loading=true;matchState.error="";renderMarket();
 try{const r=await api("smart_matches",{});if(!r?.success)throw new Error(r?.error||"تعذر تحميل المطابقات.");matchState.interests=Array.isArray(r.interests)?r.interests:[];matchState.matches=Array.isArray(r.matches)?r.matches:[];matchState.message=r.message||"";}catch(e){matchState.error=e.message||"تعذر تحميل المطابقات.";}finally{matchState.loading=false;renderMarket();}
}
async function loadMarketOffers(reset=true){
 if(page!=="market")return;
 if(reset)marketState.offset=0;
 const request=++marketRequest;marketState.loading=true;marketState.error="";renderMarket();
 try{
  const result=await api("search_offers",{query:marketState.query,locale:live.profile?.locale||"ar",country_code:marketState.country.trim().toUpperCase()||null,city:marketState.city.trim()||null,delivery_mode:marketState.mode||null,limit:marketState.limit,offset:marketState.offset});
  if(request!==marketRequest)return;
  if(!result?.success)throw new Error(result?.error||"لم تصل نتائج صالحة من السوق.");
  const rows=Array.isArray(result.offers)?result.offers:[];
  marketState.offers=rows.map(x=>({id:x.offer_id,name:x.title||"خدمة",description:x.description||"",provider:String(x.provider_user_id||"").slice(0,8),category:live.categories.find(c=>c.id===x.category_id)?.name||"خدمات متنوعة",hours:Number(x.duration_minutes||0)/60,city:x.city||"",country:x.country_code||"",delivery_label:x.delivery_mode==="in_person"?"حضوري":x.delivery_mode==="hybrid"?"عن بُعد أو حضوري":"عن بُعد"}));
  marketState.hasMore=rows.length===marketState.limit;
 }catch(error){if(request!==marketRequest)return;marketState.offers=[];marketState.hasMore=false;marketState.error=error.message||"حدث خطأ أثناء البحث.";}
 marketState.loading=false;renderMarket();
}
function scheduleMarketSearch(){clearTimeout(marketTimer);marketTimer=setTimeout(()=>loadMarketOffers(true),320);}

document.addEventListener("input",e=>{
 if(e.target.id==="market-search"){marketState.query=e.target.value;scheduleMarketSearch();}
 if(e.target.id==="market-country"){marketState.country=e.target.value;scheduleMarketSearch();}
 if(e.target.id==="market-city"){marketState.city=e.target.value;scheduleMarketSearch();}
});
document.addEventListener("change",e=>{
 if(e.target.id==="market-category"){marketState.category=e.target.value;renderMarket();}
 if(e.target.id==="market-mode"){marketState.mode=e.target.value;loadMarketOffers(true);}
});
document.addEventListener("click",async e=>{
 const logout=e.target.closest("[data-reset-demo]"); if(logout){e.preventDefault();e.stopImmediatePropagation();sessionStorage.removeItem("aqx_time_exchange_service_session");location.replace("https://id.alqurmanix.com/login.html?return_to="+encodeURIComponent(location.origin+"/dashboard.html"));return;}
 const request=e.target.closest("[data-request]"); if(request){e.preventDefault();e.stopImmediatePropagation();try{const r=await api("request_booking",{offer_id:request.dataset.request,notes:prompt("تفاصيل طلب الخدمة (اختياري):")||"",timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC"});if(r?.success){toast("تم إرسال الطلب وحفظه في قاعدة البيانات.");location.reload();}else toast(r?.error||"تعذر إرسال الطلب");}catch(x){toast(x.message);}return;}
 const accept=e.target.closest("[data-incoming-accept]"); if(accept){e.preventDefault();e.stopImmediatePropagation();await updateBooking(accept.dataset.incomingAccept,"accept");return;}
 const reject=e.target.closest("[data-incoming-reject]"); if(reject){e.preventDefault();e.stopImmediatePropagation();await updateBooking(reject.dataset.incomingReject,"decline");return;}
 const schedule=e.target.closest("[data-incoming-schedule]"); if(schedule){e.preventDefault();e.stopImmediatePropagation();const value=document.querySelector('[data-appointment-input="'+schedule.dataset.incomingSchedule+'"]')?.value;if(!value){toast("اختر موعدًا أولًا.");return;}try{const r=await api("schedule_booking",{booking_id:schedule.dataset.incomingSchedule,scheduled_start:new Date(value).toISOString(),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC"});if(r?.success){toast("تم حفظ الموعد في قاعدة البيانات.");location.reload();}else toast(r?.error||"تعذر تحديد الموعد");}catch(x){toast(x.message);}return;}
 const confirmSchedule=e.target.closest("[data-confirm-schedule]"); if(confirmSchedule){e.preventDefault();e.stopImmediatePropagation();try{const r=await api("confirm_schedule",{booking_id:confirmSchedule.dataset.confirmSchedule});if(r?.success){toast("تم تأكيد الموعد بنجاح.");location.reload();}else toast(r?.error||"تعذر تأكيد الموعد");}catch(x){toast(x.message);}return;}
 const start=e.target.closest("[data-incoming-start]"); if(start){e.preventDefault();e.stopImmediatePropagation();await updateBooking(start.dataset.incomingStart,"start");return;}
 const complete=e.target.closest("[data-incoming-complete]"); if(complete){e.preventDefault();e.stopImmediatePropagation();await updateBooking(complete.dataset.incomingComplete,"confirm");return;}
 const toggle=e.target.closest("[data-toggle-offer]"); if(toggle){e.preventDefault();e.stopImmediatePropagation();const x=demo.offers.find(o=>o.id===toggle.dataset.toggleOffer);try{const r=await api("update_offer",{id:x.id,status:x.availability==="متاح"?"paused":"active"});if(r?.success){toast("تم تحديث حالة الخدمة.");location.reload();}else toast(r?.error||"تعذر تحديث الخدمة");}catch(err){toast(err.message);}return;}
 const confirmBooking=e.target.closest("[data-booking-confirm]");if(confirmBooking){e.preventDefault();e.stopImmediatePropagation();await updateBooking(confirmBooking.dataset.bookingConfirm,"confirm");return;}
 const cancel=e.target.closest("[data-cancel]"); if(cancel){e.preventDefault();e.stopImmediatePropagation();await updateBooking(demo.bookings.find(x=>x.id===cancel.dataset.cancel)?.id,"cancel");return;}
 
},true);
async function updateBooking(id,action){if(!id)return;try{const r=await api("update_booking",{booking_id:id,booking_action:action});if(r?.success){toast("تم تحديث الحجز.");location.reload();}else toast(r?.error||"تعذر تحديث الحجز");}catch(x){toast(x.message);}}
document.addEventListener("submit",async e=>{
 const f=e.target;
 if(f.id==="smart-interest-form"){e.preventDefault();e.stopImmediatePropagation();const v=new FormData(f),skill=String(v.get("skill_name")||"").trim();try{const r=await api("save_match_interest",{skill_name:skill});if(!r?.success)throw new Error(r?.error||"تعذر حفظ الاهتمام.");f.reset();toast("تم حفظ اهتمامك. نبحث الآن عن فرص مناسبة.");await loadSmartMatches();}catch(x){toast(x.message);}return;}
 if(f.id==="offer-form"){e.preventDefault();e.stopImmediatePropagation();const v=new FormData(f),cat=live.categories.find(x=>x.id===v.get("category_id"));try{const r=await api("create_offer",{title:v.get("name"),category_id:cat?.id,duration_minutes:Math.round(Number(v.get("duration"))*60),description:v.get("description"),delivery_mode:v.get("delivery_mode"),country_code:String(v.get("country_code")||"").trim().toUpperCase(),city:String(v.get("city")||"").trim(),timezone:String(v.get("timezone")||"").trim()});if(r?.success){toast("تم نشر الخدمة في السوق.");location.reload();}else toast(r?.error||"تعذر نشر الخدمة");}catch(x){toast(x.message);}return;}
 if(f.id==="dispute-form"){e.preventDefault();e.stopImmediatePropagation();const v=new FormData(f),id=String(v.get("booking_id")||""),reason=String(v.get("reason")||"").trim();if(!id){toast("اختر الحجز محل النزاع.");return;}if(reason.length<10){toast("اكتب تفاصيل أوضح للمشكلة (10 أحرف على الأقل).");return;}try{const r=await api("open_dispute",{booking_id:id,reason});if(r?.success){toast("تم تسجيل طلب النزاع.");location.reload();}else toast(r?.error||"تعذر فتح النزاع");}catch(x){toast(x.message);}return;}
 if(f.id==="review-form"){e.preventDefault();e.stopImmediatePropagation();const v=new FormData(f),id=String(v.get("booking_id")||"");if(!id){toast("اختر حجزًا مكتملًا أولًا.");return;}const rating=Number(v.get("stars"));if(!Number.isInteger(rating)||rating<1||rating>5){toast("اختر تقييمًا صحيحًا من 1 إلى 5.");return;}try{const r=await api("create_review",{booking_id:id,rating,comment:v.get("comment")});if(r?.success){toast("تم إرسال التقييم.");location.reload();}else toast(r?.error||"تعذر إرسال التقييم");}catch(x){toast(x.message);}return;}
 if(f.id==="profile-form"){e.preventDefault();e.stopImmediatePropagation();const v=new FormData(f);try{const r=await api("update_profile",{display_name:v.get("display_name"),avatar_url:v.get("avatar_url"),bio:v.get("bio"),country_code:v.get("country_code"),region:v.get("region"),city:v.get("city"),timezone:v.get("timezone"),locale:v.get("locale")});if(r?.success){toast("تم حفظ ملفك الشخصي.");location.reload();}else toast(r?.error||"تعذر حفظ الملف");}catch(x){toast(x.message);}return;}
 if(f.id==="skill-form"){e.preventDefault();e.stopImmediatePropagation();const v=new FormData(f);try{const r=await api("create_member_skill",{skill_name:v.get("skill_name"),evidence_url:v.get("evidence_url")});if(r?.success){toast("أُضيفت المهارة إلى جوازك.");location.reload();}else toast(r?.error||"تعذر إضافة المهارة");}catch(x){toast(x.message);}return;}
},true);
document.addEventListener("click",async e=>{
 const interestRemove=e.target.closest("[data-interest-remove]");if(interestRemove){e.preventDefault();try{const r=await api("delete_match_interest",{interest_id:interestRemove.dataset.interestRemove});if(!r?.success)throw new Error(r?.error||"تعذر حذف الاهتمام.");toast("تم حذف الاهتمام.");await loadSmartMatches();}catch(x){toast(x.message);}return;}
 const marketReset=e.target.closest("[data-market-reset]");if(marketReset){e.preventDefault();marketState={...marketState,offers:[],loading:false,error:"",offset:0,category:"الكل",query:"",country:"",city:"",mode:""};loadMarketOffers(true);return;}
 const marketRetry=e.target.closest("[data-market-retry]");if(marketRetry){e.preventDefault();loadMarketOffers(false);return;}
 const marketPrev=e.target.closest("[data-market-prev]");if(marketPrev){e.preventDefault();if(marketState.offset>=marketState.limit){marketState.offset-=marketState.limit;loadMarketOffers(false);}return;}
 const marketNext=e.target.closest("[data-market-next]");if(marketNext){e.preventDefault();if(marketState.hasMore){marketState.offset+=marketState.limit;loadMarketOffers(false);}return;}
 const notificationRead=e.target.closest("[data-notification-read]");if(notificationRead){e.preventDefault();e.stopImmediatePropagation();try{const r=await api("mark_notification_read",{notification_id:notificationRead.dataset.notificationRead});if(r?.success){toast("تم تحديث الإشعار.");location.reload();}else toast(r?.error||"تعذر تحديث الإشعار");}catch(x){toast(x.message);}return;}
 const notificationReadAll=e.target.closest("[data-notifications-read-all]");if(notificationReadAll){e.preventDefault();e.stopImmediatePropagation();try{const r=await api("mark_all_notifications_read",{});if(r?.success){toast("تم تعليم الإشعارات كمقروءة.");location.reload();}else toast(r?.error||"تعذر تحديث الإشعارات");}catch(x){toast(x.message);}return;}
 const skillDelete=e.target.closest("[data-skill-delete]");if(skillDelete){e.preventDefault();e.stopImmediatePropagation();if(!confirm("حذف هذه المهارة من جوازك؟"))return;try{const r=await api("delete_member_skill",{skill_id:skillDelete.dataset.skillDelete});if(r?.success){toast("تم حذف المهارة.");location.reload();}else toast(r?.error||"تعذر حذف المهارة");}catch(x){toast(x.message);}return;}
 const menu=e.target.closest("[data-menu-toggle]");if(menu){const side=$("#member-sidebar"),open=side?.classList.toggle("is-open")||false;menu.setAttribute("aria-expanded",String(open));document.body.classList.toggle("menu-open",open);return;}
 if(e.target.closest("[data-menu-close]")){$("#member-sidebar")?.classList.remove("is-open");document.querySelector("[data-menu-toggle]")?.setAttribute("aria-expanded","false");document.body.classList.remove("menu-open");return;}
 const cat=e.target.closest("[data-category]");if(cat){demo.filters.category=cat.dataset.category;document.querySelectorAll("[data-category]").forEach(b=>b.classList.toggle("selected",b.dataset.category===demo.filters.category));renderMarket();return;}
 const prev=e.target.closest("[data-preview]");if(prev){const names=["الإحصائيات المتقدمة","أدوات التنظيم والجدولة","إدارة الفرق والمؤسسات"];const details=["تحليل أداء الخدمات والطلبات وساعات الإنجاز.","تنظيم أوقات التوفر والحجوزات.","إدارة أعضاء وأدوار ومساحات عمل جماعية."];$("#paid-preview").innerHTML="<b>"+names[+prev.dataset.preview]+"</b><p>"+details[+prev.dataset.preview]+"</p><span class='state-pill'>ميزة اختيارية · تصور مستقبلي</span>";return;}
 if(e.target.closest("[data-export]"))window.print();
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){$("#member-sidebar")?.classList.remove("is-open");document.querySelector("[data-menu-toggle]")?.setAttribute("aria-expanded","false");document.body.classList.remove("menu-open");}});
