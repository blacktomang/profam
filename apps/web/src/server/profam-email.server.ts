import "@tanstack/react-start/server-only";

const colors = {
  canvas: "#fffefc",
  banner: "#f9ead5",
  ink: "#29170f",
  action: "#4a2a1b",
  surface: "#ffffff",
  muted: "#6a5044",
  line: "#e5d8cc",
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function profamEmail({
  title,
  body,
  action,
  link,
}: {
  title: string;
  body: string;
  action: string;
  link: URL;
}) {
  const wordmark = new URL("/brand/profam.webp", link.origin);
  const brand =
    wordmark.protocol === "https:"
      ? `<img src="${escapeHtml(wordmark.href)}" width="116" height="31" alt="Profam" style="display: block; border: 0; color: ${colors.ink}; font-family: Arial, sans-serif; font-size: 19px; font-weight: bold" />`
      : "Profam";
  // Inline styles keep the layout and colors across email clients.
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
  </head>
  <body style="margin: 0; padding: 0; background-color: ${colors.canvas}">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: ${colors.canvas}">
      <tr>
        <td align="center" style="padding: 32px 16px">
          <!--[if mso]><table role="presentation" width="560" align="center" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px; font-family: Arial, sans-serif; color: ${colors.ink}">
            <tr>
              <td style="padding: 16px 24px; background-color: ${colors.banner}; border: 1px solid ${colors.line}; border-bottom: 0; border-radius: 16px 16px 0 0; font-size: 19px; line-height: 26px; font-weight: bold; color: ${colors.ink}">
                ${brand}
              </td>
            </tr>
            <tr>
              <td style="padding: 24px; background-color: ${colors.surface}; border: 1px solid ${colors.line}; border-top: 0; border-radius: 0 0 16px 16px">
                <h1 style="margin: 0 0 20px; font-size: 28px; line-height: 34px">
                  ${escapeHtml(title)}
                </h1>
                <p style="margin: 0 0 24px; color: ${colors.muted}; font-size: 16px; line-height: 24px">${escapeHtml(body)}</p>
                <table role="presentation" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="background-color: ${colors.action}; border-radius: 10px; mso-padding-alt: 12px 18px">
                      <a href="${escapeHtml(link.href)}" style="display: inline-block; padding: 12px 18px; color: ${colors.surface}; font-size: 16px; line-height: 22px; font-weight: bold; text-decoration: none; mso-padding-alt: 0">
                        ${escapeHtml(action)}
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
          <!--[if mso]></td></tr></table><![endif]-->
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
