import {
  cancelAccountDeletion,
  requestAccountDeletion,
} from "./actions";

type AccountDeletionRequest = {
  requested_at: string;
  delete_after: string;
};

const notices: Record<string, string> = {
  confirmation: "Type DELETE exactly to confirm the request. No data was changed.",
  unavailable:
    "Scheduled account deletion is not configured on this server. No request was created.",
  requested:
    "Your request is saved. You can sign in, export your data, or cancel before the deadline.",
  cancelled: "Your account deletion request was canceled.",
  expired:
    "Cancellation is no longer available. The request may already be canceled or the seven-day recovery period may have ended.",
  error: "The request could not be completed. Please try again.",
};

export function AccountDeletionPanel({
  request,
  purgeConfigured,
  recoveryWindowOpen,
  notice,
  loadError = false,
}: {
  request: AccountDeletionRequest | null;
  purgeConfigured: boolean;
  recoveryWindowOpen: boolean;
  notice: string | null;
  loadError?: boolean;
}) {
  const noticeMessage =
    notice && Object.prototype.hasOwnProperty.call(notices, notice)
      ? notices[notice]
      : null;
  const deadline = request
    ? new Intl.DateTimeFormat("en", {
        dateStyle: "full",
        timeStyle: "short",
        timeZone: "UTC",
      }).format(new Date(request.delete_after))
    : null;

  return (
    <section
      aria-labelledby="account-deletion-heading"
      className="mt-8 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6"
    >
      <h2
        id="account-deletion-heading"
        className="text-lg font-semibold text-card-foreground"
      >
        Account deletion
      </h2>
      {noticeMessage && (
        <p className="mt-3 text-sm text-muted-foreground" role={notice === "error" ? "alert" : "status"}>
          {noticeMessage}
        </p>
      )}
      {loadError ? (
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          Account deletion status is unavailable right now. Your account data
          has not been changed.
        </p>
      ) : request ? (
        <>
          {recoveryWindowOpen ? (
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Your account is scheduled for permanent deletion after{" "}
              <time dateTime={request.delete_after}>{deadline} UTC</time>. You
              can keep signing in, export your data, or cancel before the
              deadline.
            </p>
          ) : (
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              The seven-day recovery period ended at{" "}
              <time dateTime={request.delete_after}>{deadline} UTC</time>. The
              account is queued for permanent deletion, and cancellation is
              closed.
            </p>
          )}
          {!purgeConfigured && (
            <p className="mt-3 text-sm text-destructive" role="status">
              Scheduled deletion is not configured on this server. The purge
              will wait until it is configured.
            </p>
          )}
          {recoveryWindowOpen && (
            <form action={cancelAccountDeletion} className="mt-4">
              <button
                className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                type="submit"
              >
                Cancel deletion request
              </button>
            </form>
          )}
        </>
      ) : (
        <>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Requesting deletion starts a seven-day recovery period. You can
            continue signing in, export your data, or cancel during that time.
            After the deadline, the scheduled server process permanently
            deletes your live account data. Provider backups may retain copies
            until their configured retention period expires.
          </p>
          {purgeConfigured ? (
            <form action={requestAccountDeletion} className="mt-4 grid gap-3">
              <label
                htmlFor="account-deletion-confirmation"
                className="text-sm font-medium text-card-foreground"
              >
                Type DELETE to confirm
              </label>
              <input
                autoComplete="off"
                className="min-h-11 w-full max-w-sm rounded-lg border border-input bg-background px-3 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                id="account-deletion-confirmation"
                name="confirmation"
                pattern="DELETE"
                required
                type="text"
              />
              <button
                className="inline-flex min-h-11 w-fit items-center rounded-xl bg-destructive px-4 text-sm font-semibold text-destructive-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destructive"
                type="submit"
              >
                Request account deletion
              </button>
            </form>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground" role="status">
              Requests are disabled until scheduled server-side deletion is
              configured.
            </p>
          )}
        </>
      )}
    </section>
  );
}
