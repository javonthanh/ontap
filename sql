-- 1. Bảng bộ câu hỏi ôn tập
create table if not exists public.quizzes (
  id text primary key,
  title text not null,
  description text default '',
  class_target text default '',           -- Ví dụ: Khối 3, Lớp 3A1
  time_limit integer default 0,           -- 0 = không giới hạn thời gian
  is_published boolean default true,      -- Ẩn/hiện với học sinh
  questions jsonb not null default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2. Bảng lượt làm bài ôn tập của học sinh
create table if not exists public.quiz_attempts (
  id uuid default gen_random_uuid() primary key,
  quiz_id text references public.quizzes(id) on delete cascade,
  quiz_title text not null,
  student_name text not null,
  class_name text default '',
  correct_count integer not null default 0,
  total_questions integer not null default 0,
  score_10 numeric(4,2) not null default 0, -- Điểm quy đổi thang 10
  duration_seconds integer not null default 0,
  status text not null default 'completed', -- 'in_progress' | 'completed'
  answers_summary jsonb default '[]'::jsonb, -- Lưu đúng/sai từng câu để thống kê câu hay sai
  started_at timestamptz default now(),
  submitted_at timestamptz
);

-- 3. Chỉ mục tăng tốc truy vấn theo bộ đề & lớp
create index if not exists idx_attempts_quiz_id on public.quiz_attempts(quiz_id);
create index if not exists idx_attempts_class on public.quiz_attempts(class_name);

-- 4. Bật Row-Level Security (RLS)
alter table public.quizzes enable row level security;
alter table public.quiz_attempts enable row level security;

-- Học sinh được đọc các bộ đề đang mở
create policy "Public read published quizzes"
  on public.quizzes for select
  using (is_published = true);

-- Giáo viên/Admin (đã đăng nhập Supabase Auth) được toàn quyền quản trị bộ đề
create policy "Admin manage quizzes"
  on public.quizzes for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- Học sinh được ghi lượt làm bài & cập nhật khi nộp bài
create policy "Students insert attempts"
  on public.quiz_attempts for insert
  with check (true);

create policy "Students update own attempt"
  on public.quiz_attempts for update
  using (true)
  with check (true);

-- Giáo viên/Admin xem toàn bộ kết quả & thống kê
create policy "Admin read attempts"
  on public.quiz_attempts for select
  using (auth.role() = 'authenticated');