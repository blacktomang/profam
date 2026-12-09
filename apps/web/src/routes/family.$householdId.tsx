import { createFileRoute, Link } from "@tanstack/react-router";
import { SignOutButton } from "../features/account/sign-out-button";
import { loadHousehold } from "../features/household/household-functions";

export const Route = createFileRoute("/family/$householdId")({
  loader: ({ params }) => loadHousehold({ data: params.householdId }),
  component: Household,
  notFoundComponent: () => (
    <section className="card">
      <h1>Household unavailable</h1>
      <p>Check the link or ask the household owner for an invitation.</p>
      <Link to="/">Go home</Link>
    </section>
  ),
});

function Household() {
  const { name } = Route.useLoaderData();
  return (
    <section className="card">
      <p className="context">{name}</p>
      <h1>This week</h1>
      <p>
        Review shared money, talk through weekly goals, and plan your family's
        next steps.
      </p>
      <div className="links">
        <Link to="/">Your households</Link>
        <SignOutButton />
      </div>
    </section>
  );
}
