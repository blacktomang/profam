import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const configFiles = [
  "supabase/config.jsonc",
  "supabase/config.json",
  "supabase/config.toml",
];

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

if (!configFiles.some((file) => existsSync(file))) run("supabase init");
run("supabase start");

if (process.argv.includes("--with-app")) {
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

  const { API_URL, PUBLISHABLE_KEY } = connection;
  if (!API_URL || !PUBLISHABLE_KEY) {
    console.error(
      "Local Supabase did not report its API URL and publishable key.",
    );
    process.exit(1);
  }

  run("pnpm run dev --host 127.0.0.1 --strictPort", {
    env: {
      ...process.env,
      SUPABASE_URL: API_URL,
      SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      APP_ORIGIN: "http://127.0.0.1:3000",
    },
  });
}
