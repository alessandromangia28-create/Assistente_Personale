export function allowedRedirects(host?: string): Set<string>
export function corsHeaders(origin?: string): Record<string, string>
export function googleToken(body: unknown, host?: string): Promise<{ status: number; json: Record<string, unknown> }>
