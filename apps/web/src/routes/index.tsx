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
      <section className="entry-layout home-intro">
        <div className="entry-heading">
          <h1>This week</h1>
        </div>
        <div className="entry-content">
          <p>
            Review shared money, talk through weekly goals, and plan your
            family’s next steps.
          </p>
          {configured && (
            <Link className="button" to="/account">
              Sign in
            </Link>
          )}
        </div>
      </section>
    );
  }
  return (
    <div className="entry-page">
      {households.length ? (
        <section className="entry-layout">
          <div className="entry-heading">
            <h1>Your households</h1>
          </div>
          <div className="entry-content">
            <ul className="household-index" role="list">
              {households.map(({ id, name }) => (
                <li key={id}>
                  <Link to="/family/$householdId" params={{ householdId: id }}>
                    <span>{name}</span>
                    <CaretRightIcon
                      className="ui-icon"
                      size={18}
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : (
        <CreateHouseholdForm />
      )}
      <div className="entry-page-actions">
        <SignOutButton />
      </div>
    </div>
  );
}
import { CaretRightIcon } from "@phosphor-icons/react";
