import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <section className="card">
      <h1>This week</h1>
      <p>
        Review shared money, talk through weekly goals, and plan your family's
        next steps.
      </p>
    </section>
  );
}
