import {
  CalendarBlankIcon,
  CoinsIcon,
  GearIcon,
  HouseIcon,
  SparkleIcon,
  TargetIcon,
} from "@phosphor-icons/react";
import {
  createFileRoute,
  Link,
  Outlet,
  useLinkProps,
  useMatch,
  useLocation,
} from "@tanstack/react-router";
import { ProfamWordmark } from "../components/profam-wordmark";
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
  const home = useMatch({ from: "/family/$householdId/", shouldThrow: false });
  const money = useMatch({
    from: "/family/$householdId/money",
    shouldThrow: false,
  });
  const meeting = useMatch({
    from: "/family/$householdId/meeting",
    shouldThrow: false,
  });
  const meetingRoom = useMatch({
    from: "/family/$householdId/meeting-room",
    shouldThrow: false,
  });
  const settings = useMatch({
    from: "/family/$householdId/settings",
    shouldThrow: false,
  });
  const copilot = useMatch({
    from: "/family/$householdId/copilot",
    shouldThrow: false,
  });
  const hash = useLocation({ select: (location) => location.hash });
  const atGoals = Boolean(home && hash === "weekly-goals");
  const params = { householdId };
  const search = { week: home?.search.week ?? money?.search.week };
  const goalsLink = useLinkProps({
    to: "/family/$householdId",
    params,
    search,
    hash: "weekly-goals",
    activeOptions: { exact: true, includeHash: true },
  });
  return (
    <div className="household-shell">
      <header className="household-header">
        <div className="household-brand">
          <ProfamWordmark />
          <p className="household-name" title={name}>
            {name}
          </p>
        </div>
        {!meetingRoom && (
          <nav aria-label="Household" className="family-nav">
            <Link
              to="/family/$householdId"
              params={params}
              search={search}
              activeOptions={{ exact: true, includeHash: true }}
            >
              <HouseIcon aria-hidden="true" size={22} className="ui-icon" />
              Home
            </Link>
            <Link
              to="/family/$householdId/money"
              params={params}
              search={search}
            >
              <CoinsIcon aria-hidden="true" size={22} className="ui-icon" />
              Money
            </Link>
            <a {...goalsLink} aria-current={atGoals ? "location" : undefined}>
              <TargetIcon aria-hidden="true" size={22} className="ui-icon" />
              Goals
            </a>
          </nav>
        )}
        <SignOutButton />
      </header>
      <Outlet />
      {!home && !meetingRoom && (
        <nav aria-label="More family tools" className="family-tools">
          {!meeting && (
            <Link to="/family/$householdId/meeting" params={{ householdId }}>
              <CalendarBlankIcon
                aria-hidden="true"
                size={20}
                className="ui-icon"
              />
              Weekly meeting
            </Link>
          )}
          {!copilot && (
            <Link to="/family/$householdId/copilot" params={{ householdId }}>
              <SparkleIcon aria-hidden="true" size={20} className="ui-icon" />
              Meeting copilot
            </Link>
          )}
          {!settings && (
            <Link to="/family/$householdId/settings" params={{ householdId }}>
              <GearIcon aria-hidden="true" size={20} className="ui-icon" />
              Family settings
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
