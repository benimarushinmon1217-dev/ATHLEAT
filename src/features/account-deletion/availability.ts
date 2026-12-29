export function isAccountDeletionPurgeConfigured(
  env: Readonly<Record<string, string | undefined>> = process.env,
) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secret = env.ATHLEAT_ACCOUNT_PURGE_SECRET?.trim();
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  return Boolean(
    env.ATHLEAT_ACCOUNT_PURGE_SCHEDULED === "true" &&
      url &&
      secret &&
      serviceKey,
  );
}
