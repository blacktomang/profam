import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const peerManifest = {
  version: "0.3",
  networks: [
    {
      name: "hello_peer",
      front_man: "greeter",
      hocon: "hello_peer.network.json",
    },
  ],
  llm_router: { publisher_funded: false },
};

const peerNetwork = {
  metadata: { name: "hello_peer" },
  tools: [
    {
      name: "greeter",
      function: { description: "Greets the caller" },
      instructions: "Say hello",
      tools: ["helper"],
    },
    {
      name: "helper",
      function: { description: "Helps the greeter" },
      instructions: "Assist",
      tools: ["helper"],
    },
  ],
};

async function loadRuntime() {
  return (await import(
    pathToFileURL(resolve(process.cwd(), "public", "agent-runtime.js")).href
  )) as {
    resolvePeerNetworkUrl: (url: string) => {
      origin: string;
      networkName: string;
      manifestUrl: string;
    };
    loadPeerNetwork: (
      url: string,
      options?: Record<string, unknown>,
    ) => Promise<{
      resolved: { networkName: string; origin: string };
      entry: { name: string };
    }>;
    assertCallerRouterUnchanged: (
      callerRouter: unknown,
      peerManifest: unknown,
    ) => unknown;
  };
}

function initHasNoKey(calls: Array<[string, RequestInit?]>) {
  return calls.every((call) => {
    const headers = call[1]?.headers;
    return !JSON.stringify(headers ?? {})
      .toLowerCase()
      .includes("authorization");
  });
}

describe("peer network loading", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("resolves the site base and exact network name", async () => {
    const runtime = await loadRuntime();
    expect(
      runtime.resolvePeerNetworkUrl("https://peer.example/agents/hello_peer"),
    ).toEqual({
      origin: "https://peer.example",
      networkName: "hello_peer",
      siteBase: "https://peer.example/agents",
      manifestUrl: "https://peer.example/agents/agent-manifest.json",
    });
  });

  it("requires consent and loads the exact named network", async () => {
    const runtime = await loadRuntime();
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).endsWith("/agent-manifest.json")) {
        return {
          ok: true,
          json: async () => peerManifest,
        };
      }
      return { ok: true, json: async () => peerNetwork };
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      runtime.loadPeerNetwork("https://peer.example/hello_peer", {
        callerOrigin: "https://profam.example",
      }),
    ).rejects.toThrow(/Consent required/);

    const denied = runtime.loadPeerNetwork("https://peer.example/hello_peer", {
      callerOrigin: "https://profam.example",
      consent: async () => false,
    });
    await expect(denied).rejects.toThrow(/Denied origin/);
    expect(fetchMock).not.toHaveBeenCalled();

    const loaded = await runtime.loadPeerNetwork(
      "https://peer.example/hello_peer",
      {
        callerOrigin: "https://profam.example",
        consent: async () => true,
      },
    );
    expect(loaded.entry.name).toBe("hello_peer");
    expect(
      (
        fetchMock.mock.calls[0] as unknown as [string, RequestInit] | undefined
      )?.[1],
    ).toMatchObject({ credentials: "omit" });
    expect(
      initHasNoKey(
        fetchMock.mock.calls as unknown as Array<[string, RequestInit?]>,
      ),
    ).toBe(true);
  });

  it("fails closed for a missing name, invalid network, and cycle", async () => {
    const runtime = await loadRuntime();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).endsWith("/agent-manifest.json")) {
          return { ok: true, json: async () => peerManifest };
        }
        return { ok: true, json: async () => ({ tools: [] }) };
      }),
    );

    await expect(
      runtime.loadPeerNetwork("https://peer.example/missing_peer", {
        callerOrigin: "https://profam.example",
        consent: async () => true,
      }),
    ).rejects.toThrow(/was not found/);

    await expect(
      runtime.loadPeerNetwork("https://peer.example/hello_peer", {
        callerOrigin: "https://profam.example",
        consent: async () => true,
      }),
    ).rejects.toThrow(/missing agent definitions/);

    await expect(
      runtime.loadPeerNetwork("https://peer.example/hello_peer", {
        callerOrigin: "https://profam.example",
        consent: async () => true,
        visited: new Set(["https://peer.example/hello_peer"]),
      }),
    ).rejects.toThrow(/cycle/);
  });

  it("keeps the caller router when a peer publishes its own", async () => {
    const runtime = await loadRuntime();
    const callerRouter = { provider: "openrouter", model: "demo" };
    expect(
      runtime.assertCallerRouterUnchanged(callerRouter, peerManifest),
    ).toBe(callerRouter);
  });
});
