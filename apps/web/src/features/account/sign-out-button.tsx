import { useState } from "react";
import { FormFeedback } from "../../components/form-feedback";
import { signOut } from "./account-functions";

export function SignOutButton() {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function submit() {
    setPending(true);
    setFailed(false);
    try {
      const result = await signOut();
      if (result.success) window.location.assign("/account");
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="secondary"
        onClick={submit}
        disabled={pending}
      >
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {failed && <FormFeedback message="Couldn't sign out. Try again." />}
    </>
  );
}
