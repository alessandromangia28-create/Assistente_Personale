// Funzione Vercel: POST /api/google-token (vedi _google-token-core.js)
import { corsHeaders, googleToken } from './_google-token-core.js'

export default async function handler(req, res) {
  for (const [k, v] of Object.entries(corsHeaders(req.headers.origin))) res.setHeader(k, v)
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' })
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body
  const { status, json } = await googleToken(body, req.headers['x-forwarded-host'] || req.headers.host)
  return res.status(status).json(json)
}
