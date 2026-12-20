// MCP 連接器用的登入流程（OAuth 2.1 授權伺服器，最小實作）。
// 流程：Claude → /oauth/authorize → Google 登入 → /oauth/callback（確認是允許的信箱）→ 回 Claude → /oauth/token
// 路徑由 vercel.json 轉到這支函式，用 ?a= 區分動作。
import { seal, unseal, sha256url } from './_lib/tokens.js'
import { originOf, json, oauthError, page, CORS } from './_lib/http.js'
import { googleAuthUrl, exchangeGoogleCode } from './_lib/google.js'

const ACCESS_TTL = 60 * 60            // 存取權杖 1 小時
const REFRESH_TTL = 180 * 24 * 3600   // 更新權杖 180 天（每次更新都會換新的，等於常用就不會過期）
const TEN_YEARS = 10 * 365 * 24 * 3600

const okRedirect = (u) => {
  try {
    const url = new URL(u)
    return url.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  } catch { return false }
}

// client_id 有兩種：網址（Client ID Metadata Document，去抓那份文件）或我們在 /oauth/register 簽發的字串
async function resolveClient(clientId) {
  if (/^https:\/\//.test(clientId || '')) {
    const res = await fetch(clientId, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(5000), redirect: 'error' })
    if (!res.ok) throw new Error('無法讀取 client metadata')
    const doc = JSON.parse((await res.text()).slice(0, 20_000))
    if (doc.client_id !== clientId || !Array.isArray(doc.redirect_uris)) throw new Error('client metadata 內容不正確')
    return { redirectUris: doc.redirect_uris }
  }
  const c = await unseal('client', clientId)
  return { redirectUris: c.ru }
}

async function issueTokens({ grt, email, cid, res }) {
  const [access_token, refresh_token] = await Promise.all([
    seal('at', { grt, email, cid, res }, ACCESS_TTL),
    seal('rt', { grt, email, cid, res }, REFRESH_TTL),
  ])
  return json({ access_token, token_type: 'Bearer', expires_in: ACCESS_TTL, refresh_token, scope: 'journal offline_access' })
}

