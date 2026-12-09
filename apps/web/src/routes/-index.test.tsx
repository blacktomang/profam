import { describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { routeTree } from "../routeTree.gen";

describe("home route", () => {
  it("matches the home page for a direct request", () => {
    const router = createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    expect(router.matchRoutes("/").at(-1)?.routeId).toBe("/");
  });
});
