// 這個部署對外的網址（例如 https://xxx.vercel.app）。可用 PUBLIC_URL 固定，否則依請求的 Host 判斷。
export function originOf(request) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/+$/, '')
  const h = request.headers
  const host = h.get('x-forwarded-host') || h.get('host')
  const proto = h.get('x-forwarded-proto') || (host?.startsWith('localhost') || host?.startsWith('127.0.0.1') ? 'http' : 'https')
  return `${proto}://${host}`
}

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id, Mcp-Protocol-Version',
}

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS, ...headers },
  })

export const oauthError = (error, description, status = 400) => json({ error, error_description: description }, status)

const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

export const page = (title, message, status = 400) =>
  new Response(
    `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>` +
    `<body style="font-family:system-ui,sans-serif;background:#F8FAFC;color:#1E293B;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0">` +
    `<div style="background:#fff;border:1px solid #E2E8F0;border-radius:16px;padding:32px;max-width:420px;margin:16px"><h1 style="font-size:18px;margin:0 0 8px">${esc(title)}</h1><p style="margin:0;line-height:1.7;color:#475569">${esc(message)}</p></div>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  )
