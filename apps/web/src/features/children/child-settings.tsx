import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { FormFeedback } from "../../components/form-feedback";
import type { loadSettings } from "../settings/settings-functions";
import type { ChildAction } from "./child-profile-input";
import { saveChildProfile } from "./child-profile-functions";

export function ChildSettings({
  householdId,
  settings,
}: {
  householdId: string;
  settings: Awaited<ReturnType<typeof loadSettings>>;
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  }>();
  const [pending, setPending] = useState(false);
  const activeAdults = settings.members.filter((member) => !member.removed_at);
  const adultOptions = activeAdults.map((adult) => (
    <option key={adult.user_id} value={adult.user_id}>
      {adult.display_name}
    </option>
  ));

  async function save(
    event: FormEvent<HTMLFormElement>,
    operation: ChildAction["operation"],
    id?: string,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setPending(true);
    try {
      const result = await saveChildProfile({
        data: {
          operation,
          householdId,
          id,
          name: values.get("name"),
          adult: values.get("adult"),
        },
      });
      setFeedback(result);
      if (result.success) {
        if (operation === "add") form.reset();
        await router.invalidate();
      }
    } catch {
      setFeedback({
        success: false,
        message: "Couldn't save the profile. Try again.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="card">
      <h2>Child profiles</h2>
      {feedback && <FormFeedback {...feedback} />}
      {settings.isOwner && (
        <form
          className="settings-child-form"
          onSubmit={(event) => save(event, "add")}
        >
          <label>
            Child display name
            <input name="name" maxLength={80} required />
          </label>
          <label>
            Adult for new child
            <select name="adult" defaultValue={settings.currentUserId} required>
              {adultOptions}
            </select>
          </label>
          <button disabled={pending}>Add child</button>
        </form>
      )}
      {settings.children.length === 0 ? (
        <p>No child profiles yet.</p>
      ) : (
        <ul className="records">
          {settings.children.map((child) => {
            const assigned = activeAdults.find(
              (adult) => adult.user_id === child.assigned_to,
            );
            return (
              <li key={child.id}>
                <strong>{child.display_name}</strong>
                <span className="settings-meta">
                  {assigned
                    ? `Assigned to ${assigned.display_name}`
                    : "Needs an active adult assignment"}
                </span>
                <div className="settings-child-controls">
                  {child.assigned_to === settings.currentUserId && (
                    <form
                      key={child.display_name}
                      onSubmit={(event) => save(event, "rename", child.id)}
                    >
                      <label>
                        Edit child display name
                        <input
                          name="name"
                          defaultValue={child.display_name}
                          maxLength={80}
                          required
                        />
                      </label>
                      <button className="secondary" disabled={pending}>
                        Save child name
                      </button>
                    </form>
                  )}
                  {settings.isOwner && (
                    <form
                      key={child.assigned_to}
                      onSubmit={(event) => save(event, "assign", child.id)}
                    >
                      <label>
                        Assigned adult
                        <select
                          name="adult"
                          defaultValue={assigned ? child.assigned_to : ""}
                          required
                        >
                          {!assigned && (
                            <option value="" disabled>
                              Choose an active adult
                            </option>
                          )}
                          {adultOptions}
                        </select>
                      </label>
                      <button className="secondary" disabled={pending}>
                        Save assignment
                      </button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
