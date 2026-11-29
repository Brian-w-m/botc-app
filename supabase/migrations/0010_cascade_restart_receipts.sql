-- Restart receipts belong to their room's game history. Allow room deletion
-- to cascade through games and remove the corresponding receipts as well.
alter table public.game_restart_commands
  drop constraint if exists game_restart_commands_game_id_fkey;

alter table public.game_restart_commands
  add constraint game_restart_commands_game_id_fkey
  foreign key (game_id) references public.games(id) on delete cascade;
