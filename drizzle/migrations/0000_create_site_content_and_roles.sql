create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);

grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

alter table public.user_roles enable row level security;

create policy "Users can read their own roles"
on public.user_roles
for select
to authenticated
using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role = _role
  )
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- The first account to sign up becomes the site owner.
create or replace function public.assign_first_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role)
    values (new.id, 'admin')
    on conflict do nothing;
  end if;
  return new;
end;
$$;

revoke execute on function public.assign_first_admin() from public, anon, authenticated;

create trigger on_auth_user_created_assign_first_admin
after insert on auth.users
for each row execute function public.assign_first_admin();

create table public.site_content (
  id boolean primary key default true check (id),
  content jsonb not null,
  updated_at timestamptz not null default now()
);

grant select on public.site_content to anon;
grant select, update on public.site_content to authenticated;
grant all on public.site_content to service_role;

alter table public.site_content enable row level security;

create policy "Anyone can read site content"
on public.site_content
for select
to anon, authenticated
using (true);

create policy "Admins can update site content"
on public.site_content
for update
to authenticated
using ((select public.has_role((select auth.uid()), 'admin')))
with check ((select public.has_role((select auth.uid()), 'admin')));

insert into public.site_content (id, content) values (true, $json${"name":"Athirasree A S","role":"Computer Science Student","tagline":"I build small, useful software and I'm learning how the pieces fit together, from algorithms to the web.","about":["I'm a computer science student who enjoys turning ideas into working programs. I like problems that start messy and end with something people can actually use.","Right now I'm focused on web development, data structures and getting better at writing code other people can read."],"facts":[{"label":"Studying","value":"B.Tech Computer Science"},{"label":"Interests","value":"Web, algorithms, AI"},{"label":"Open to","value":"Internships and projects"}],"skillGroups":[{"title":"Languages","items":["Python","Java","C","JavaScript","SQL"]},{"title":"Web","items":["HTML","CSS","React","Node.js"]},{"title":"Core subjects","items":["Data Structures","Algorithms","DBMS","Operating Systems"]},{"title":"Tools","items":["Git","GitHub","VS Code","Linux"]}],"projects":[{"title":"Student Attendance Tracker","summary":"A web app where teachers mark attendance and students see their percentage for each subject.","tags":["React","Node.js","SQL"],"codeUrl":"https://github.com/","liveUrl":""},{"title":"Pathfinding Visualizer","summary":"An interactive grid that shows how BFS, DFS, Dijkstra and A* search for the shortest path.","tags":["JavaScript","Algorithms"],"codeUrl":"https://github.com/","liveUrl":"https://example.com/"},{"title":"Library Management System","summary":"A desktop program for issuing, returning and searching books, with fine calculation.","tags":["Java","MySQL"],"codeUrl":"https://github.com/","liveUrl":""}],"education":[{"title":"B.Tech in Computer Science and Engineering","place":"Your College Name","period":"2024 – 2028","details":"CGPA 8.5. Coursework in data structures, databases, operating systems and networks."},{"title":"Higher Secondary (Computer Science)","place":"Your School Name","period":"2022 – 2024","details":"Scored 92%."}],"experience":[{"title":"Web Development Intern","place":"Company Name","period":"Summer 2026","details":"Built pages for an internal dashboard and fixed bugs reported by the support team."},{"title":"Member, Coding Club","place":"Your College Name","period":"2025 – Present","details":"Help organise weekly practice contests and beginner workshops."}],"achievements":[{"title":"Finalist, College Hackathon","issuer":"Your College Name","year":"2026"},{"title":"Python for Everybody","issuer":"Coursera","year":"2025"},{"title":"Solved 300+ problems","issuer":"LeetCode","year":"2026"}],"contactLinks":[{"label":"Email","value":"you@example.com","href":"mailto:you@example.com"},{"label":"GitHub","value":"github.com/your-username","href":"https://github.com/"},{"label":"LinkedIn","value":"linkedin.com/in/your-name","href":"https://www.linkedin.com/"}]}$json$::jsonb);