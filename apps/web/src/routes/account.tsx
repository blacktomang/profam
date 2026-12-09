import { createFileRoute } from "@tanstack/react-router";
import { AccountForm } from "../features/account/account-form";
import {
  accountMode,
  type AccountMode,
} from "../features/account/account-input";

export const Route = createFileRoute("/account")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { mode?: AccountMode; link?: "expired" } => ({
    mode: accountMode.safeParse(search.mode).data,
    link: search.link === "expired" ? "expired" : undefined,
  }),
  component: Account,
});

function Account() {
  const { mode = "signin", link } = Route.useSearch();
  return <AccountForm key={mode} mode={mode} expired={link === "expired"} />;
}
