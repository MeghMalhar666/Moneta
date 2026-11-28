-- 0001_schema.sql
create extension if not exists pgcrypto;

create table entries (
  id          uuid primary key default gen_random_uuid(),  -- client sends its own uuid
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text        text not null default '',
  started_at  timestamptz not null,                 -- first input of the session; shown to the user; editable
  saved_at    timestamptz not null default now(),   -- when it was actually saved; never edited
  edited_at   timestamptz,
  entry_date  date not null,                        -- local date of started_at, computed on the client
  deleted_at  timestamptz                           -- soft delete (Undo window)
);
create index entries_user_date    on entries (user_id, entry_date) where deleted_at is null;
create index entries_user_started on entries (user_id, started_at) where deleted_at is null;

create table entry_photos (
  id           uuid primary key default gen_random_uuid(),
  entry_id     uuid not null references entries(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  storage_path text not null,        -- {user_id}/{entry_id}/{photo_id}.jpg in bucket entry-photos
  width        int,
  height       int,
  created_at   timestamptz not null default now()
);
create index entry_photos_entry on entry_photos (entry_id);

create table tags (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 30),
  color      text not null default '#9A3B26',
  created_at timestamptz not null default now()
);
create unique index tags_user_name on tags (user_id, lower(name));

create table entry_tags (
  entry_id uuid not null references entries(id) on delete cascade,
  tag_id   uuid not null references tags(id) on delete cascade,
  user_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (entry_id, tag_id)
);
create index entry_tags_tag on entry_tags (tag_id);

create table palaces (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  description text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table palace_nodes (
  id        uuid primary key default gen_random_uuid(),
  palace_id uuid not null references palaces(id) on delete cascade,
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  label     text not null,
  note      text not null default '',
  x         double precision not null default 0,
  y         double precision not null default 0,
  color     text,
  sequence  integer                                 -- optional walk order
);
create index palace_nodes_palace on palace_nodes (palace_id);

create table palace_edges (
  id             uuid primary key default gen_random_uuid(),
  palace_id      uuid not null references palaces(id) on delete cascade,
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  source_node_id uuid not null references palace_nodes(id) on delete cascade,
  target_node_id uuid not null references palace_nodes(id) on delete cascade,
  check (source_node_id <> target_node_id),
  unique (source_node_id, target_node_id)
);

create table node_entry_links (
  node_id  uuid not null references palace_nodes(id) on delete cascade,
  entry_id uuid not null references entries(id) on delete cascade,
  user_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (node_id, entry_id)
);
create index node_entry_links_entry on node_entry_links (entry_id);

create table user_settings (
  user_id                   uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  reminder_enabled          boolean not null default true,
  reminder_delay_seconds    integer not null default 60  check (reminder_delay_seconds between 20 and 300),
  reminder_interval_seconds integer not null default 30  check (reminder_interval_seconds between 15 and 300),
  reminder_max_repeats      integer not null default 3   check (reminder_max_repeats between 1 and 10),
  vibration_enabled         boolean not null default true,
  sound_enabled             boolean not null default false,
  text_size                 text    not null default 'normal' check (text_size in ('normal','large','xlarge')),
  onboarding_done           boolean not null default false,
  timezone                  text                     -- IANA zone, e.g. 'Asia/Kolkata'; used by web push copy
);

-- Tag counts for the tag list (respects RLS of the caller)
create view tag_counts with (security_invoker = true) as
  select t.id, t.name, t.color, count(e.id) as entry_count
  from tags t
  left join entry_tags et on et.tag_id = t.id
  left join entries e on e.id = et.entry_id and e.deleted_at is null
  group by t.id;

-- Days that have entries, for calendar dots
create function entry_days(p_from date, p_to date)
returns setof date language sql stable security invoker as $$
  select distinct entry_date from entries
  where entry_date between p_from and p_to and deleted_at is null
  order by 1;
$$;

-- Merge tag p_from into p_to in one transaction
create function merge_tags(p_from uuid, p_to uuid)
returns void language plpgsql security invoker as $$
begin
  if p_from = p_to then return; end if;
  if not exists (select 1 from tags where id = p_to) then
    raise exception 'target tag not found';
  end if;
  insert into entry_tags (entry_id, tag_id, user_id)
    select entry_id, p_to, user_id from entry_tags where tag_id = p_from
  on conflict do nothing;
  delete from tags where id = p_from;   -- cascades its remaining links
end $$;

-- Keep palaces.updated_at fresh
create function touch_palace() returns trigger language plpgsql as $$
begin
  update palaces set updated_at = now() where id = coalesce(new.palace_id, old.palace_id);
  return null;
end $$;
create trigger palace_nodes_touch after insert or update or delete on palace_nodes
  for each row execute function touch_palace();
