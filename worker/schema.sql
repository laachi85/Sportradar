-- SportRadar D1 séma. Minden időpont UTC ISO-szöveg.
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  sport TEXT NOT NULL,
  series TEXT NOT NULL,
  name TEXT NOT NULL,
  start TEXT NOT NULL,
  end TEXT,
  all_day INTEGER NOT NULL DEFAULT 0,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  venue TEXT,
  country TEXT,
  participants TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL,
  featured INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL,
  source_url TEXT,
  run_key TEXT NOT NULL,
  dedupe_key TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  first_seen TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  miss_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_events_dates ON events (start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_events_run ON events (run_key);

CREATE TABLE IF NOT EXISTS broadcasts (
  event_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  kind TEXT NOT NULL,
  start TEXT NOT NULL,
  end TEXT,
  live INTEGER NOT NULL DEFAULT 0,
  link TEXT,
  program_title TEXT NOT NULL,
  source TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  PRIMARY KEY (event_id, channel, start)
);
CREATE INDEX IF NOT EXISTS idx_broadcasts_start ON broadcasts (start);

CREATE TABLE IF NOT EXISTS event_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id TEXT NOT NULL,
  field TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_changes_event ON event_changes (event_id, at);

CREATE TABLE IF NOT EXISTS source_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_key TEXT NOT NULL,
  source TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ok INTEGER NOT NULL,
  error TEXT,
  items INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_runs_key ON source_runs (run_key, started_at);

-- 12-20: forrásonként a legutolsó futás (a source_runs teljes átnézése helyett; a D1 napi olvasási keretét kímélve).
CREATE TABLE IF NOT EXISTS source_latest (
  run_key TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ok INTEGER NOT NULL,
  error TEXT,
  items INTEGER NOT NULL,
  last_ok_at TEXT
);

-- 12-20: kulcs–érték sorok; data_version = az utolsó adatváltozás ideje, ehhez kötjük az /api/events gyorsítótárát.
CREATE TABLE IF NOT EXISTS meta (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL
);

-- 22:47 Laachi: hivatalos csapatlogók név szerint (ESPN csapatlisták + a futások résztvevői), a TV-meccsek klubjaihoz.
CREATE TABLE IF NOT EXISTS team_logos (
  sport TEXT NOT NULL,
  name TEXT NOT NULL,
  logo TEXT NOT NULL,
  seen_at TEXT NOT NULL,
  PRIMARY KEY (sport, name)
);

-- 12-13 Laachi: értesítések (Web Push). Fiók nincs: a feliratkozás végpontja az azonosító.
-- prefs/follow/favs JSON; csak változáskor íródik.
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  prefs TEXT NOT NULL,
  follow TEXT NOT NULL,
  favs TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
-- Elküldött értesítések és a csillagozáskor ismert állapot (shared/notify.ts kulcsai); 30 nap után törlődik.
CREATE TABLE IF NOT EXISTS push_sent (
  endpoint TEXT NOT NULL,
  key TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (endpoint, key)
);
-- 12-19 Laachi: a feliratkozható naptár a Követéssel együtt változik. Fiók nincs: a token a készülék véletlen azonosítója,
-- a follow a FollowState JSON-ja; csak változáskor íródik.
CREATE TABLE IF NOT EXISTS cal_feeds (
  token TEXT PRIMARY KEY,
  follow TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
-- 12-25 Laachi: Google TV. A csillagozott események a követés mellé (ugyanaz a token), hogy a tévé is lássa; csak változáskor íródik.
CREATE TABLE IF NOT EXISTS cal_favs (
  token TEXT PRIMARY KEY,
  favs TEXT NOT NULL
);
-- Tévé párosítása hatjegyű kóddal (worker/tv.ts); a sorok 10 perc után törlődnek. created_at: epoch ms.
CREATE TABLE IF NOT EXISTS tv_pairs (
  code TEXT PRIMARY KEY,
  secret TEXT NOT NULL UNIQUE,
  token TEXT,
  created_at INTEGER NOT NULL
);
