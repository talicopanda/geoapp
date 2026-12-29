const SCRIPT = /assets\/index-[\w-]+\.js/;

/** Whether the published page runs a different build. False when either page has no build to compare, as in development. */
export function isNewBuild(running: string, published: string): boolean {
  const [now, latest] = [running.match(SCRIPT)?.[0], published.match(SCRIPT)?.[0]];
  return !!now && !!latest && now !== latest;
}

/** Phones keep a home screen app open for days, so it has to notice new versions itself. */
export async function hasUpdate(): Promise<boolean> {
  try {
    const response = await fetch(location.href, { cache: "no-cache" });
    return response.ok && isNewBuild(document.documentElement.innerHTML, await response.text());
  } catch {
    return false;
  }
}
