import { createFileRoute } from "@tanstack/react-router";
import { appOrigin } from "../server/supabase.server";
import { invitationToken } from "../features/settings/invitation-input";
import { emailProof } from "../features/account/account-input";

export const Route = createFileRoute("/auth/callback")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const params = new URL(request.url).searchParams;
        const code = params.get("code");
        const kind = code ? "code" : params.get("type");
        const proof = emailProof.safeParse({
          kind,
          token: code ?? params.get("token_hash"),
        });
        const flow = kind === "code" ? params.get("flow") : kind;
        const destination = new URL("/account", appOrigin());
        if (
          proof.success &&
          (flow === "signup" || flow === "email" || flow === "recovery")
        ) {
          destination.searchParams.set(
            "mode",
            flow === "recovery" ? "reset" : "verify",
          );
          destination.searchParams.set("kind", proof.data.kind);
          destination.searchParams.set("token", proof.data.token);
        } else destination.searchParams.set("link", "expired");
        const invite = invitationToken.safeParse(params.get("invite")).data;
        if (invite) destination.searchParams.set("invite", invite);
        return new Response(null, {
          status: 303,
          headers: {
            location: destination.href,
            "Cache-Control": "private, no-store",
            "Referrer-Policy": "no-referrer",
          },
        });
      },
    },
  },
});
