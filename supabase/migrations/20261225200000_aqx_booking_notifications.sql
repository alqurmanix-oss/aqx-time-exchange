-- AQX notification center: notify the non-acting booking participant for every lifecycle event.
create or replace function app_private.notify_booking_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_requester uuid;
  v_provider uuid;
  v_recipient uuid;
  v_type text;
  v_title_ar text;
  v_title_en text;
  v_body_ar text;
  v_body_en text;
begin
  select b.requester_user_id,b.provider_user_id
    into v_requester,v_provider
  from app_private.bookings b
  where b.id=NEW.booking_id;

  if v_requester is null or v_provider is null then
    return NEW;
  end if;

  if NEW.new_status='requested' then
    v_type:='booking_request_received';
    v_title_ar:='طلب خدمة جديد';
    v_title_en:='New service request';
    v_body_ar:='وصلك طلب جديد على إحدى خدماتك.';
    v_body_en:='You received a new request for one of your services.';
  elsif NEW.new_status='accepted' and coalesce(NEW.note,'') like 'Provider proposed an appointment%' then
    v_type:='appointment_proposed';
    v_title_ar:='موعد مقترح';
    v_title_en:='Appointment proposed';
    v_body_ar:='مقدم الخدمة اقترح موعدًا جديدًا. راجع التفاصيل وأكد الموعد.';
    v_body_en:='The provider proposed an appointment. Review and confirm the time.';
  elsif NEW.new_status='accepted' and coalesce(NEW.note,'') like 'Requester confirmed the proposed appointment%' then
    v_type:='appointment_confirmed';
    v_title_ar:='تم تأكيد الموعد';
    v_title_en:='Appointment confirmed';
    v_body_ar:='تم تأكيد موعد الخدمة من الطرفين.';
    v_body_en:='The service appointment has been confirmed by both parties.';
  elsif NEW.new_status='accepted' then
    v_type:='booking_accepted';
    v_title_ar:='تم قبول طلب الخدمة';
    v_title_en:='Service request accepted';
    v_body_ar:='تم قبول طلب الخدمة وحجز رصيد الوقت المطلوب.';
    v_body_en:='Your service request was accepted and the required time was held.';
  elsif NEW.new_status='declined' then
    v_type:='booking_declined';
    v_title_ar:='لم يتم قبول الطلب';
    v_title_en:='Request declined';
    v_body_ar:='تم رفض طلب الخدمة. يمكنك استكشاف خدمات أخرى.';
    v_body_en:='The service request was declined. You can explore other services.';
  elsif NEW.new_status='in_progress' then
    v_type:='booking_started';
    v_title_ar:='بدأ تنفيذ الخدمة';
    v_title_en:='Service started';
    v_body_ar:='بدأ تنفيذ الخدمة المرتبطة بحجزك.';
    v_body_en:='The service linked to your booking has started.';
  elsif NEW.new_status='completed' then
    v_type:='booking_completed';
    v_title_ar:='اكتملت الخدمة';
    v_title_en:='Service completed';
    v_body_ar:='اكتملت الخدمة وتمت تسوية رصيد الوقت.';
    v_body_en:='The service is complete and the time balance has been settled.';
  elsif NEW.new_status='cancelled' then
    v_type:='booking_cancelled';
    v_title_ar:='تم إلغاء الحجز';
    v_title_en:='Booking cancelled';
    v_body_ar:='تم إلغاء الحجز وتحديث حالة رصيد الوقت حسب مسار الحجز.';
    v_body_en:='The booking was cancelled and its time balance was updated.';
  elsif NEW.new_status='disputed' then
    v_type:='booking_disputed';
    v_title_ar:='تم فتح نزاع';
    v_title_en:='A dispute was opened';
    v_body_ar:='تم فتح نزاع على الحجز. راجع مركز الثقة لمتابعة التفاصيل.';
    v_body_en:='A dispute was opened for this booking. Review the Trust Center for details.';
  else
    v_type:='booking_updated';
    v_title_ar:='تحديث على الحجز';
    v_title_en:='Booking update';
    v_body_ar:='حدث تغيير في حالة أحد حجوزاتك.';
    v_body_en:='One of your bookings has a status update.';
  end if;

  for v_recipient in
    select recipients.user_id
    from (values (v_requester),(v_provider)) as recipients(user_id)
    where recipients.user_id is not null
      and (NEW.actor_user_id is null or recipients.user_id<>NEW.actor_user_id)
  loop
    insert into app_private.notifications(user_id,notification_type,title,body,payload)
    values(
      v_recipient,
      v_type,
      pg_catalog.jsonb_build_object('ar',v_title_ar,'en',v_title_en),
      pg_catalog.jsonb_build_object('ar',v_body_ar,'en',v_body_en),
      pg_catalog.jsonb_build_object('booking_id',NEW.booking_id,'status',NEW.new_status,'event_id',NEW.id)
    );
  end loop;

  return NEW;
end;
$function$;

revoke all on function app_private.notify_booking_status_change() from public,anon,authenticated;
grant execute on function app_private.notify_booking_status_change() to service_role;

drop trigger if exists booking_status_notification_trigger on app_private.booking_status_events;
create trigger booking_status_notification_trigger
after insert on app_private.booking_status_events
for each row execute function app_private.notify_booking_status_change();
