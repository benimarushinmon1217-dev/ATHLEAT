export function isAccountDeletionPurgeConfigured(
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  return Boolean(
    env.ATHLEAT_ACCOUNT_PURGE_SCHEDULED?.trim().toLowerCase() === "true" &&
      env.ATHLEAT_ACCOUNT_PURGE_SECRET?.trim() &&
      env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}
