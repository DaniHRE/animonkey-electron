
grant usage on schema private to authenticated;
grant execute on function private.emit_started_watching() to authenticated;
grant execute on function private.emit_episode_completed() to authenticated;
grant execute on function private.emit_rated_anime() to authenticated;
