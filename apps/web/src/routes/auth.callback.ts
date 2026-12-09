import { createFileRoute } from "@tanstack/react-router";
import { appOrigin, requestSupabase } from "../server/supabase.server";
import { beginRecovery } from "../features/account/recovery.server";

export const Route = createFileRoute("/auth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const params = new URL(request.url).searchParams;
        const code = params.get("code");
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

        const destination = verified
          ? recovery
            ? "/account?mode=reset"
            : "/"
          : "/account?link=expired";
        return new Response(null, {
          status: 303,
          headers: {
            location: new URL(destination, appOrigin()).toString(),
            "cache-control": "private, no-store",
            "referrer-policy": "no-referrer",
          },
        });
      },
    },
  },
});
