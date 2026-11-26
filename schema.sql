-- Revolutionals Resonance database. Run ONCE in Supabase > SQL Editor (new project).

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Member' check (char_length(full_name) between 1 and 80),
  phone text,
  payout_phone text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create function public.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select is_admin from profiles where id = auth.uid()), false) $$;

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, full_name)
  values (new.id, coalesce(nullif(left(trim(new.raw_user_meta_data->>'full_name'), 80), ''), 'Member'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.settings (
  id int primary key default 1 check (id = 1),
  mtn_number text not null default '', mtn_name text not null default '',
  airtel_number text not null default '', airtel_name text not null default '',
  delivery_note text not null default 'Delivery is arranged by phone after payment is confirmed.'
);
insert into public.settings(id) values (1);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null default auth.uid(),
  owner_name text not null default 'Revolutionals',
  category text not null check (category in ('book','instrument','merch')),
  title text not null check (char_length(title) between 2 and 140),
  author text check (char_length(author) <= 100),
  description text not null default '' check (char_length(description) <= 3000),
  price integer check (price between 0 and 100000000),  -- UGX; null = not set, 0 = free
  stock integer check (stock >= 0),                     -- null = not tracked
  image_url text check (image_url ~ '^(https://|images/)'),
  file_url text check (file_url ~ '^https://'),
  featured boolean not null default false,
  declared boolean not null check (declared),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  check (file_url is null or price = 0)
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null default auth.uid(),
  owner_name text not null default 'Revolutionals',
  kind text not null check (kind in ('essay','poetry','article')),
  title text not null check (char_length(title) between 2 and 140),
  body text not null check (char_length(body) between 20 and 40000),
  declared boolean not null check (declared),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table public.tracks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null default auth.uid(),
  owner_name text not null default 'Revolutionals',
  title text not null check (char_length(title) between 2 and 140),
  artist text not null check (char_length(artist) between 1 and 100),
  description text not null default '' check (char_length(description) <= 1000),
  audio_url text not null check (audio_url ~ '^https://'),
  declared boolean not null check (declared),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 140),
  description text not null default '',
  location text not null default '',
  starts_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- Members' submissions (new or edited) always return to the review queue.
create function public.guard_submission() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.status := 'pending';
    new.owner_id := auth.uid();
    new.owner_name := (select full_name from profiles where id = auth.uid());
    if tg_table_name = 'products' then
      new.featured := false;
      if new.category = 'merch' then raise exception 'Only administrators can list official merchandise'; end if;
    end if;
  elsif auth.uid() is not null and tg_op = 'INSERT' then
    new.owner_name := (select full_name from profiles where id = auth.uid());
  end if;
  return new;
end $$;
create trigger guard before insert or update on public.products for each row execute function public.guard_submission();
create trigger guard before insert or update on public.posts for each row execute function public.guard_submission();
create trigger guard before insert or update on public.tracks for each row execute function public.guard_submission();

create table public.ratings (
  product_id uuid references public.products(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade default auth.uid(),
  stars int not null check (stars between 1 and 5),
  primary key (product_id, user_id)
);
-- Public sees averages only, never who rated what.
create view public.rating_summary as
  select product_id, round(avg(stars), 1) as average, count(*)::int as votes from public.ratings group by product_id;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null default auth.uid(),
  item_type text not null check (item_type in ('products','posts','tracks')),
  item_id uuid not null,
  item_title text not null check (char_length(item_title) <= 140),
  reason text not null check (char_length(reason) between 5 and 1000),
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default 'RR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  buyer_id uuid not null references public.profiles(id),
  buyer_name text not null, phone text not null, address text not null,
  total bigint not null default 0,
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment','payment_submitted','paid','fulfilled','cancelled')),
  method text check (method in ('mtn','airtel')),
  txn_id text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
-- One transaction ID can only pay for one live order.
create unique index orders_txn_once on public.orders(method, upper(txn_id)) where txn_id is not null and status <> 'cancelled';

create table public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  seller_id uuid references public.profiles(id) on delete set null,
  title text not null, unit_price int not null, qty int not null check (qty between 1 and 100)
);

-- Orders are only created and changed through these functions, so buyers cannot set prices or mark themselves paid.
create function public.place_order(p_items jsonb, p_name text, p_phone text, p_address text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_order uuid; v_total bigint := 0; r record; p products;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if length(trim(coalesce(p_name,''))) < 2 or length(trim(coalesce(p_address,''))) < 3
     or coalesce(p_phone,'') !~ '^\+?[0-9 ]{9,16}$' then raise exception 'Enter your name, a valid phone number and delivery address'; end if;
  if p_items is null or jsonb_array_length(p_items) not between 1 and 50 then raise exception 'Your cart is empty or too large'; end if;
  if (select count(*) from orders where buyer_id = auth.uid() and status = 'awaiting_payment') >= 5 then
    raise exception 'Pay for or cancel your unpaid orders first'; end if;
  insert into orders(buyer_id, buyer_name, phone, address)
    values (auth.uid(), left(trim(p_name),80), trim(p_phone), left(trim(p_address),300)) returning id into v_order;
  for r in select (e->>'id')::uuid as id, sum((e->>'qty')::int)::int as qty from jsonb_array_elements(p_items) e group by 1 loop
    select * into p from products where id = r.id and status = 'approved';
    if not found or p.price is null or p.price <= 0 then raise exception 'An item in your cart is no longer for sale'; end if;
    if r.qty is null or r.qty not between 1 and 100 then raise exception 'Quantity must be between 1 and 100'; end if;
    if p.stock is not null and p.stock < r.qty then raise exception 'Not enough stock for %', p.title; end if;
    insert into order_items(order_id, product_id, seller_id, title, unit_price, qty)
      values (v_order, p.id, p.owner_id, p.title, p.price, r.qty);
    v_total := v_total + p.price::bigint * r.qty;
  end loop;
  update orders set total = v_total where id = v_order;
  return v_order;
end $$;

create function public.submit_payment(p_order uuid, p_method text, p_txn text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(trim(p_txn),'') !~ '^[A-Za-z0-9.]{6,40}$' then raise exception 'Enter the transaction ID from your payment SMS'; end if;
  if p_method is null or p_method not in ('mtn','airtel') then raise exception 'Choose MTN or Airtel'; end if;
  update orders set method = p_method, txn_id = upper(trim(p_txn)), status = 'payment_submitted'
   where id = p_order and buyer_id = auth.uid() and status in ('awaiting_payment','payment_submitted');
  if not found then raise exception 'This order cannot accept a payment'; end if;
exception when unique_violation then raise exception 'That transaction ID has already been used';
end $$;

create function public.cancel_order(p_order uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update orders set status = 'cancelled' where id = p_order and buyer_id = auth.uid() and status = 'awaiting_payment';
  if not found then raise exception 'Only unpaid orders can be cancelled'; end if;
end $$;

create function public.admin_set_order(p_order uuid, p_status text) returns void language plpgsql security definer set search_path = public as $$
declare o orders; i record;
begin
  if not is_admin() then raise exception 'Administrators only'; end if;
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if not coalesce(
       (o.status = 'payment_submitted' and p_status in ('paid','awaiting_payment','cancelled'))
    or (o.status = 'awaiting_payment' and p_status = 'cancelled')
    or (o.status = 'paid' and p_status in ('fulfilled','cancelled')), false)
  then raise exception 'Cannot change % to %', o.status, p_status; end if;
  for i in select product_id, qty, title from order_items where order_id = p_order loop
    if p_status = 'paid' then
      update products set stock = stock - i.qty where id = i.product_id and stock >= i.qty;
      if not found and exists (select 1 from products where id = i.product_id and stock is not null) then
        raise exception 'Not enough stock for %', i.title; end if;
    elsif p_status = 'cancelled' and o.status = 'paid' then
      update products set stock = stock + i.qty where id = i.product_id and stock is not null;
    end if;
  end loop;
  update orders set status = p_status,
    paid_at = case when p_status = 'paid' then now() else paid_at end,
    method = case when p_status = 'awaiting_payment' then null else method end,
    txn_id = case when p_status = 'awaiting_payment' then null else txn_id end
  where id = p_order;
end $$;

-- Sellers see what sold, without buyers' private contact details.
create function public.my_sales() returns table(ref text, sold_at timestamptz, status text, title text, qty int, amount bigint)
language sql stable security definer set search_path = public as $$
  select o.ref, o.paid_at, o.status, i.title, i.qty, i.unit_price::bigint * i.qty
  from order_items i join orders o on o.id = i.order_id
  where i.seller_id = auth.uid() and o.status in ('paid','fulfilled') order by o.paid_at desc $$;

-- Row level security
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.products enable row level security;
alter table public.posts enable row level security;
alter table public.tracks enable row level security;
alter table public.events enable row level security;
alter table public.ratings enable row level security;
alter table public.reports enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy read_own on public.profiles for select using (id = auth.uid() or is_admin());
create policy edit_own on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, phone, payout_phone) on public.profiles to authenticated;

create policy read_all on public.settings for select using (true);
create policy admin_edit on public.settings for update using (is_admin()) with check (is_admin());

do $$ declare t text; begin
  foreach t in array array['products','posts','tracks'] loop
    execute format('create policy read_ok on public.%I for select using (status = ''approved'' or owner_id = auth.uid() or is_admin())', t);
    execute format('create policy add_own on public.%I for insert to authenticated with check (owner_id = auth.uid() or is_admin())', t);
    execute format('create policy edit_own on public.%I for update to authenticated using (owner_id = auth.uid() or is_admin()) with check (owner_id = auth.uid() or is_admin())', t);
    execute format('create policy delete_own on public.%I for delete to authenticated using (owner_id = auth.uid() or is_admin())', t);
  end loop;
end $$;

create policy read_all on public.events for select using (true);
create policy admin_all on public.events for all using (is_admin()) with check (is_admin());
create policy own_ratings on public.ratings for all to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from products p where p.id = product_id and p.status = 'approved' and p.owner_id is distinct from auth.uid()));
revoke insert, update, delete on public.rating_summary from anon, authenticated;
grant select on public.rating_summary to anon, authenticated;
create policy file_report on public.reports for insert to authenticated with check (user_id = auth.uid() and status = 'open');
create policy admin_read on public.reports for select using (is_admin());
create policy admin_edit on public.reports for update using (is_admin()) with check (is_admin());
create policy read_orders on public.orders for select using (buyer_id = auth.uid() or is_admin());
create policy read_items on public.order_items for select using (exists (select 1 from orders o where o.id = order_id and (o.buyer_id = auth.uid() or is_admin())));

revoke execute on function public.place_order(jsonb,text,text,text), public.submit_payment(uuid,text,text),
  public.cancel_order(uuid), public.admin_set_order(uuid,text), public.my_sales() from public, anon;
grant execute on function public.place_order(jsonb,text,text,text), public.submit_payment(uuid,text,text),
  public.cancel_order(uuid), public.admin_set_order(uuid,text), public.my_sales() to authenticated;

-- File uploads: each member writes only inside their own folder.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('media','media', true, 20971520, array['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','audio/wav','audio/ogg','application/pdf']);
create policy media_add on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy media_remove on storage.objects for delete to authenticated
  using (bucket_id = 'media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- Starting catalogue (from the prototype)
insert into public.products(category,title,author,description,price,image_url,featured,declared,status) values
('book','A Time Problem, Not a Money Problem','Ainebyoona Paul','A practical journey from earning money to building wealth, ownership and control of your time.',null,'images/time-problem-poster.png',true,true,'approved');
insert into public.products(category,title,price,declared,status)
select 'merch', t, p, true, 'approved' from (values ('Hoodie',50000),('T-shirt',30000),('Bag',70000),('Notebook',70000),('Bottle',20000),('Hat',25000),('Cap',50000),('Pen',5000)) v(t,p);
