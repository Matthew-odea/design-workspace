-- The capture counts, a line a day. Run (with --file, wrangler prints only a summary, not the rows):
--   npx wrangler@4 d1 execute lofting-counts --remote -c site/wrangler.jsonc --command "$(grep -v '^--' site/counts.sql)"
-- For which UI libraries: select kits, count(*) from captures group by kits order by 2 desc;
select at as day, browser, count(*) as captures, sum(ok) as copied, count(*) - sum(ok) as failed,
  sum(kits is not null) as with_ui_library, sum(instances > 0) as with_instances, sum(helper) as with_helper,
  round(avg(layers)) as avg_layers, round(avg(seconds)) as avg_seconds
from captures group by at, browser order by at desc, browser;
