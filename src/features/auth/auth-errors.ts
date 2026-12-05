import { SupabaseConfigurationError } from "@/lib/env";

function getErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return undefined;
  }

  return typeof error.code === "string" ? error.code : undefined;
}

export function getAuthErrorMessage(error: unknown): string {
  if (error instanceof SupabaseConfigurationError) {
    return error.message;
  }

  switch (getErrorCode(error)) {
    case "invalid_credentials":
      return "That email and password combination could not be verified.";
    case "email_not_confirmed":
      return "Confirm your email from the link we sent before signing in.";
    case "user_already_exists":
    case "email_exists":
      return "We couldn’t create your account. Check your details or try again.";
    case "weak_password":
      return "Choose a stronger password with at least 8 characters.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many requests. Wait a little while and try again.";
    case "otp_expired":
    case "bad_code_verifier":
      return "That link has expired or was already used. Request a new email and try again.";
    default:
      return "We couldn’t complete that request. Check your connection and try again.";
  }
}
