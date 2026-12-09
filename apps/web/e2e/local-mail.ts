import { expect } from "@playwright/test";

export async function localMailLink(
  recipient: string,
  subject: RegExp,
  origin = process.env.PROFAM_MAILPIT_URL,
  previous?: string,
) {
  if (!origin) throw new Error("Set PROFAM_MAILPIT_URL for local email tests.");
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const search = new URL("/api/v1/search", origin);
        search.searchParams.set("query", `to:${recipient}`);
        const list = (await fetch(search).then((response) =>
          response.json(),
        )) as {
          messages: { ID: string; Subject: string }[];
        };
        const newest = list.messages.find((message) =>
          subject.test(message.Subject),
        );
        if (!newest) return false;
        const mail = (await fetch(
          new URL(`/api/v1/message/${newest.ID}`, origin),
        ).then((response) => response.json())) as {
          HTML?: string;
          Text?: string;
        };
        link =
          mail.HTML?.match(/href="(https?:\/\/[^"]+)"/)?.[1]?.replaceAll(
            "&amp;",
            "&",
          ) ?? mail.Text?.match(/https?:\/\/[^\s>)]+/)?.[0];
        return Boolean(link && link !== previous);
      },
      { timeout: 15000 },
    )
    .toBe(true);
  if (!link) throw new Error("Expected an email link.");
  return link;
}