const actions = {
  // 告訴 Claude：這個 MCP 資源由哪個授權伺服器保護
  prm(request) {
    const o = originOf(request)
    return json({
      resource: `${o}/mcp`,
      authorization_servers: [o],
      scopes_supported: ['journal'],
      bearer_methods_supported: ['header'],
      resource_name: '工作日誌',
    })
  },

  // 授權伺服器的各個端點在哪
  asm(request) {
    const o = originOf(request)
    return json({
      issuer: o,
      authorization_endpoint: `${o}/oauth/authorize`,
      token_endpoint: `${o}/oauth/token`,
      registration_endpoint: `${o}/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['journal', 'offline_access'],
      client_id_metadata_document_supported: true,
    })
  },

  // 動態註冊：不存資料，把 redirect_uris 加密進 client_id 裡
  async register(request) {
    if (request.method !== 'POST') return oauthError('invalid_request', 'POST only', 405)
    const body = await request.json().catch(() => null)
    const uris = body?.redirect_uris
    if (!Array.isArray(uris) || uris.length === 0 || uris.length > 10 || !uris.every(okRedirect)) {
      return oauthError('invalid_redirect_uri', 'redirect_uris 必須是 https 或 localhost 網址')
    }
    const client_id = await seal('client', { ru: uris }, TEN_YEARS)
    return json({
      client_id,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      redirect_uris: uris,
      client_name: body.client_name,
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    }, 201)
  },

  async authorize(request) {
    const q = new URL(request.url).searchParams
    const clientId = q.get('client_id')
    const redirectUri = q.get('redirect_uri')
    let client
    try { client = await resolveClient(clientId) } catch { return page('無法登入', 'client_id 無效，請在 Claude 重新新增這個連接器。') }
    // redirect_uri 沒通過檢查前不能把人導過去
    if (!redirectUri || !client.redirectUris.includes(redirectUri)) return page('無法登入', 'redirect_uri 與註冊的不符。')

    const back = (error, desc) => {
      const u = new URL(redirectUri)
      u.searchParams.set('error', error)
      u.searchParams.set('error_description', desc)
      if (q.get('state')) u.searchParams.set('state', q.get('state'))
      return Response.redirect(u, 302)
    }
    if (q.get('response_type') !== 'code') return back('unsupported_response_type', 'only code')
    if (!q.get('code_challenge') || q.get('code_challenge_method') !== 'S256') return back('invalid_request', 'PKCE S256 required')

    const o = originOf(request)
    const state = await seal('state', {
      cid: clientId, ru: redirectUri, st: q.get('state') || '', cc: q.get('code_challenge'), res: q.get('resource') || `${o}/mcp`,
    }, 600)
    return Response.redirect(googleAuthUrl({ redirectUri: `${o}/oauth/callback`, state }), 302)
  },

  // Google 登入完回到這裡
  async callback(request) {
    const q = new URL(request.url).searchParams
    let s
    try { s = await unseal('state', q.get('state') || '') } catch { return page('登入逾時', '請回到 Claude 重新連接一次。') }

    const back = (params) => {
      const u = new URL(s.ru)
      for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v)
      if (s.st) u.searchParams.set('state', s.st)
      return Response.redirect(u, 302)
    }
    if (q.get('error')) return back({ error: 'access_denied', error_description: `Google: ${q.get('error')}` })

    let g
    try { g = await exchangeGoogleCode(q.get('code'), `${originOf(request)}/oauth/callback`) }
    catch (e) { return page('Google 登入失敗', e.message, 502) }

    const allowed = (process.env.ALLOWED_EMAIL || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean)
    if (allowed.length === 0) return page('尚未設定', '伺服器沒有設定 ALLOWED_EMAIL，為了安全不開放任何人登入。', 500)
    if (!g.emailVerified || !allowed.includes((g.email || '').toLowerCase())) {
      return page('這個帳號不能使用', `${g.email || '這個帳號'} 不在允許名單內。`, 403)
    }
    if (!g.refreshToken) return page('Google 沒有給長效授權', '請到 Google 帳戶的「第三方應用程式存取權」移除這個應用程式後，再重新連接一次。')

    const code = await seal('code', { grt: g.refreshToken, email: g.email, cid: s.cid, ru: s.ru, cc: s.cc, res: s.res }, 300)
    return back({ code })
  },

  async token(request) {
    if (request.method !== 'POST') return oauthError('invalid_request', 'POST only', 405)
    const f = new URLSearchParams(await request.text())
    const grant = f.get('grant_type')

    if (grant === 'authorization_code') {
      let c
      try { c = await unseal('code', f.get('code') || '') } catch { return oauthError('invalid_grant', '授權碼無效或已過期') }
      if (f.get('client_id') !== c.cid || f.get('redirect_uri') !== c.ru) return oauthError('invalid_grant', 'client_id 或 redirect_uri 不符')
      if (!f.get('code_verifier') || sha256url(f.get('code_verifier')) !== c.cc) return oauthError('invalid_grant', 'PKCE 驗證失敗')
      return issueTokens(c)
    }

    if (grant === 'refresh_token') {
      let r
      try { r = await unseal('rt', f.get('refresh_token') || '') } catch { return oauthError('invalid_grant', '更新權杖無效或已過期') }
      if (f.get('client_id') && f.get('client_id') !== r.cid) return oauthError('invalid_grant', 'client_id 不符')
      return issueTokens(r)
    }

    return oauthError('unsupported_grant_type', grant || '')
  },
}

const PATHS = [
  [/oauth-protected-resource/, 'prm'], [/oauth-authorization-server|openid-configuration/, 'asm'],
  [/\/oauth\/register$/, 'register'], [/\/oauth\/authorize$/, 'authorize'], [/\/oauth\/callback$/, 'callback'], [/\/oauth\/token$/, 'token'],
]

async function handle(request) {
  const url = new URL(request.url)
  // 動作由 vercel.json 的 ?a= 帶入；拿不到時改看原始路徑
  const a = url.searchParams.get('a') || PATHS.find(([re]) => re.test(url.pathname))?.[1]
  if (!actions[a]) return oauthError('not_found', 'unknown endpoint', 404)
  try {
    return await actions[a](request)
  } catch (e) {
    console.error('[oauth]', a, e)
    return oauthError('server_error', e.message, 500)
  }
}

export { handle as GET, handle as POST }
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS })
