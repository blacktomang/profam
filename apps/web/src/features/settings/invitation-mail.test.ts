import { beforeEach, expect, it, vi } from "vitest";
import { invitationMailer } from "./invitation-mail.server";

const send = vi.hoisted(() => vi.fn());
vi.mock("../../server/transactional-mail.server", () => ({
  transactionalMailer: () => send,
}));
vi.mock("../../server/supabase.server", () => ({
  appOrigin: () => "https://profam.example",
}));

beforeEach(() => {
  send.mockReset();
  vi.stubEnv("INVITATION_DELIVERY_SERVICE_ROLE_KEY", "dummy-test-only");
  vi.stubEnv("SUPABASE_URL", "http://localhost");
});

it("passes only one normalized recipient to SMTP", async () => {
  const deliver = invitationMailer()!;
  for (const invalid of [
    "a@example.test,b@example.test",
    "a@example.test\nb@example.test",
    "x".repeat(65) + "@example.test",
  ])
    expect(await deliver(invalid, "token")).toBe("rejected");
  expect(send).not.toHaveBeenCalled();
  send.mockResolvedValue(true);
  expect(await deliver(" One@Example.Test ", "token")).toBe("sent");
  expect(send).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ to: "one@example.test" }),
  );
});

it("distinguishes definite refusal from ambiguous delivery", async () => {
  const deliver = invitationMailer()!;
  for (const error of [
    { command: "CONN" },
    { responseCode: 421 },
    { responseCode: 550 },
  ]) {
    send.mockRejectedValueOnce(error);
    expect(await deliver("one@example.test", "token")).toBe("rejected");
  }
  send.mockRejectedValueOnce({ code: "ETIMEDOUT", command: "DATA" });
  expect(await deliver("one@example.test", "token")).toBe("uncertain");
});
