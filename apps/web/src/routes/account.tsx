import { createFileRoute } from "@tanstack/react-router";
import { AccountForm } from "../features/account/account-form";
import {
  accountMode,
  type AccountMode,
} from "../features/account/account-input";

import { invitationToken } from "../features/settings/invitation-input";

export const Route = createFileRoute("/account")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { mode?: AccountMode; link?: "expired"; invite?: string } => ({
    mode: accountMode.safeParse(search.mode).data,
    link: search.link === "expired" ? "expired" : undefined,
    invite: invitationToken.safeParse(search.invite).data,
  }),
  head: () => ({ meta: [{ name: "referrer", content: "no-referrer" }] }),
  component: Account,
});

function Account() {
  const { mode = "signin", link, invite } = Route.useSearch();
  return (
    <AccountForm
      key={mode}
      mode={mode}
      expired={link === "expired"}
      invite={invite}
    />
  );
}
