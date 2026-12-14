-- =====================================================================
-- Base: infrastruttura di sincronizzazione offline-first
--
-- Ogni tabella sincronizzata segue lo stesso contratto:
--   id          uuid   generato dal client
--   user_id     uuid   proprietario (impostato dal server, mai condiviso)
--   updated_at  timestamptz  ora dell'ultima modifica sul client (last-write-wins)
--   deleted     boolean      cancellazione logica (le righe non si eliminano mai)
--   server_seq  bigint       numero progressivo assegnato dal server: il client
--                            scarica solo le righe con server_seq > ultimo checkpoint
-- =====================================================================

create sequence if not exists public.sync_seq;

create or replace function public.sync_before_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := coalesce(auth.uid(), new.user_id);
  else
    -- Il proprietario non cambia mai.
    new.user_id := old.user_id;
    -- Last-write-wins: se arriva una versione più vecchia di quella salvata, la si ignora.
    if new.updated_at < old.updated_at then
      return null;
    end if;
  end if;
  new.server_seq := nextval('public.sync_seq');
  return new;
end;
$$;

-- Crea trigger, RLS e pubblicazione realtime per una tabella sincronizzata.
create or replace function public.enable_sync(tbl regclass)
returns void
language plpgsql
as $$
begin
  execute format('create index if not exists %I on %s (user_id, server_seq)',
                 replace(tbl::text, 'public.', '') || '_sync_idx', tbl);
  execute format('drop trigger if exists sync_before_write on %s', tbl);
  execute format('create trigger sync_before_write before insert or update on %s
                  for each row execute function public.sync_before_write()', tbl);
  execute format('alter table %s enable row level security', tbl);
  execute format('drop policy if exists owner_select on %s', tbl);
  execute format('drop policy if exists owner_insert on %s', tbl);
  execute format('drop policy if exists owner_update on %s', tbl);
  execute format('create policy owner_select on %s for select to authenticated using (user_id = auth.uid())', tbl);
  execute format('create policy owner_insert on %s for insert to authenticated with check (user_id = auth.uid())', tbl);
  execute format('create policy owner_update on %s for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', tbl);
  -- Nessuna policy di DELETE: si usa sempre la cancellazione logica.
  execute format('alter publication supabase_realtime add table %s', tbl);
end;
$$;

-- ---------------------------------------------------------------------
-- Impostazioni utente (chiave/valore: ogni chiave si sincronizza da sola)
-- ---------------------------------------------------------------------
create table public.settings (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key         text not null,
  value       jsonb,
  updated_at  timestamptz not null,
  deleted     boolean not null default false,
  server_seq  bigint not null default 0
);
create unique index settings_user_key on public.settings (user_id, key);
select public.enable_sync('public.settings');

-- ---------------------------------------------------------------------
-- Widget della Home
-- ---------------------------------------------------------------------
create table public.home_widgets (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type        text not null,
  position    double precision not null default 0,
  size        text not null default 'medium' check (size in ('small', 'medium', 'large')),
  config      jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null,
  deleted     boolean not null default false,
  server_seq  bigint not null default 0
);
select public.enable_sync('public.home_widgets');
