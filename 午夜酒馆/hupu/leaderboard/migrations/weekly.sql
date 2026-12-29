-- Apply as one transaction. The migration owner owns the tables and the RPC.
-- Only the trusted gateway supplies p_user. There are no client RLS policies.
begin;

create table if not exists public.queen_weekly_runs (
  run_id text primary key check (run_id ~ '^run_[0-9]{13}_[a-z0-9]{4}$'),
  puid text not null,
  chapters smallint not null default 0 check (chapters between 0 and 8),
  started_at timestamptz not null default clock_timestamp(),
  submitted_at timestamptz,
  peak smallint check (peak between 0 and 9999),
  check ((submitted_at is null and peak is null) or
         (submitted_at is not null and peak is not null and chapters > 0))
);

create table if not exists public.queen_weekly_bests (
  id bigint generated always as identity primary key,
  week_start date not null,
  puid text not null,
  score integer not null check (score between 10000 and 89999),
  achieved_at timestamptz not null,
  unique (week_start, puid)
);
create index if not exists queen_weekly_order_idx
  on public.queen_weekly_bests (week_start, score desc, achieved_at, id);

alter table public.queen_weekly_runs enable row level security;
alter table public.queen_weekly_bests enable row level security;

create or replace function public.queen_weekly(
  p_user text, p_action text, p_run text, p_chapters integer, p_peak integer
) returns table(payload jsonb)
language plpgsql security definer
set search_path = pg_catalog, pg_temp
as $fn$
declare
  game public.queen_weekly_runs%rowtype;
  settled timestamptz;
  monday date;
begin
  if p_user is null or octet_length(p_user) not between 1 and 512 or p_user !~ '[^[:space:]]' then
    payload := jsonb_build_object('error', '请先登录虎扑');
  elsif p_action = 'read' then
    monday := date_trunc('week', clock_timestamp() at time zone 'Asia/Shanghai')::date;
    -- Bound the window to 50 rows. Count higher scores only for an off-board player.
    with top_scores as (
      select b.* from public.queen_weekly_bests b
      where b.week_start = monday
      order by b.score desc, b.achieved_at, b.id limit 50
    ), ranked as (
      select t.*, row_number() over (order by t.score desc, t.achieved_at, t.id) as pos
      from top_scores t
      union all
      select me.*, (
        select count(*) + 1 from public.queen_weekly_bests other
        where other.week_start = monday and other.score >= me.score
          and (other.score > me.score or (other.achieved_at, other.id) < (me.achieved_at, me.id))
      ) as pos
      from public.queen_weekly_bests me
      where me.week_start = monday and me.puid = p_user
        and not exists (select from top_scores t where t.puid = p_user)
    ), formatted as (
      select pos, puid = p_user as mine, jsonb_build_object(
        'rank', pos, 'score', score, 'kills', score / 10000, 'peakHit', score % 10000,
        'displayName', '远征队 ' || lpad(id::text, greatest(6, length(id::text)), '0'),
        'isCurrent', puid = p_user
      ) as entry
      from ranked
    )
    select jsonb_build_object(
      'entries', coalesce(jsonb_agg(entry order by pos) filter (where pos <= 50), '[]'::jsonb),
      'me', (select entry from formatted where mine)
    ) into payload from formatted;
  elsif p_action is null or p_action not in ('start', 'chapter', 'submit') then
    payload := jsonb_build_object('error', '未知的周榜操作');
  elsif p_run is null or octet_length(p_run) <> 22 or p_run !~ '^run_[0-9]{13}_[a-z0-9]{4}$' then
    payload := jsonb_build_object('error', '对局编号无效');
  else
    payload := jsonb_build_object('ok', true);
    if p_action = 'start' then
      insert into public.queen_weekly_runs (run_id, puid) values (p_run, p_user)
      on conflict (run_id) do nothing;
    end if;
    -- Serialize duplicate callbacks. A repeated start never resets progress or ownership.
    select * into game from public.queen_weekly_runs
      where run_id = p_run and puid = p_user for update;
    if not found then
      payload := jsonb_build_object('error', '未找到本账号的对局');
    elsif p_action <> 'start' then
      if p_chapters is null or p_chapters not between 1 and 8 then
        payload := jsonb_build_object('error', '通关章数应为 1 至 8');
      elsif p_action = 'chapter' then
        if p_chapters = game.chapters then
          null; -- retry, even if the same chapter has already been settled
        elsif game.submitted_at is not null or p_chapters <> game.chapters + 1 then
          payload := jsonb_build_object('error', '对局已结束或通关次序有误');
        else
          update public.queen_weekly_runs set chapters = p_chapters where run_id = p_run;
        end if;
      elsif p_chapters <> game.chapters or p_peak is null or p_peak not between 0 and 9999 then
        payload := jsonb_build_object('error', '结算章数或最高直伤无效');
      elsif game.submitted_at is not null then
        if p_peak <> game.peak then
          payload := jsonb_build_object('error', '本局已经结算，成绩无法修改');
        end if;
      else
        settled := clock_timestamp();
        monday := date_trunc('week', settled at time zone 'Asia/Shanghai')::date;
        update public.queen_weekly_runs set submitted_at = settled, peak = p_peak
          where run_id = p_run;
        insert into public.queen_weekly_bests as best (week_start, puid, score, achieved_at)
          values (monday, p_user, p_chapters * 10000 + p_peak, settled)
          on conflict (week_start, puid) do update
          set score = excluded.score, achieved_at = excluded.achieved_at
          where best.score < excluded.score;
      end if;
    end if;
  end if;
  return next;
end;
$fn$;

revoke all on public.queen_weekly_runs, public.queen_weekly_bests from public;
revoke all on sequence public.queen_weekly_bests_id_seq from public;
revoke all on function public.queen_weekly(text,text,text,integer,integer) from public;
do $acl$
declare
  grantee_name name;
begin
  -- Hosted databases can grant privileges directly via ALTER DEFAULT PRIVILEGES.
  for grantee_name in
    select rolname from pg_catalog.pg_roles where oid in (
      select a.grantee from pg_catalog.pg_class c, lateral pg_catalog.aclexplode(c.relacl) a
      where c.oid in ('public.queen_weekly_runs'::regclass, 'public.queen_weekly_bests'::regclass,
                      'public.queen_weekly_bests_id_seq'::regclass) and a.grantee <> c.relowner
      union
      select a.grantee from pg_catalog.pg_proc p, lateral pg_catalog.aclexplode(p.proacl) a
      where p.oid = 'public.queen_weekly(text,text,text,integer,integer)'::regprocedure
        and a.grantee <> p.proowner
    )
  loop
    execute format('revoke all on public.queen_weekly_runs, public.queen_weekly_bests from %I', grantee_name);
    execute format('revoke all on sequence public.queen_weekly_bests_id_seq from %I', grantee_name);
    execute format('revoke all on function public.queen_weekly(text,text,text,integer,integer) from %I', grantee_name);
  end loop;
  if exists (select from pg_catalog.pg_roles where rolname = 'service_role') then
    grant usage on schema public to service_role;
    grant execute on function public.queen_weekly(text,text,text,integer,integer) to service_role;
  end if;
end;
$acl$;
commit;
