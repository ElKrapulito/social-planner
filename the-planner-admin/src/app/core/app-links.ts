const DEFAULT_PLANNER_URL = 'http://localhost:4200';

/**
 * Reads a cross-app URL from a meta tag so deployments can point this build at
 * another origin without rebuilding the components.
 */
function readMetaUrl(name: string, fallback: string): string {
  if (typeof document === 'undefined') {
    return fallback;
  }
  const content = document
    .querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
    ?.getAttribute('content')
    ?.trim();
  return content ? content.replace(/\/+$/, '') : fallback;
}

/** Planner origin configured with `<meta name="planner-url" ...>` in index.html. */
export function readPlannerUrl(): string {
  return readMetaUrl('planner-url', DEFAULT_PLANNER_URL);
}
