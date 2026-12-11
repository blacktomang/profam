import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  useMatches,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ProfamWordmark } from "../components/profam-wordmark";
import styles from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { name: "theme-color", content: "#fffefc" },
      { title: "Profam" },
    ],
    links: [{ rel: "stylesheet", href: styles }],
  }),
  component: AppLayout,
  shellComponent: Document,
});

function AppLayout() {
  const hasHousehold = useMatches({
    select: (matches) =>
      matches.some((match) => match.routeId === "/family/$householdId"),
  });
  return (
    <>
      {!hasHousehold && (
        <header className="site-header">
          <div className="shell">
            <ProfamWordmark />
          </div>
        </header>
      )}
      <main className="shell">
        <Outlet />
      </main>
    </>
  );
}

function Document({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
