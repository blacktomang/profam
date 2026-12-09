import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { FormFeedback } from "../../components/form-feedback";
import type { SettingsAction, SettingsFeedback } from "./invitation-input";
import { saveSettings, type loadSettings } from "./settings-functions";

const dateFormat = new Intl.DateTimeFormat("en-ID", {
  timeZone: "Asia/Jakarta",
  dateStyle: "medium",
});

export function AdultSettings({
  householdId,
  settings,
}: {
  householdId: string;
  settings: Awaited<ReturnType<typeof loadSettings>>;
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<SettingsFeedback>();
  const [pending, setPending] = useState(false);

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
              <span>
                {member.role === "owner"
                  ? "Household owner"
                  : member.removed_at
                    ? "Departed"
                    : "Adult member"}
                {member.hidden_from_new_work && " · Hidden from new work"}
              </span>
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
          <form onSubmit={invite}>
            <label>
              Invite an adult by email
              <input type="email" name="email" required maxLength={254} />
            </label>
            <button disabled={pending}>Send invitation</button>
          </form>
          {settings.invitations.length === 0 ? (
            <p>No invitations yet.</p>
          ) : (
            <ul className="records">
              {settings.invitations.map((invitation) => (
                <li key={invitation.id}>
                  <strong>{invitation.email}</strong>
                  <span>
                    {invitation.status}
                    {invitation.status === "Pending" &&
                      ` · Expires ${dateFormat.format(new Date(invitation.expiresAt))}`}
                  </span>
                  {(invitation.status === "Pending" ||
                    invitation.status === "Expired") && (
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
                      <button
                        type="button"
                        className="secondary"
                        disabled={pending}
                        onClick={() =>
                          change({
                            operation: "revoke",
                            householdId,
                            id: invitation.id,
                          })
                        }
                      >
                        Revoke
                      </button>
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
