import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, type Plugin } from "vite";

const publicAgentArtifacts = new Set([
  "/agent-manifest.json",
  "/profam_meeting_copilot.network.json",
  "/agent-runtime.js",
  "/links.json",
]);

const publicAgentCorsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "public, max-age=300",
};

function applyPublicAgentCors(
  req: { url?: string; method?: string },
  res: {
    setHeader: (name: string, value: string) => void;
    statusCode: number;
    end: () => void;
  },
  next: () => void,
) {
  const path = req.url?.split("?")[0];
  if (!path || !publicAgentArtifacts.has(path)) {
    next();
    return;
  }
  for (const [name, value] of Object.entries(publicAgentCorsHeaders)) {
    res.setHeader(name, value);
  }
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  next();
}

function publicAgentCors(): Plugin {
  return {
    name: "public-agent-cors",
    configureServer(server) {
      server.middlewares.use(applyPublicAgentCors);
    },
    configurePreviewServer(server) {
      server.middlewares.use(applyPublicAgentCors);
    },
  };
}

const agentArtifactRouteRules = Object.fromEntries(
  [...publicAgentArtifacts].map((path) => [
    path,
    {
      cors: true,
      headers: publicAgentCorsHeaders,
    },
  ]),
);

export default defineConfig({
  plugins: [
    publicAgentCors(),
    tanstackStart(),
    nitro({
      routeRules: agentArtifactRouteRules,
    }),
    react(),
  ],
});
