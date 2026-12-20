// 本機測試 MCP 用的小伺服器：node scripts/mcp-dev.mjs
// 模擬 vercel.json 的路徑轉送。預設 MCP_DEMO=1（假資料、不用登入）。
import http from 'node:http'
process.env.MCP_DEMO ??= '1'
process.env.MCP_SECRET ??= 'local-dev-secret-local-dev-secret-0000'
const mcp = await import('../api/mcp.js')
const oauth = await import('../api/oauth.js')
const PORT = Number(process.env.PORT || 8787)

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`)
  const mod = url.pathname === '/mcp' ? mcp : /^\/(oauth|\.well-known)\//.test(url.pathname) ? oauth : null
  const fn = mod?.[req.method]
  if (!fn) { res.writeHead(404).end('not found'); return }
  const chunks = []
  for await (const c of req) chunks.push(c)
  const request = new Request(url, {
    method: req.method, headers: req.headers,
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks),
  })
  const r = await fn(request)
  res.writeHead(r.status, Object.fromEntries(r.headers))
  if (r.body) for await (const c of r.body) res.write(c)
  res.end()
}).listen(PORT, () => console.log(`MCP dev server: http://localhost:${PORT}/mcp (demo=${process.env.MCP_DEMO})`))
