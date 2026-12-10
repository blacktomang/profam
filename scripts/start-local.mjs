import { spawnSync } from "node:child_process";

function run(command, options) {
  const { error, status, stdout } = spawnSync(command, {
    shell: true,
    stdio: "inherit",
    ...options,
  });
  if (error) console.error(error.message);
  if (status !== 0) process.exit(status ?? 1);
  return stdout;
}

const withApp = process.argv.includes("--with-app");
run("supabase start", {
  env: withApp
    ? { ...process.env, SUPABASE_AUTH_EMAIL_SMTP_ENABLED: "false" }
    : process.env,
});

if (withApp) {
  const status = run("supabase status --output json", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  let connection;
  try {
    connection = JSON.parse(status);
  } catch {
    console.error("Could not read connection details from local Supabase.");
    process.exit(1);
  }

  const { API_URL, PUBLISHABLE_KEY, SERVICE_ROLE_KEY } = connection ?? {};
  if (!API_URL || !PUBLISHABLE_KEY || !SERVICE_ROLE_KEY) {
    console.error(
      "Local Supabase did not report its API URL and required keys.",
    );
    process.exit(1);
  }

  run("pnpm run dev --host 127.0.0.1 --strictPort", {
    env: {
      ...process.env,
      SUPABASE_URL: API_URL,
      SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      APP_ORIGIN: "http://127.0.0.1:3000",
      INVITATION_DELIVERY_SERVICE_ROLE_KEY: SERVICE_ROLE_KEY,
      INVITE_FROM_EMAIL: "profam@example.test",
      INVITE_SMTP_HOST: "127.0.0.1",
      INVITE_SMTP_PORT: "54325",
      INVITE_SMTP_SECURITY: "local",
      INVITE_SMTP_USER: "",
      INVITE_SMTP_PASSWORD: "",
    },
  });
}
