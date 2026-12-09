import { createFileRoute } from "@tanstack/react-router";
import { appOrigin, requestSupabase } from "../server/supabase.server";
import { invitationToken } from "../features/settings/invitation-input";
import { beginRecovery } from "../features/account/recovery.server";

export const Route = createFileRoute("/auth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const params = new URL(request.url).searchParams;
        const code = params.get("code");
        const invite = invitationToken.safeParse(params.get("invite")).data;
        const tokenHash = params.get("token_hash");
        const type = params.get("type");
        const supabase = requestSupabase();
        let verified = false;
        let recovery = false;

        if (code) {
          const { data, error } =
            await supabase.auth.exchangeCodeForSession(code);
          verified = !error;
          recovery =
            verified &&
            "redirectType" in data &&
            data.redirectType === "recovery";
        } else if (
          tokenHash &&
          (type === "email" || type === "signup" || type === "recovery")
        ) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type,
          });
          verified = !error;
          recovery = verified && type === "recovery";
        }
        if (recovery) verified = await beginRecovery(supabase);

        const path =
          !verified || recovery ? "/account" : invite ? "/invite" : "/";
        const destination = new URL(path, appOrigin());
        if (!verified) destination.searchParams.set("link", "expired");
        if (verified && recovery) destination.searchParams.set("mode", "reset");
        if (invite)
          destination.searchParams.set(
            path === "/invite" ? "token" : "invite",
            invite,
          );
        return new Response(null, {
          status: 303,
          headers: {
            location: destination.toString(),
            "cache-control": "private, no-store",
            "referrer-policy": "no-referrer",
          },
        });
      },
    },
  },
});
