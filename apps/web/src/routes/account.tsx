import { createFileRoute } from "@tanstack/react-router";
import { loadFeatureStyles } from "../feature-styles";
import accountFormCss from "../features/account/account-form.css?url&no-inline";
import { AccountForm } from "../features/account/account-form";
import {
  accountMode,
  emailProof,
  type AccountMode,
} from "../features/account/account-input";

import { invitationToken } from "../features/settings/invitation-input";

export const Route = createFileRoute("/account")({
  beforeLoad: ({ preload, search }) =>
    search.completed ? undefined : loadFeatureStyles([accountFormCss], preload),
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    completed?: "verify" | "reset";
    mode?: AccountMode;
    link?: "expired";
    invite?: string;
    kind?: "signup" | "email" | "recovery" | "code";
    token?: string;
  } => ({
    completed:
      search.completed === "verify" || search.completed === "reset"
        ? search.completed
        : undefined,
    ...emailProof.safeParse(search).data,
    mode: accountMode.safeParse(search.mode).data,
    link: search.link === "expired" ? "expired" : undefined,
    invite: invitationToken.safeParse(search.invite).data,
  }),
  headers: () => ({
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
  }),
  head: () => ({ meta: [{ name: "referrer", content: "no-referrer" }] }),
  component: Account,
});

function Account() {
  const {
    mode = "signin",
    link,
    invite,
    kind,
    token,
    completed,
  } = Route.useSearch();
  if (completed)
    return (
      <section className="entry-layout">
        <div className="entry-heading">
          <h1>
            {completed === "verify" ? "Email verified" : "Password updated"}
          </h1>
        </div>
        <div className="entry-content">
          <a
            className="button"
            href={
              invite
                ? "/account?invite=" + encodeURIComponent(invite)
                : "/account"
            }
          >
            Go to login
          </a>
        </div>
      </section>
    );
  return (
    <AccountForm
      key={[mode, kind, token].join("/")}
      proof={kind && token ? { kind, token } : undefined}
      mode={mode}
      expired={link === "expired"}
      invite={invite}
    />
  );
}
