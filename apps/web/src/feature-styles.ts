// React 19 hoists these resources into the document head during SSR.
export const featureStylePrecedence = "feature";

const pendingStyles = new Map<string, Promise<void>>();

export async function loadFeatureStyles(hrefs: string[], preload: boolean) {
  if (preload || typeof document === "undefined") return;
  await Promise.all(hrefs.map(loadStylesheet));
}

function loadStylesheet(href: string) {
  const url = new URL(href, document.baseURI).href;
  const pending = pendingStyles.get(url);
  if (pending) return pending;

  const existing = Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
  ).find((link) => link.href === url);
  if (existing?.sheet) return Promise.resolve();

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  // Match the resource that React will use when the route commits.
  link.dataset.precedence = featureStylePrecedence;

  const ready = new Promise<void>((resolve, reject) => {
    link.addEventListener("load", () => resolve(), { once: true });
    link.addEventListener(
      "error",
      () => {
        pendingStyles.delete(url);
        link.remove();
        reject(new Error("Couldn't load the page styles. Try again."));
      },
      { once: true },
    );
  });

  pendingStyles.set(url, ready);
  if (existing) existing.replaceWith(link);
  else document.head.append(link);
  return ready;
}
