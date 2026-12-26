create or replace function app_private.search_service_offers_global(
  p_query text,
  p_locale text default null,
  p_country_code text default null,
  p_city text default null,
  p_delivery_mode text default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table(
  offer_id uuid,
  provider_user_id uuid,
  locale text,
  title text,
  description text,
  category_id uuid,
  delivery_mode text,
  country_code character,
  city text,
  duration_minutes integer,
  relevance real,
  published_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, app_private, extensions
as $function$
  with q as (
    select trim(coalesce(p_query, '')) as term,
           websearch_to_tsquery('simple', trim(coalesce(p_query, ''))) as tsq
  ),
  candidates as (
    select
      o.id as offer_id,
      o.provider_user_id,
      coalesce(t.locale, 'en') as locale,
      coalesce(t.title, o.title) as title,
      coalesce(t.description, o.description) as description,
      o.category_id,
      o.delivery_mode,
      o.country_code,
      o.city,
      o.duration_minutes,
      greatest(
        case
          when t.offer_id is not null then ts_rank_cd(t.search_vector, q.tsq)
          else ts_rank_cd(o.search_vector, q.tsq)
        end,
        similarity(coalesce(t.title, o.title), q.term),
        coalesce((
          select max(similarity(os.skill_name, q.term))
          from app_private.offer_skills os
          where os.offer_id = o.id
        ), 0)
      )::real as relevance,
      o.published_at
    from app_private.service_offers o
    cross join q
    left join app_private.service_offer_translations t
      on t.offer_id = o.id
     and t.locale = coalesce(p_locale, 'en')
    where o.status = 'published'
      and (p_country_code is null or o.country_code = upper(p_country_code))
      and (p_city is null or lower(o.city) = lower(p_city))
      and (p_delivery_mode is null or o.delivery_mode = p_delivery_mode)
      and (
        q.term = ''
        or (
          t.offer_id is not null
          and (
            t.search_vector @@ q.tsq
            or t.title % q.term
            or t.description ilike '%' || q.term || '%'
          )
        )
        or (
          t.offer_id is null
          and (
            o.search_vector @@ q.tsq
            or o.title % q.term
            or o.description ilike '%' || q.term || '%'
          )
        )
        or exists (
          select 1
          from app_private.offer_skills os
          where os.offer_id = o.id
            and (
              lower(os.skill_name) = lower(q.term)
              or os.skill_name % q.term
              or os.skill_name ilike '%' || q.term || '%'
            )
        )
      )
  )
  select *
  from candidates
  order by relevance desc, published_at desc nulls last, offer_id
  limit greatest(1, least(coalesce(p_limit, 20), 100))
  offset greatest(0, least(coalesce(p_offset, 0), 10000));
$function$;