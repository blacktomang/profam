import { createFileRoute, Link } from "@tanstack/react-router";
import { SignOutButton } from "../features/account/sign-out-button";
import { CreateHouseholdForm } from "../features/household/create-household-form";
import { loadHome } from "../features/household/household-functions";

export const Route = createFileRoute("/")({
  loader: () => loadHome(),
  component: Home,
});

function Home() {
  const { configured, signedIn, households } = Route.useLoaderData();
  if (!signedIn) {
    return (
      <section className="card">
        <h1>This week</h1>
        <p>
          Review shared money, talk through weekly goals, and plan your family's
          next steps.
        </p>
        {configured && (
          <Link className="button" to="/account">
            Sign in
          </Link>
        )}
      </section>
    );
  }
  return (
    <>
      {households.length ? (
        <section className="card">
          <h1>Your households</h1>
          <ul>
            {households.map(({ id, name }) => (
              <li key={id}>
                <Link to="/family/$householdId" params={{ householdId: id }}>
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <CreateHouseholdForm />
      )}
      <div className="links">
        <SignOutButton />
      </div>
    </>
  );
}
