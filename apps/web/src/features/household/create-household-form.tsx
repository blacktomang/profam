import { useHydrated, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { FieldError, FormFeedback } from "../../components/form-feedback";
import { createHousehold } from "./household-functions";

export function CreateHouseholdForm() {
  const navigate = useNavigate();
  const hydrated = useHydrated();
  const [feedback, setFeedback] = useState<{
    message: string;
    fields?: Partial<Record<"name" | "ownerName", string[]>>;
  }>();
  const [pending, setPending] = useState(false);
  const { name, ownerName } = feedback?.fields ?? {};

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    try {
      const result = await createHousehold({
        data: { name: form.get("name"), ownerName: form.get("ownerName") },
      });
      if (result.id) {
        await navigate({
          to: "/family/$householdId",
          params: { householdId: result.id },
        });
      } else if (result.message) {
        setFeedback({ message: result.message, fields: result.fields });
      }
    } catch {
      setFeedback({ message: "Couldn't create the household. Try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="entry-layout">
      <div className="entry-heading">
        <h1>Create your household</h1>
      </div>
      <div className="entry-content">
        <form method="post" onSubmit={submit}>
          <label>
            Household name
            <input
              name="name"
              required
              maxLength={80}
              aria-invalid={Boolean(name)}
              aria-describedby={name ? "household-error" : undefined}
            />
            <FieldError id="household-error" errors={name} />
          </label>
          <label>
            Your display name
            <input
              name="ownerName"
              autoComplete="name"
              required
              maxLength={80}
              aria-invalid={Boolean(ownerName)}
              aria-describedby={ownerName ? "owner-error" : undefined}
            />
            <FieldError id="owner-error" errors={ownerName} />
          </label>
          {feedback && <FormFeedback {...feedback} />}
          <button disabled={!hydrated || pending}>
            {pending ? "Creating…" : "Create household"}
          </button>
        </form>
      </div>
    </section>
  );
}
