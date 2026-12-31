-- 每次部署都會執行，所以每一句都必須能重複執行，而且只能新增、不能刪改既有資料。

-- 登入（Better Auth 的標準資料表，欄位名稱不能改）
create table if not exists "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default current_timestamp not null, "updatedAt" timestamptz default current_timestamp not null);
create table if not exists "session" ("id" text not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default current_timestamp not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade);
create table if not exists "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default current_timestamp not null, "updatedAt" timestamptz not null);
create table if not exists "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default current_timestamp not null, "updatedAt" timestamptz default current_timestamp not null);
create index if not exists "session_userId_idx" on "session" ("userId");
create index if not exists "account_userId_idx" on "account" ("userId");
create index if not exists "verification_identifier_idx" on "verification" ("identifier");

-- 每個帳號的異動編號。寫入前先鎖住這一列，同一帳號的異動才會依序編號，不會漏傳。
create table if not exists book_state (user_id text primary key references "user" ("id") on delete cascade, seq bigint not null);

-- 一筆筆跡一列。擦掉時清空 data 但留下這一列，其他裝置才知道要一起擦掉。
create table if not exists book_strokes (
  user_id text not null references "user" ("id") on delete cascade,
  page text not null,
  id text not null,
  data text,
  seq bigint not null,
  ord integer not null,
  primary key (user_id, page, id)
);
create index if not exists book_strokes_seq_idx on book_strokes (user_id, seq, ord);

-- 學習進度：每個帳號一列，內容見 app/progress.ts。
create table if not exists user_progress (user_id text primary key references "user" ("id") on delete cascade, data jsonb not null, updated_at timestamptz default now() not null);

-- 占問日記：一則一列。刪除時清空 data 但留下這一列，其他裝置才知道要一起刪掉。內容見 app/journal.ts。
create table if not exists journal_state (user_id text primary key references "user" ("id") on delete cascade, seq bigint not null);
create table if not exists journal_entries (
  user_id text not null references "user" ("id") on delete cascade,
  id bigint not null,
  data jsonb,
  updated bigint not null,
  seq bigint not null,
  primary key (user_id, id)
);
create index if not exists journal_entries_seq_idx on journal_entries (user_id, seq);
