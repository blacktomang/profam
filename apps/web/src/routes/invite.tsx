import { createFileRoute } from "@tanstack/react-router";
import { InvitationForm } from "../features/settings/invitation-form";
import { invitationToken } from "../features/settings/invitation-input";
import { loadInvitation } from "../features/settings/settings-functions";

export const Route = createFileRoute("/invite")({
  validateSearch: (search: Record<string, unknown>): { token?: string } => ({
    token: invitationToken.safeParse(search.token).data,
  }),
  head: () => ({ meta: [{ name: "referrer", content: "no-referrer" }] }),
  loader: () => loadInvitation(),
  component: Invitation,
});

function Invitation() {
  const { token } = Route.useSearch();
  return (
    <InvitationForm
      key={token}
      token={token}
      signedIn={Route.useLoaderData().signedIn}
    />
  );
}
