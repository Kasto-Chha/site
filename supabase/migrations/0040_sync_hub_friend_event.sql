-- KastoChha Sync: the hub's "Tell A Friend" button is counted like the other hub buttons, and so is the tap on
-- "Share on WhatsApp" on its page.
--
-- The database only accepts a fixed list of event types, so the two new ones, hub_friend (the swipe) and
-- hub_friend_send (the WhatsApp tap), have to be added to it. Nothing else changes: no table, no data, no policy.
--
-- Idempotent: the migration runner re-runs every file.
--
-- To undo (only if no hub_friend or hub_friend_send event has been recorded yet, or delete those rows first):
--   alter table public.sync_events drop constraint if exists sync_events_type_check;
--   alter table public.sync_events add constraint sync_events_type_check check (event_type in (
--     'scan', 'hub_share', 'hub_google', 'hub_ask', 'hub_note', 'hub_maps',
--     'post_created', 'google_copy', 'badge_open', 'badge_share', 'badge_ask'));

alter table public.sync_events drop constraint if exists sync_events_type_check;
alter table public.sync_events add constraint sync_events_type_check check (event_type in (
  'scan', 'hub_share', 'hub_google', 'hub_ask', 'hub_note', 'hub_maps', 'hub_friend', 'hub_friend_send',
  'post_created', 'google_copy',
  'badge_open', 'badge_share', 'badge_ask'
));
