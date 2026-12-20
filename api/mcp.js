// 遠端 MCP 端點（Streamable HTTP，無狀態）。網址：https://<你的網域>/mcp
import { createMcpHandler } from '@modelcontextprotocol/server'
import { buildServer } from './_lib/tools.js'
import { unseal } from './_lib/tokens.js'
import { originOf, CORS } from './_lib/http.js'

const handler = createMcpHandler((ctx) => buildServer(ctx.authInfo))
const DEMO = process.env.MCP_DEMO === '1'

function unauthorized(origin, description) {
  return new Response(JSON.stringify({ error: 'invalid_token', error_description: description }), {
    status: 401,
    headers: {
      'Content-Type': 'application/json',
      'WWW-Authenticate': `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource", scope="journal"`,
      ...CORS,
    },
  })
}

async function handle(request) {
  let authInfo
  if (!DEMO) {
    const origin = originOf(request)
    const m = (request.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i)
    if (!m) return unauthorized(origin, '需要登入')
    let t
    try { t = await unseal('at', m[1]) } catch { return unauthorized(origin, '登入已過期或無效') }
    // 權杖必須是發給這個 MCP 端點的
    if (t.res && t.res.replace(/\/+$/, '') !== `${origin}/mcp`) return unauthorized(origin, '權杖不是發給這個伺服器的')
    authInfo = { token: m[1], clientId: t.cid, scopes: ['journal'], expiresAt: t.exp, extra: { grt: t.grt, email: t.email } }
  }
  const res = await handler.fetch(request, { authInfo })
  const headers = new Headers(res.headers)
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v)
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
}

export { handle as GET, handle as POST, handle as DELETE }
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS })
