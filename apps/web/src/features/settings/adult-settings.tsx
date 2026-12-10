import { useHydrated, useRouter } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { formatInvitationDeadline } from "../../dates";
import { FormFeedback } from "../../components/form-feedback";
import type { SettingsAction, SettingsFeedback } from "./invitation-input";
import { saveSettings, type loadSettings } from "./settings-functions";

export function AdultSettings({
  householdId,
  settings,
}: {
  householdId: string;
  settings: Awaited<ReturnType<typeof loadSettings>>;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [feedback, setFeedback] = useState<SettingsFeedback>();
  const [pending, setPending] = useState(false);

  const dialog = useRef<HTMLDialogElement>(null);
  const [cancelTarget, setCancelTarget] =
    useState<(typeof settings.invitations)[number]>();

  async function change(action: SettingsAction) {
    setPending(true);
    try {
      const result = await saveSettings({ data: action });
      setFeedback(result);
      await router.invalidate();
      return result.success ?? false;
    } catch {
      setFeedback({ message: "Couldn't save the change. Try again." });
      return false;
    } finally {
      setPending(false);
    }
  }

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (
      await change({
        operation: "send",
        householdId,
        email: String(data.get("email") ?? ""),
      })
    )
      form.reset();
  }

  return (
    <>
      {feedback && <FormFeedback {...feedback} />}
      <section className="card">
        <h2>Adults</h2>
        <ul className="records">
          {settings.members.map((member) => (
            <li key={member.user_id}>
              <strong>{member.display_name}</strong>
              <div className="settings-meta">
                <span>
                  {member.role === "owner"
                    ? "Household owner"
                    : member.removed_at
                      ? "Departed"
                      : "Adult member"}
                </span>
                {member.hidden_from_new_work && (
                  <span>Hidden from new work</span>
                )}
              </div>
              {settings.isOwner && member.role === "adult" && (
                <div className="links">
                  {member.removed_at ? (
                    <button
                      type="button"
                      className="secondary"
                      disabled={pending}
                      onClick={() =>
                        change({
                          operation: member.hidden_from_new_work
                            ? "show"
                            : "hide",
                          householdId,
                          id: member.user_id,
                        })
                      }
                    >
                      {member.hidden_from_new_work
                        ? "Show departed adult"
                        : "Hide departed adult"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="secondary"
                      disabled={pending}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remove ${member.display_name} from this household?`,
                          )
                        ) {
                          void change({
                            operation: "remove",
                            householdId,
                            id: member.user_id,
                          });
                        }
                      }}
                    >
                      Remove adult
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
      {settings.isOwner && (
        <section className="card">
          <h2>Invitations</h2>
          <dialog ref={dialog} aria-labelledby="cancel-invite-title">
            <h3 id="cancel-invite-title">
              Cancel invitation to {cancelTarget?.email}?
            </h3>
            <p>
              The link will stop working immediately. You can invite this
              address again at{" "}
              {cancelTarget && formatInvitationDeadline(cancelTarget.expiresAt)}
              .
            </p>
            <div className="links">
              <button
                type="button"
                autoFocus
                onClick={() => dialog.current?.close()}
              >
                Keep invitation
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  dialog.current?.close();
                  if (cancelTarget)
                    void change({
                      operation: "revoke",
                      householdId,
                      id: cancelTarget.id,
                    });
                }}
              >
                Cancel invitation
              </button>
            </div>
          </dialog>
          <form
            className="settings-invite-form"
            method="post"
            onSubmit={invite}
          >
            <label>
              Invite an adult by email
              <input type="email" name="email" required maxLength={254} />
            </label>
            <button disabled={!hydrated || pending}>Send invitation</button>
          </form>
          {settings.invitations.length === 0 ? (
            <p>No invitations yet.</p>
          ) : (
            <ul className="records">
              {settings.invitations.map((invitation) => (
                <li key={invitation.id}>
                  <strong>{invitation.email}</strong>
                  <div className="settings-meta">
                    <span
                      className="settings-invite-status"
                      data-pending={invitation.status === "Pending"}
                    >
                      {invitation.status}
                    </span>
                    {invitation.status === "Pending" && (
                      <span>
                        Expires {formatInvitationDeadline(invitation.expiresAt)}
                      </span>
                    )}
                    {(invitation.status === "Canceled" ||
                      invitation.status === "Delivery failed") && (
                      <span>
                        Eligible again{" "}
                        {formatInvitationDeadline(invitation.expiresAt)}
                      </span>
                    )}
                  </div>
                  {(invitation.status === "Pending" ||
                    invitation.status === "Expired" ||
                    invitation.status === "Delivery failed") && (
                    <div className="links">
                      <button
                        type="button"
                        className="secondary"
                        disabled={pending}
                        onClick={() =>
                          change({
                            operation: "resend",
                            householdId,
                            id: invitation.id,
                          })
                        }
                      >
                        Resend
                      </button>
                      {invitation.status === "Pending" && (
                        <button
                          type="button"
                          className="secondary"
                          disabled={pending}
                          onClick={() => {
                            setCancelTarget(invitation);
                            dialog.current?.showModal();
                          }}
                        >
                          Cancel invitation
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
