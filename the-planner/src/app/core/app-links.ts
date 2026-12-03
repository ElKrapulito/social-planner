const DEFAULT_ADMIN_URL = 'http://localhost:4201';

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

/** Admin console origin configured with `<meta name="admin-url" ...>` in index.html. */
export function readAdminUrl(): string {
  return readMetaUrl('admin-url', DEFAULT_ADMIN_URL);
}
