import { Link, useHydrated, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { FormFeedback } from "../../components/form-feedback";
import { acceptInvitation } from "./settings-functions";

export function InvitationForm({
  token,
  signedIn,
}: {
  token?: string;
  signedIn: boolean;
}) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  const hydrated = useHydrated();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("name");
    setPending(true);
    try {
      const result = await acceptInvitation({ data: { name, token } });
      if (result.id)
        await navigate({
          to: "/family/$householdId",
          params: { householdId: result.id },
          replace: true,
        });
      else
        setMessage(
          result.message ??
            "Couldn't accept the invitation. Ask the owner for a fresh link.",
        );
    } catch {
      setMessage("Couldn't accept the invitation. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="entry-layout">
      <div className="entry-heading">
        <h1>Join a household</h1>
      </div>
      <div className="entry-content">
        {!token ? (
          <p>
            Open the full invitation link from your email, or ask the owner to
            send a fresh link.
          </p>
        ) : signedIn ? (
          <>
            <form method="post" onSubmit={submit}>
              <label>
                Your display name
                <input
                  name="name"
                  autoComplete="name"
                  maxLength={80}
                  required
                />
              </label>
              {message && <FormFeedback message={message} />}
              <button disabled={!hydrated || pending}>
                {pending ? "Joining…" : "Accept invitation"}
              </button>
            </form>
            <div className="links">
              <Link to="/account" search={{ invite: token }}>
                Use a different account
              </Link>
            </div>
          </>
        ) : (
          <>
            <p>
              Sign in or create an account using the email address that received
              the invitation.
            </p>
            <div className="links">
              <Link className="button" to="/account" search={{ invite: token }}>
                Sign in
              </Link>
              <Link to="/account" search={{ mode: "signup", invite: token }}>
                Create an account
              </Link>
            </div>
          </>
        )}
        <div className="entry-footer">
          <Link to="/">Go home</Link>
        </div>
      </div>
    </section>
  );
}
