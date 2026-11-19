-- The anonymous capture counts (site/worker.js writes them). Applied once:
--   npx wrangler@4 d1 execute lofting-counts --remote -c site/wrangler.jsonc --file site/schema.sql
create table if not exists captures (
  at text not null,         -- the day, as 2026-11-16: no finer, so a count can't be matched to a visit in other logs
  v text,                   -- the extension's version
  browser text,             -- chrome or firefox
  ok integer not null,      -- 1 copied, 0 failed
  error text,               -- what kind of failure: blocked, inspected, cancelled, gone, timeout, again, refused, other
  layers integer,           -- elements copied
  components integer,       -- elements recognised as a UI library's components
  instances integer,        -- of those, pasted as instances of the reader's Figma library
  kits text,                -- the UI libraries recognised, comma separated (MUI,shadcn/ui)
  helper integer,           -- 1 if the Mac helper is installed
  library integer,          -- 1 if a Figma library was found or linked
  notes integer,            -- how many limits the capture ran into (a cut-off panel, an unmasked picture)
  seconds integer,          -- how long the capture took
  pages integer             -- for the whole site: how many pages it copied; null for one page
);
-- Added 19 Nov 2026, to the table already made:
--   npx wrangler@4 d1 execute lofting-counts --remote -c site/wrangler.jsonc --command "alter table captures add column pages integer"
