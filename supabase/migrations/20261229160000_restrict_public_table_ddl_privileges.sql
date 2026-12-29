-- Keep client roles limited to row-level operations on exposed app tables.
revoke truncate, references, trigger, maintain
  on all tables in schema public
  from public, anon, authenticated;

alter default privileges for role postgres in schema public
  revoke truncate, references, trigger, maintain
  on tables from public, anon, authenticated;
