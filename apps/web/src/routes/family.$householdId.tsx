import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { SignOutButton } from "../features/account/sign-out-button";
import { loadHousehold } from "../features/household/household-functions";

export const Route = createFileRoute("/family/$householdId")({
  loader: ({ params }) => loadHousehold({ data: params.householdId }),
  component: FamilyLayout,
  notFoundComponent: () => (
    <section className="card">
      <h1>Household unavailable</h1>
      <p>Check the link or ask the household owner for an invitation.</p>
      <Link to="/">Go home</Link>
    </section>
  ),
});

function FamilyLayout() {
  const { id: householdId, name } = Route.useLoaderData();
  return (
    <>
      <div className="household-header">
        <p className="context">{name}</p>
        <SignOutButton />
      </div>
      <nav aria-label="Household" className="family-nav">
        <Link
          to="/family/$householdId"
          params={{ householdId }}
          activeOptions={{ exact: true }}
        >
          This week
        </Link>
        <Link to="/family/$householdId/money" params={{ householdId }}>
          Family money
        </Link>
        <Link to="/family/$householdId/meeting" params={{ householdId }}>
          Weekly meeting
        </Link>
        <Link to="/family/$householdId/settings" params={{ householdId }}>
          Family settings
        </Link>
      </nav>
      <Outlet />
    </>
  );
}
