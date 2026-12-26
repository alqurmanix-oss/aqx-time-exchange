import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const DB_URL=Deno.env.get("SUPABASE_URL")||"", SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const IDENTITY_CHECK="https://fkiokwwztbyztleeuwks.supabase.co/functions/v1/aqx-time-exchange-session-check";
const ORIGIN="https://time.alqurmanix.com";
const cors={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"content-type, x-aqx-service-session","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const localized=(v:any)=>typeof v==="string"?v:(v?.ar||v?.en||(v&&Object.values(v)[0])||"");
const db=()=>createClient(DB_URL,SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}).schema("app_private");
const key=()=>crypto.randomUUID()+"-"+crypto.randomUUID();
async function identity(token:string){const r=await fetch(IDENTITY_CHECK,{method:"POST",headers:{"Content-Type":"application/json","x-aqx-time-session":token},body:"{}"});const d=await r.json().catch(()=>({}));if(!r.ok||d.valid!==true||!d.user_id)throw new Error("جلسة AQX غير صالحة. سجّل الدخول من جديد.");return d.user_id as string;}
async function bootstrap(userId:string){
 const s=db();
 const {error:pe}=await s.from("member_profiles").upsert({user_id:userId,display_name:"عضو AQX",timezone:"UTC",locale:"ar"},{onConflict:"user_id",ignoreDuplicates:true});if(pe)throw pe;
 const {error:we}=await s.from("time_wallets").upsert({user_id:userId},{onConflict:"user_id",ignoreDuplicates:true});if(we)throw we;
 const [profile,wallet,categories,offers,bookings,ledger,reviews,disputes,skills,availability,notificationsRows,unreadCount]=await Promise.all([
  s.from("member_profiles").select("user_id,display_name,avatar_url,bio,country_code,region,city,locale,timezone,account_status,created_at").eq("user_id",userId).single(),
  s.from("time_wallets").select("available_minutes,held_minutes,lifetime_earned_minutes,lifetime_spent_minutes").eq("user_id",userId).single(),
  s.from("service_categories").select("id,slug,name,description").eq("is_active",true).order("sort_order"),
  s.from("service_offers").select("id,provider_user_id,category_id,title,description,duration_minutes,status,delivery_mode,country_code,city,created_at,category:service_categories(id,name)").in("status",["published","paused"]).order("created_at",{ascending:false}).limit(250),
  s.from("bookings").select("id,offer_id,requester_user_id,provider_user_id,status,scheduled_start_at,schedule_confirmed_at,timezone,agreed_minutes,requester_note,created_at,offer:service_offers(id,title,category_id)").or("requester_user_id.eq."+userId+",provider_user_id.eq."+userId).order("created_at",{ascending:false}).limit(250),
  s.from("ledger_entries").select("delta_minutes,entry_role,balance_bucket,created_at,transaction:ledger_transactions(description,transaction_type)").eq("user_id",userId).order("created_at",{ascending:false}).limit(250),
   s.from("reviews").select("id,reviewer_user_id,reviewee_user_id,rating,review_text,created_at,booking_id").eq("reviewee_user_id",userId).eq("moderation_status","approved").order("created_at",{ascending:false}).limit(100),
  s.from("disputes").select("id,booking_id,opened_by_user_id,against_user_id,reason_code,description,status,created_at").or("opened_by_user_id.eq."+userId+",against_user_id.eq."+userId).order("created_at",{ascending:false}).limit(100),
  s.from("member_skills").select("id,skill_name,evidence_url,verification_status,created_at").eq("user_id",userId).order("created_at",{ascending:false}).limit(40),
  s.from("member_availability_windows").select("id,weekday,start_time,end_time,timezone,is_active,created_at").eq("user_id",userId).order("weekday").order("start_time"),
  s.from("notifications").select("id,notification_type,title,body,payload,read_at,created_at").eq("user_id",userId).order("created_at",{ascending:false}).limit(50),
  s.from("notifications").select("id",{count:"exact",head:true}).eq("user_id",userId).is("read_at",null)
 ]);
 for(const x of [profile,wallet,categories,offers,bookings,ledger,reviews,disputes,skills,availability,notificationsRows,unreadCount])if(x.error)throw x.error;
 if(!wallet.data)throw new Error("Member wallet is not initialized.");
 const cats=(categories.data||[]).map((c:any)=>({...c,name:localized(c.name)})), catMap=new Map(cats.map((c:any)=>[c.id,c]));
 const off=(offers.data||[]).map((o:any)=>({...o,provider_id:o.provider_user_id,status:o.status==="published"?"active":o.status,category:{id:o.category?.id||o.category_id,name:localized(o.category?.name)||catMap.get(o.category_id)?.name||"—"}}));
 const offerMap=new Map(off.map((o:any)=>[o.id,o]));
 return {success:true,user_id:userId,profile:profile.data,balance:Number(wallet.data?.available_minutes||0)/60,earned:Number(wallet.data?.lifetime_earned_minutes||0)/60,spent:Number(wallet.data?.lifetime_spent_minutes||0)/60,held:Number(wallet.data?.held_minutes||0)/60,categories:cats,offers:off,
 bookings:(bookings.data||[]).map((b:any)=>({id:b.id,offer_id:b.offer_id,requester_id:b.requester_user_id,provider_id:b.provider_user_id,status:b.status,scheduled_start:b.scheduled_start_at,schedule_confirmed_at:b.schedule_confirmed_at,timezone:b.timezone,duration_minutes:b.agreed_minutes,notes:b.requester_note,created_at:b.created_at,offer:b.offer||offerMap.get(b.offer_id)||null})),
 ledger:(ledger.data||[]).map((e:any)=>({created_at:e.created_at,entry_type:e.entry_role==="credit"?"earned":"used",amount:Number(e.delta_minutes||0)/60,description:e.transaction?.description||e.transaction?.transaction_type||"حركة رصيد"})),
 reviews:(reviews.data||[]).map((v:any)=>({id:v.id,reviewer_id:v.reviewer_user_id,rating:v.rating,comment:v.review_text,created_at:v.created_at})),
 skills:(skills.data||[]).map((v:any)=>({id:v.id,skill_name:v.skill_name,evidence_url:v.evidence_url,verification_status:v.verification_status,created_at:v.created_at})),
 availability:(availability.data||[]).map((v:any)=>({id:v.id,weekday:v.weekday,start_time:v.start_time,end_time:v.end_time,timezone:v.timezone,is_active:v.is_active})),
 notifications:(notificationsRows.data||[]).map((v:any)=>({id:v.id,notification_type:v.notification_type,title:localized(v.title),body:localized(v.body),payload:v.payload||{},read_at:v.read_at,created_at:v.created_at})),
 unread_notifications:Number(unreadCount.count||0),
 trust:{completed_exchanges:(bookings.data||[]).filter((b:any)=>b.status==="completed").length,approved_reviews:(reviews.data||[]).length,average_rating:(reviews.data||[]).length?Number(((reviews.data||[]).reduce((sum:number,v:any)=>sum+Number(v.rating||0),0)/(reviews.data||[]).length).toFixed(2)):null,verified_skills:(skills.data||[]).filter((v:any)=>v.verification_status==="verified").length},
 disputes:(disputes.data||[]).map((d:any)=>({id:d.id,booking_id:d.booking_id,reason:d.description||d.reason_code,status:d.status,created_at:d.created_at}))};
}
async function roomContext(userId:string,bookingId:string){
 const s=db();
 const {data:b,error:be}=await s.from("bookings").select("id,requester_user_id,provider_user_id,status,scheduled_start_at,agreed_minutes").eq("id",bookingId).single();
 if(be)throw be;
 if(userId!==b.requester_user_id&&userId!==b.provider_user_id)throw new Error("هذه الغرفة متاحة لطرفي الحجز فقط.");
 const otherUserId=userId===b.requester_user_id?b.provider_user_id:b.requester_user_id;
 let {data:c,error:ce}=await s.from("conversations").select("id").eq("booking_id",bookingId).maybeSingle();
 if(ce)throw ce;
 if(!c){
  const {data:created,error}=await s.from("conversations").insert({booking_id:bookingId}).select("id").single();
  if(error&&error.code!=="23505")throw error;
  if(created)c=created;
  else {const retry=await s.from("conversations").select("id").eq("booking_id",bookingId).single();if(retry.error)throw retry.error;c=retry.data;}
 }
 const {error:me}=await s.from("conversation_members").upsert([{conversation_id:c.id,user_id:b.requester_user_id},{conversation_id:c.id,user_id:b.provider_user_id}],{onConflict:"conversation_id,user_id",ignoreDuplicates:true});
 if(me)throw me;
 const [mine,theirs]=await Promise.all([
  s.from("member_blocks").select("blocker_user_id").eq("blocker_user_id",userId).eq("blocked_user_id",otherUserId).maybeSingle(),
  s.from("member_blocks").select("blocker_user_id").eq("blocker_user_id",otherUserId).eq("blocked_user_id",userId).maybeSingle()
 ]);
 if(mine.error)throw mine.error;if(theirs.error)throw theirs.error;
 return {s,b,conversationId:c.id,otherUserId,blocked:!!mine.data,blockedByOther:!!theirs.data};
}
async function dispatch(userId:string,action:string,payload:any){
 const s=db();
 if(action==="bootstrap")return await bootstrap(userId);
 if(action==="request_booking"){
  const offerId=String(payload.offer_id||""),timezone=String(payload.timezone||"UTC");
  const {data,error}=await s.rpc("request_booking",{p_offer_id:offerId,p_requester_user_id:userId,p_scheduled_start_at:null,p_timezone:timezone,p_note:String(payload.notes||"").slice(0,4000),p_idempotency_key:key()});if(error)throw error;return {success:true,...(data||{})};
 }
 if(action==="update_profile"){
  const displayName=String(payload.display_name||"").trim(),bio=String(payload.bio||"").trim(),country=String(payload.country_code||"").trim().toUpperCase(),region=String(payload.region||"").trim(),city=String(payload.city||"").trim(),timezone=String(payload.timezone||"UTC").trim(),locale=String(payload.locale||"ar").trim(),avatar=String(payload.avatar_url||"").trim();
  if(displayName.length<2||displayName.length>70)throw new Error("اكتب اسم عرض من حرفين إلى 70 حرفًا.");
  if(bio.length>500||region.length>80||city.length>80)throw new Error("تجاوز أحد الحقول الحد المسموح.");
  if(country&&!/^[A-Z]{2}$/.test(country))throw new Error("اكتب رمز الدولة بحرفين مثل EG.");
  if(!["ar","en"].includes(locale))throw new Error("لغة الملف غير مدعومة.");
  try{new Intl.DateTimeFormat("en",{timeZone:timezone});}catch{throw new Error("اكتب منطقة زمنية صحيحة مثل Africa/Cairo.");}
  let avatarUrl=null;if(avatar){try{const u=new URL(avatar);if(u.protocol!=="https:")throw new Error();avatarUrl=u.toString();}catch{throw new Error("رابط الصورة يجب أن يبدأ بـ https://");}}
  const {data,error}=await s.from("member_profiles").update({display_name:displayName,bio:bio||null,country_code:country||null,region:region||null,city:city||null,timezone,locale,avatar_url:avatarUrl,updated_at:new Date().toISOString()}).eq("user_id",userId).select("user_id,display_name,avatar_url,bio,country_code,region,city,timezone,locale").single();
  if(error)throw error;return {success:true,profile:data};
 }
 if(action==="create_member_skill"){
  const skillName=String(payload.skill_name||"").trim(),evidence=String(payload.evidence_url||"").trim();
  if(skillName.length<2||skillName.length>60)throw new Error("اسم المهارة يجب أن يكون بين حرفين و60 حرفًا.");
  let evidenceUrl=null;if(evidence){try{const u=new URL(evidence);if(u.protocol!=="https:")throw new Error();evidenceUrl=u.toString();}catch{throw new Error("رابط الإثبات يجب أن يبدأ بـ https://");}}
  const {data,error}=await s.from("member_skills").insert({user_id:userId,skill_name:skillName,evidence_url:evidenceUrl,verification_status:evidenceUrl?"evidence_submitted":"self_declared"}).select("id,skill_name,evidence_url,verification_status,created_at").single();
  if(error){if(error.code==="23505")throw new Error("هذه المهارة موجودة بالفعل في جوازك.");throw error;}return {success:true,skill:data};
 }
 if(action==="delete_member_skill"){
  const id=String(payload.skill_id||"");if(!id)throw new Error("المهارة غير محددة.");
  const {data,error}=await s.from("member_skills").delete().eq("id",id).eq("user_id",userId).select("id").maybeSingle();
  if(error)throw error;if(!data)throw new Error("المهارة غير موجودة أو لا تملك صلاحية حذفها.");return {success:true};
 }
 if(action==="mark_notification_read"){
  const id=Number(payload.notification_id);if(!Number.isSafeInteger(id)||id<1)throw new Error("رقم الإشعار غير صالح.");
  const {data,error}=await s.from("notifications").update({read_at:new Date().toISOString()}).eq("id",id).eq("user_id",userId).is("read_at",null).select("id").maybeSingle();
  if(error)throw error;
  if(data)return {success:true,notification_id:id};
  const {data:existing,error:checkError}=await s.from("notifications").select("id").eq("id",id).eq("user_id",userId).maybeSingle();
  if(checkError)throw checkError;if(!existing)throw new Error("الإشعار غير موجود.");
  return {success:true,notification_id:id,replayed:true};
 }
 if(action==="mark_all_notifications_read"){
  const {data,error}=await s.from("notifications").update({read_at:new Date().toISOString()}).eq("user_id",userId).is("read_at",null).select("id");
  if(error)throw error;return {success:true,updated_count:(data||[]).length};
 }
 if(action==="create_offer"){
  const title=String(payload.title||"").trim(),description=String(payload.description||"").trim(),categoryId=String(payload.category_id||""),duration=Math.max(5,Math.min(10080,Number(payload.duration_minutes)||60));
  const deliveryMode=["remote","in_person","hybrid"].includes(payload.delivery_mode)?payload.delivery_mode:"remote";
  const country=String(payload.country_code||"").trim().toUpperCase(),city=String(payload.city||"").trim(),timezone=String(payload.timezone||"UTC").trim();
  if(!title||!description||!categoryId)throw new Error("أكمل عنوان الخدمة ووصفها وتصنيفها.");
  if(country&&!/^[A-Z]{2}$/.test(country))throw new Error("رمز الدولة يجب أن يتكون من حرفين مثل EG.");
  if(city.length>80)throw new Error("اسم المدينة أطول من الحد المسموح.");
  if(deliveryMode==="in_person"&&(!country||!city))throw new Error("الخدمة الحضورية تتطلب تحديد الدولة والمدينة.");
  try{new Intl.DateTimeFormat("en",{timeZone:timezone});}catch{throw new Error("المنطقة الزمنية غير صحيحة. استخدم اسمًا مثل Africa/Cairo.");}
  const {data:o,error}=await s.from("service_offers").insert({provider_user_id:userId,category_id:categoryId,title:title.slice(0,180),description:description.slice(0,10000),duration_minutes:duration,delivery_mode:deliveryMode,timezone,country_code:country||null,city:city||null,status:"draft"}).select("id").single();if(error)throw error;
  const {data:published,error:pe}=await s.rpc("publish_offer",{p_offer_id:o.id,p_actor_user_id:userId});if(pe)throw pe;return {success:true,offer_id:o.id,result:published};
 }
 if(action==="update_offer"){
  const id=String(payload.id||"");const {data:o,error}=await s.from("service_offers").select("id,provider_user_id,status").eq("id",id).single();if(error)throw error;if(o.provider_user_id!==userId)throw new Error("لا تملك صلاحية تعديل هذه الخدمة.");
  const status=payload.status==="paused"?"paused":"published";const update={status,updated_at:new Date().toISOString(),...(status==="published"?{published_at:new Date().toISOString()}:{})};
  const {error:ue}=await s.from("service_offers").update(update).eq("id",id).eq("provider_user_id",userId);if(ue)throw ue;return {success:true};
 }
 if(action==="update_booking"){
  const id=String(payload.booking_id||"");const {data:b,error}=await s.from("bookings").select("*").eq("id",id).single();if(error)throw error;if(userId!==b.requester_user_id&&userId!==b.provider_user_id)throw new Error("لا تملك صلاحية هذا الحجز.");
  const act=String(payload.booking_action||"");
  if(act==="accept"){const {data,error}=await s.rpc("accept_booking",{p_booking_id:id,p_actor_user_id:userId,p_idempotency_key:key()});if(error)throw error;return {success:true,...(data||{})};}
  if(act==="decline"){if(userId!==b.provider_user_id||b.status!=="requested")throw new Error("لا يمكن رفض هذا الطلب.");const {error:ue}=await s.from("bookings").update({status:"declined",updated_at:new Date().toISOString()}).eq("id",id).eq("provider_user_id",userId).eq("status","requested");if(ue)throw ue;await s.from("booking_status_events").insert({booking_id:id,actor_user_id:userId,old_status:"requested",new_status:"declined",note:"Provider declined booking"});return {success:true};}
  if(act==="start"){const {data,error}=await s.rpc("start_booking",{p_booking_id:id,p_actor_user_id:userId});if(error)throw error;return {success:true,...(data||{})};}
  if(act==="confirm"){const {data,error}=await s.rpc("settle_booking",{p_booking_id:id,p_actor_user_id:userId,p_idempotency_key:key()});if(error)throw error;return {success:true,...(data||{})};}
  if(act==="cancel"){const {data,error}=await s.rpc("cancel_booking",{p_booking_id:id,p_actor_user_id:userId,p_reason:"Cancelled by member",p_idempotency_key:key()});if(error)throw error;return {success:true,...(data||{})};}
  throw new Error("إجراء الحجز غير معروف.");
 }
 if(action==="schedule_booking"){
  const id=String(payload.booking_id||""),start=new Date(payload.scheduled_start),timezone=String(payload.timezone||"UTC");
  if(!Number.isFinite(start.getTime())||start.getTime()<=Date.now())throw new Error("اختر موعدًا مستقبليًا.");
  const {data,error}=await s.rpc("propose_booking_schedule",{p_booking_id:id,p_actor_user_id:userId,p_scheduled_start_at:start.toISOString(),p_timezone:timezone});
  if(error)throw error;return {success:true,...(data||{})};
 }
 if(action==="confirm_schedule"){
  const id=String(payload.booking_id||"");
  const {data,error}=await s.rpc("confirm_booking_schedule",{p_booking_id:id,p_actor_user_id:userId});
  if(error)throw error;return {success:true,...(data||{})};
 }
 if(action==="open_dispute"){const {data,error}=await s.rpc("open_dispute",{p_booking_id:String(payload.booking_id||""),p_actor_user_id:userId,p_reason_code:"member_report",p_description:String(payload.reason||"").slice(0,5000)});if(error)throw error;return {success:true,...(data||{})};}
 if(action==="create_review"){const {data,error}=await s.rpc("submit_booking_review",{p_booking_id:String(payload.booking_id||""),p_actor_user_id:userId,p_rating:Number(payload.rating),p_review_text:String(payload.comment||"").slice(0,5000)});if(error)throw error;return {success:true,...(data||{})};}


 if(action==="save_availability"){
  const weekday=Number(payload.weekday),start=String(payload.start_time||""),end=String(payload.end_time||""),timezone=String(payload.timezone||"");
  if(!Number.isInteger(weekday)||weekday<0||weekday>6)throw new Error("اختر يومًا صحيحًا.");
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)||start>=end)throw new Error("حدد وقت بداية ونهاية صحيحين، على أن تكون النهاية بعد البداية.");
  if(timezone.length>80)throw new Error("المنطقة الزمنية غير صحيحة.");
  try{new Intl.DateTimeFormat("en",{timeZone:timezone});}catch{throw new Error("اكتب منطقة زمنية صحيحة مثل Africa/Cairo.");}
  const {data,error}=await s.rpc("save_member_availability",{p_actor_user_id:userId,p_weekday:weekday,p_start_time:start,p_end_time:end,p_timezone:timezone});
  if(error){if(error.code==="23P01")throw new Error("الفترة تتداخل مع فترة أخرى في اليوم نفسه.");if(error.code==="22023"&&String(error.message||"").includes("Maximum"))throw new Error("يمكنك إضافة 14 فترة أسبوعية كحد أقصى.");throw error;}
  return {success:true,window:data};
 }
 if(action==="delete_availability"){
  const id=String(payload.window_id||"");if(!/^[0-9a-f-]{36}$/i.test(id))throw new Error("الفترة غير محددة.");
  const {data,error}=await s.from("member_availability_windows").delete().eq("id",id).eq("user_id",userId).select("id").maybeSingle();
  if(error)throw error;if(!data)throw new Error("الفترة غير موجودة.");return {success:true};
 }
 if(action==="booking_time_suggestions"){
  const id=String(payload.booking_id||"");if(!/^[0-9a-f-]{36}$/i.test(id))throw new Error("الحجز غير محدد.");
  const {data,error}=await s.rpc("get_booking_time_suggestions",{p_booking_id:id,p_actor_user_id:userId,p_days:14});
  if(error)throw error;return {success:true,...(data||{})};
 }
 if(action==="save_match_interest"){
  const skillName=String(payload.skill_name||"").trim().replace(/\s+/g," ");
  if(skillName.length<2||skillName.length>80)throw new Error("اكتب مهارة من حرفين إلى 80 حرفًا.");
  const {count,error:countError}=await s.from("member_skill_interests").select("id",{count:"exact",head:true}).eq("user_id",userId);
  if(countError)throw countError;
  if((count||0)>=12)throw new Error("يمكنك حفظ 12 مهارة تبحث عنها كحد أقصى.");
  const {data,error}=await s.from("member_skill_interests").insert({user_id:userId,skill_name:skillName}).select("id,skill_name,created_at").single();
  if(error){if(error.code==="23505")throw new Error("هذه المهارة محفوظة بالفعل.");throw error;}
  return {success:true,interest:data};
 }
 if(action==="delete_match_interest"){
  const id=String(payload.interest_id||"");
  if(!/^[0-9a-f-]{36}$/i.test(id))throw new Error("المهارة غير محددة.");
  const {data,error}=await s.from("member_skill_interests").delete().eq("id",id).eq("user_id",userId).select("id").maybeSingle();
  if(error)throw error;if(!data)throw new Error("المهارة غير موجودة.");
  return {success:true};
 }
 if(action==="smart_matches"){
  const {data:profile,error:profileError}=await s.from("member_profiles").select("locale,country_code,city,timezone,account_status").eq("user_id",userId).single();
  if(profileError)throw profileError;
  if(profile.account_status!=="active")throw new Error("حالة الحساب الحالية لا تسمح بعرض المطابقات.");
  const {data:interests,error:interestError}=await s.from("member_skill_interests").select("id,skill_name,created_at").eq("user_id",userId).order("created_at",{ascending:false}).limit(12);
  if(interestError)throw interestError;
  if(!interests?.length)return {success:true,interests:[],matches:[],message:"أضف المهارات التي تبحث عنها لبدء المطابقة."};
  const searches=await Promise.all(interests.map(async(i:any)=>{
   const {data,error}=await s.rpc("search_service_offers_global",{p_query:i.skill_name,p_locale:profile.locale||"ar",p_country_code:null,p_city:null,p_delivery_mode:null,p_limit:20,p_offset:0});
   if(error)throw error;
   return (data||[]).map((o:any)=>({...o,matched_skill:i.skill_name}));
  }));
  const unique=new Map<string,any>();
  for(const rows of searches)for(const o of rows)if(o.offer_id&&o.provider_user_id!==userId){
   const old=unique.get(o.offer_id);
   if(!old||Number(o.relevance||0)>Number(old.relevance||0))unique.set(o.offer_id,o);
  }
  const candidateRows=[...unique.values()].slice(0,100);
  if(!candidateRows.length)return {success:true,interests,matches:[],message:"لا توجد عروض منشورة تطابق اهتماماتك حاليًا."};
  const candidateIds=[...new Set(candidateRows.map((o:any)=>o.offer_id))];
  const {data:serviceRows,error:serviceError}=await s.from("service_offers").select("id").in("id",candidateIds).eq("offer_type","service").eq("status","published");
  if(serviceError)throw serviceError;
  const serviceIds=new Set((serviceRows||[]).map((o:any)=>o.id));
  const candidates=candidateRows.filter((o:any)=>serviceIds.has(o.offer_id));
  const providerIds=[...new Set(candidates.map((o:any)=>o.provider_user_id))];
  if(!providerIds.length)return {success:true,interests,matches:[],message:"لا توجد عروض منشورة تطابق اهتماماتك حاليًا."};
  const [profiles,reviews,blockedByMe,blockedMe,requesterAvailability,providerAvailability,providerSkills]=await Promise.all([
   s.from("member_profiles").select("user_id,display_name,avatar_url,country_code,city,timezone,account_status,completed_exchanges,trust_score").in("user_id",providerIds),
   s.from("reviews").select("reviewee_user_id,rating").in("reviewee_user_id",providerIds).eq("moderation_status","approved"),
   s.from("member_blocks").select("blocked_user_id").eq("blocker_user_id",userId).in("blocked_user_id",providerIds),
   s.from("member_blocks").select("blocker_user_id").eq("blocked_user_id",userId).in("blocker_user_id",providerIds),
   s.from("member_availability_windows").select("id",{count:"exact",head:true}).eq("user_id",userId).eq("is_active",true),
   s.from("member_availability_windows").select("user_id").in("user_id",providerIds).eq("is_active",true),
   s.from("member_skills").select("user_id,skill_name,verification_status").in("user_id",providerIds)
  ]);
  if(profiles.error)throw profiles.error;if(reviews.error)throw reviews.error;
  if(blockedByMe.error)throw blockedByMe.error;if(blockedMe.error)throw blockedMe.error;
  if(requesterAvailability.error)throw requesterAvailability.error;if(providerAvailability.error)throw providerAvailability.error;if(providerSkills.error)throw providerSkills.error;
  const blockedIds=new Set<string>([...(blockedByMe.data||[]).map((x:any)=>x.blocked_user_id),...(blockedMe.data||[]).map((x:any)=>x.blocker_user_id)]);
  const providerAvailabilityIds=new Set<string>((providerAvailability.data||[]).map((x:any)=>x.user_id));
  const requesterHasAvailability=(requesterAvailability.count||0)>0;
  const profileMap=new Map((profiles.data||[]).filter((p:any)=>p.account_status==="active"&&!blockedIds.has(p.user_id)).map((p:any)=>[p.user_id,p]));
  const ratingMap=new Map<string,{sum:number,count:number}>();
  for(const r of reviews.data||[]){const v=ratingMap.get(r.reviewee_user_id)||{sum:0,count:0};v.sum+=Number(r.rating||0);v.count++;ratingMap.set(r.reviewee_user_id,v);}
  const normalizeSkill=(v:string)=>String(v||"").normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase();
  const skillsByProvider=new Map<string,any[]>();
  for(const skill of providerSkills.data||[]){const rows=skillsByProvider.get(skill.user_id)||[];rows.push(skill);skillsByProvider.set(skill.user_id,rows);}
  const matches=candidates.filter((o:any)=>profileMap.has(o.provider_user_id)).map((o:any)=>{
   const p:any=profileMap.get(o.provider_user_id),rv=ratingMap.get(o.provider_user_id)||{sum:0,count:0};
   const sameCity=!!profile.city&&!!p.city&&profile.city.trim().toLowerCase()===p.city.trim().toLowerCase();
   const sameCountry=!!profile.country_code&&!!p.country_code&&profile.country_code===p.country_code;
   const sameTimezone=!!profile.timezone&&!!p.timezone&&profile.timezone===p.timezone;
   const rating=rv.count?Number((rv.sum/rv.count).toFixed(2)):null;
   const providerHasAvailability=providerAvailabilityIds.has(o.provider_user_id);
   const availabilityReady=requesterHasAvailability&&providerHasAvailability;
   const requestedSkill=normalizeSkill(o.matched_skill);
   const matchingSkills=(skillsByProvider.get(o.provider_user_id)||[]).filter((v:any)=>{const declared=normalizeSkill(v.skill_name);return declared===requestedSkill||(declared.length>=4&&requestedSkill.length>=4&&(declared.includes(requestedSkill)||requestedSkill.includes(declared)));});
   const skillBonus=matchingSkills.some((v:any)=>v.verification_status==="verified")?10:matchingSkills.some((v:any)=>v.verification_status==="evidence_submitted")?5:matchingSkills.length?2:0;
   const trustScore=Math.min(100,Math.max(0,Number(p.trust_score||0)));
   const reasons=[ "تطابق مع: "+o.matched_skill ];
   if(sameCity)reasons.push("في مدينتك");else if(sameCountry)reasons.push("في دولتك");
   if(o.delivery_mode==="remote")reasons.push("متاحة عن بُعد");
   if(sameTimezone)reasons.push("منطقتك الزمنية نفسها");
   if(availabilityReady)reasons.push("أوقات التواجد مسجلة لدى الطرفين");
   if(skillBonus>=10)reasons.push("مهارة موثقة في جواز مقدم الخدمة");else if(skillBonus>0)reasons.push("المهارة مسجلة في جواز مقدم الخدمة");
   if(trustScore>=80)reasons.push("مؤشر موثوقية مرتفع");
   if(rating!==null)reasons.push("تقييمات معتمدة");
   const score=Math.min(99,Math.round(Math.min(1,Math.max(0,Number(o.relevance||0)))*30+(sameCity?15:sameCountry?8:0)+(o.delivery_mode==="remote"?12:0)+(sameTimezone?5:0)+(rating===null?0:(rating/5)*12)+(trustScore/100)*8+Math.min(5,Number(p.completed_exchanges||0))+skillBonus+(availabilityReady?3:0)));
   return {offer_id:o.offer_id,title:o.title,description:o.description,category_id:o.category_id,duration_minutes:o.duration_minutes,delivery_mode:o.delivery_mode,country_code:o.country_code,city:o.city,provider_name:p.display_name||"عضو AQX",provider_avatar_url:p.avatar_url||null,provider_city:p.city||o.city||null,provider_country_code:p.country_code||o.country_code||null,average_rating:rating,approved_review_count:rv.count,completed_exchanges:Number(p.completed_exchanges||0),match_score:score,matched_skill:o.matched_skill,availability_ready:availabilityReady,match_reasons:reasons};
  }).sort((a:any,b:any)=>b.match_score-a.match_score||a.title.localeCompare(b.title)).slice(0,20);
  return {success:true,interests,matches,message:matches.length?"تم العثور على فرص حقيقية تناسب اهتماماتك.":"لا توجد عروض منشورة تطابق اهتماماتك حاليًا."};
 }
 if(action==="search_offers"){
  const query=String(payload.query||"").trim().slice(0,160),locale=String(payload.locale||"ar");
  const country=String(payload.country_code||"").trim().toUpperCase(),city=String(payload.city||"").trim();
  const delivery=String(payload.delivery_mode||"");
  if(!["ar","en"].includes(locale))throw new Error("لغة البحث غير مدعومة.");
  if(country&&!/^[A-Z]{2}$/.test(country))throw new Error("رمز الدولة يجب أن يتكون من حرفين مثل EG.");
  if(city.length>80)throw new Error("اسم المدينة أطول من الحد المسموح.");
  if(delivery&&!["remote","in_person","hybrid"].includes(delivery))throw new Error("طريقة تقديم الخدمة غير صالحة.");
  const {data,error}=await s.rpc("search_service_offers_global",{p_query:query,p_locale:locale,p_country_code:country||null,p_city:city||null,p_delivery_mode:delivery||null,p_limit:Math.min(100,Number(payload.limit)||50),p_offset:Math.max(0,Number(payload.offset)||0)});
  if(error)throw error;
  const ids=[...new Set((data||[]).map((x:any)=>x.provider_user_id).filter(Boolean))];
  const profilesById=new Map();
  if(ids.length){
   const {data:profiles,error:profileError}=await s.from("member_profiles").select("user_id,display_name,avatar_url,country_code,city").in("user_id",ids);
   if(profileError)throw profileError;
   for(const p of profiles||[])profilesById.set(p.user_id,p);
  }
  return {success:true,offers:(data||[]).map((o:any)=>{const p=profilesById.get(o.provider_user_id)||{};return {...o,provider_name:p.display_name||"عضو AQX",provider_avatar_url:p.avatar_url||null,provider_city:p.city||o.city||null,provider_country_code:p.country_code||o.country_code||null};})};
 }
 if(action==="room_get"){
  const bookingId=String(payload.booking_id||"");
  if(!/^[0-9a-f-]{36}$/i.test(bookingId))throw new Error("رقم الحجز غير صالح.");
  const ctx=await roomContext(userId,bookingId);
  const {data:rows,error}=await ctx.s.from("messages").select("id,sender_user_id,body,created_at").eq("conversation_id",ctx.conversationId).is("deleted_at",null).order("created_at",{ascending:false}).limit(100);
  if(error)throw error;
  await ctx.s.from("conversation_members").update({last_read_at:new Date().toISOString()}).eq("conversation_id",ctx.conversationId).eq("user_id",userId);
  return {success:true,booking:{id:ctx.b.id,status:ctx.b.status,duration_minutes:ctx.b.agreed_minutes,scheduled_start:ctx.b.scheduled_start_at,other_user_id:ctx.otherUserId},messages:(rows||[]).reverse().map((m:any)=>({id:m.id,sender_id:m.sender_user_id,body:m.body,created_at:m.created_at})),blocked:ctx.blocked,blocked_by_other:ctx.blockedByOther};
 }
 if(action==="room_send"){
  const bookingId=String(payload.booking_id||""),message=String(payload.message||"").trim();
  if(!message||message.length>2000)throw new Error("اكتب رسالة من 1 إلى 2000 حرف.");
  const ctx=await roomContext(userId,bookingId);
  if(ctx.blocked||ctx.blockedByOther)throw new Error("لا يمكن إرسال الرسائل بعد تفعيل الحظر بين الطرفين.");
  if(!["requested","accepted","in_progress","disputed"].includes(ctx.b.status))throw new Error("انتهت دورة هذا الحجز؛ الغرفة متاحة للقراءة فقط.");
  const {count,error:rateError}=await ctx.s.from("messages").select("id",{count:"exact",head:true}).eq("conversation_id",ctx.conversationId).eq("sender_user_id",userId).gte("created_at",new Date(Date.now()-10000).toISOString());
  if(rateError)throw rateError;
  if((count||0)>=5)throw new Error("تم تجاوز حد الإرسال المؤقت. حاول بعد لحظات.");
  const {data:created,error}=await ctx.s.from("messages").insert({conversation_id:ctx.conversationId,sender_user_id:userId,body:message}).select("id,created_at").single();
  if(error)throw error;
  await ctx.s.from("notifications").insert({user_id:ctx.otherUserId,notification_type:"message_received",title:{ar:"رسالة جديدة",en:"New message"},body:{ar:"لديك رسالة جديدة بخصوص حجز في بورصة الوقت.",en:"You have a new message about a Time Exchange booking."},payload:{booking_id:bookingId,conversation_id:ctx.conversationId,message_id:created.id}});
  return {success:true,message:{id:created.id,created_at:created.created_at}};
 }
 if(action==="room_report"){
  const bookingId=String(payload.booking_id||""),reason=String(payload.reason||"").trim(),details=String(payload.details||"").trim();
  if(!reason||reason.length>80||details.length>4000)throw new Error("تحقق من سبب البلاغ والتفاصيل.");
  const ctx=await roomContext(userId,bookingId);
  const {data:report,error}=await ctx.s.from("user_reports").insert({reporter_user_id:userId,reported_user_id:ctx.otherUserId,booking_id:bookingId,reason_code:"execution_room",details:[reason,details].filter(Boolean).join("\n\n").slice(0,5000)}).select("id,status,created_at").single();
  if(error)throw error;
  return {success:true,report};
 }
 if(action==="room_block"){
  const bookingId=String(payload.booking_id||""),enabled=payload.enabled===true;
  const ctx=await roomContext(userId,bookingId);
  if(enabled){
   const {error}=await ctx.s.from("member_blocks").upsert({blocker_user_id:userId,blocked_user_id:ctx.otherUserId},{onConflict:"blocker_user_id,blocked_user_id",ignoreDuplicates:true});
   if(error)throw error;
  }else{
   const {error}=await ctx.s.from("member_blocks").delete().eq("blocker_user_id",userId).eq("blocked_user_id",ctx.otherUserId);
   if(error)throw error;
  }
  return {success:true,blocked:enabled};
 }
 throw new Error("إجراء غير مدعوم.");
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({success:false,error:"METHOD_NOT_ALLOWED"},405);
 if(req.headers.get("origin")!==ORIGIN)return reply({success:false,error:"ORIGIN_NOT_ALLOWED"},403);
 if(!DB_URL||!SERVICE_KEY)return reply({success:false,error:"BACKEND_NOT_CONFIGURED"},503);
 const token=req.headers.get("x-aqx-service-session")||"";if(token.length<40||token.length>200)return reply({success:false,error:"SESSION_REQUIRED"},401);
 try{const userId=await identity(token);const body=await req.json().catch(()=>({}));const action=String(body.action||"");const payload=body.payload&&typeof body.payload==="object"?body.payload:{};return reply(await dispatch(userId,action,payload));}
 catch(error){const message=error instanceof Error?error.message:"تعذر تنفيذ الطلب";const status=/جلسة AQX/.test(message)?401:400;return reply({success:false,error:message},status);}
});