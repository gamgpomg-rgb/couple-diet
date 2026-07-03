-- ふたりダイエット: Supabaseスキーマ
-- テーブルはRLSで直接アクセス禁止。全操作はsecurity definerのRPC経由。
-- ルームUUID＝アクセス権（ペアコードを知る2人だけが読み書きできる）

create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table if not exists entries (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  person text not null check (person in ('husband', 'wife')),
  date date not null,
  weight numeric(5, 1) not null check (weight > 0 and weight < 400),
  note text check (char_length(note) <= 100),
  created_at timestamptz not null default now(),
  unique (room_id, person, date)
);

create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  entry_id uuid not null references entries(id) on delete cascade,
  from_person text not null check (from_person in ('husband', 'wife')),
  body text not null check (char_length(body) between 1 and 200),
  created_at timestamptz not null default now()
);

alter table rooms enable row level security;
alter table entries enable row level security;
alter table comments enable row level security;
-- ポリシーは作らない＝anonからの直接SELECT/INSERT等は全拒否

create or replace function create_room()
returns uuid
language sql security definer set search_path = public
as $$
  insert into rooms default values returning id;
$$;

create or replace function get_room_data(p_room uuid)
returns json
language sql security definer set search_path = public
as $$
  select json_build_object(
    'exists', exists(select 1 from rooms where id = p_room),
    'entries', coalesce((
      select json_agg(json_build_object(
        'id', e.id,
        'person', e.person,
        'date', e.date,
        'weight', e.weight,
        'note', e.note,
        'createdAt', e.created_at
      ) order by e.date)
      from entries e where e.room_id = p_room
    ), '[]'::json),
    'comments', coalesce((
      select json_agg(json_build_object(
        'id', c.id,
        'entryId', c.entry_id,
        'from', c.from_person,
        'text', c.body,
        'createdAt', c.created_at
      ) order by c.created_at)
      from comments c where c.room_id = p_room
    ), '[]'::json)
  );
$$;

create or replace function upsert_entry(
  p_room uuid, p_person text, p_date date, p_weight numeric, p_note text
)
returns void
language sql security definer set search_path = public
as $$
  insert into entries (room_id, person, date, weight, note)
  select p_room, p_person, p_date, p_weight, nullif(trim(p_note), '')
  where exists (select 1 from rooms where id = p_room)
  on conflict (room_id, person, date)
  do update set weight = excluded.weight, note = excluded.note, created_at = now();
$$;

create or replace function add_comment(
  p_room uuid, p_entry uuid, p_from text, p_body text
)
returns void
language sql security definer set search_path = public
as $$
  insert into comments (room_id, entry_id, from_person, body)
  select p_room, p_entry, p_from, trim(p_body)
  where exists (select 1 from entries where id = p_entry and room_id = p_room);
$$;

revoke execute on function create_room() from public;
revoke execute on function get_room_data(uuid) from public;
revoke execute on function upsert_entry(uuid, text, date, numeric, text) from public;
revoke execute on function add_comment(uuid, uuid, text, text) from public;

grant execute on function create_room() to anon;
grant execute on function get_room_data(uuid) to anon;
grant execute on function upsert_entry(uuid, text, date, numeric, text) to anon;
grant execute on function add_comment(uuid, uuid, text, text) to anon;
