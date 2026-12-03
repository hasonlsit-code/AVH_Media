-- ============================================================================
-- AN VIET MEDIA — SUPABASE POSTGRESQL SCHEMA (100% FREE TIER READY)
-- Chạy toàn bộ file này trong Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

create extension if not exists "uuid-ossp";

-- 1. Bảng hồ sơ thành viên nội bộ (mở rộng từ auth.users)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text unique not null,
  full_name text not null,
  avatar_url text,
  role text not null default 'member' check (role in ('admin', 'member')),
  department text not null default 'Media Team',
  job_title text not null default 'Thành viên',
  birthday date,
  hide_birth_year boolean not null default false,
  bio text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Bảng bài viết chung trên Bảng tin
create table if not exists public.posts (
  id uuid default uuid_generate_v4() primary key,
  author_id uuid references public.profiles(id) on delete cascade not null,
  content text not null,
  tag text not null default 'ĐờiSống',
  images text[] not null default '{}',
  is_pinned boolean not null default false,
  is_birthday_post boolean not null default false,
  birthday_user_id uuid references public.profiles(id) on delete set null,
  birthday_video_url text,
  created_at timestamptz not null default now()
);

-- 3. Bảng thả cảm xúc bài viết
create table if not exists public.post_reactions (
  id uuid default uuid_generate_v4() primary key,
  post_id uuid references public.posts(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  emoji text not null check (emoji in ('heart', 'fire', 'party', 'laugh')),
  created_at timestamptz not null default now(),
  unique(post_id, user_id, emoji)
);

-- 4. Bảng bình luận bài viết
create table if not exists public.post_comments (
  id uuid default uuid_generate_v4() primary key,
  post_id uuid references public.posts(id) on delete cascade not null,
  author_id uuid references public.profiles(id) on delete cascade not null,
  content text not null,
  created_at timestamptz not null default now()
);

-- 5. Bảng kênh chat nhóm (Channels)
create table if not exists public.channels (
  id uuid default uuid_generate_v4() primary key,
  slug text unique not null,
  name text not null,
  description text default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 6. Bảng tin nhắn Realtime (hỗ trợ cả Chat nhóm & Chat riêng 1-1)
create table if not exists public.messages (
  id uuid default uuid_generate_v4() primary key,
  room_key text not null, -- dạng 'channel:<slug>' hoặc 'dm:<min_uuid>:<max_uuid>'
  sender_id uuid references public.profiles(id) on delete cascade not null,
  content text not null default '',
  image_url text,
  created_at timestamptz not null default now()
);
create index if not exists idx_messages_room_created on public.messages(room_key, created_at desc);

-- 7. Bảng lời chúc sinh nhật (hiển thị trên trang Sinh nhật & tự ghép vào Video chúc mừng)
create table if not exists public.birthday_wishes (
  id uuid default uuid_generate_v4() primary key,
  target_user_id uuid references public.profiles(id) on delete cascade not null,
  author_id uuid references public.profiles(id) on delete cascade not null,
  year int not null default extract(year from now()),
  message text not null,
  created_at timestamptz not null default now()
);

-- 8. Bảng thông báo hệ thống (Sinh nhật, Bình luận, Tin nhắn mới)
create table if not exists public.notifications (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  type text not null check (type in ('birthday', 'comment', 'reaction', 'mention', 'system')),
  title text not null,
  body text not null,
  link text default '/',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (BẢO MẬT NỘI BỘ)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_reactions enable row level security;
alter table public.post_comments enable row level security;
alter table public.channels enable row level security;
alter table public.messages enable row level security;
alter table public.birthday_wishes enable row level security;
alter table public.notifications enable row level security;

-- Chỉ thành viên đã đăng nhập mới được xem & tương tác dữ liệu nội bộ
create policy "Authenticated users can view profiles" on public.profiles
  for select using (auth.role() = 'authenticated');
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);
create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

create policy "Authenticated can view posts" on public.posts
  for select using (auth.role() = 'authenticated');
create policy "Authenticated can create posts" on public.posts
  for insert with check (auth.uid() = author_id);
create policy "Author or admin can delete posts" on public.posts
  for delete using (
    auth.uid() = author_id or
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );
create policy "Author or admin can update posts" on public.posts
  for update using (
    auth.uid() = author_id or
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

create policy "Authenticated reactions" on public.post_reactions
  for all using (auth.role() = 'authenticated') with check (auth.uid() = user_id);

create policy "Authenticated comments select" on public.post_comments
  for select using (auth.role() = 'authenticated');
create policy "Authenticated comments insert" on public.post_comments
  for insert with check (auth.uid() = author_id);

create policy "Authenticated channels" on public.channels
  for select using (auth.role() = 'authenticated');
create policy "Admin manage channels" on public.channels
  for all using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create policy "Authenticated messages select" on public.messages
  for select using (
    auth.role() = 'authenticated' and (
      room_key like 'channel:%' or
      room_key like '%' || auth.uid()::text || '%'
    )
  );
create policy "Authenticated messages insert" on public.messages
  for insert with check (auth.uid() = sender_id);

create policy "Authenticated birthday wishes" on public.birthday_wishes
  for select using (auth.role() = 'authenticated');
create policy "Authenticated create birthday wishes" on public.birthday_wishes
  for insert with check (auth.uid() = author_id);

create policy "Users view own notifications" on public.notifications
  for select using (auth.uid() = user_id);
create policy "Users update own notifications" on public.notifications
  for update using (auth.uid() = user_id);

-- ============================================================================
-- TỰ ĐỘNG TẠO PROFILE KHI THÀNH VIÊN ĐĂNG KÝ
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, department, job_title, birthday)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    coalesce(new.raw_user_meta_data->>'department', 'Media Team'),
    coalesce(new.raw_user_meta_data->>'job_title', 'Thành viên'),
    nullif(new.raw_user_meta_data->>'birthday', '')::date
  );
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- DỮ LIỆU KÊNH CHAT MẶC ĐỊNH & BẬT REALTIME
-- ============================================================================
insert into public.channels (slug, name, description) values
  ('chung', 'Chung - An Viet Media', 'Kênh thông báo và trò chuyện chung của cả công ty'),
  ('du-an-media', 'Dự án Media', 'Trao đổi kịch bản, lịch quay, hậu kỳ và thiết kế'),
  ('an-trua-chill', 'Ăn trưa & Chill', 'Rủ nhau đặt trà sữa, ăn trưa và chia sẻ chuyện vui')
on conflict (slug) do nothing;

-- Bật Supabase Realtime cho Chat, Bài viết, Bình luận và Thông báo
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.posts;
alter publication supabase_realtime add table public.post_comments;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.birthday_wishes;
