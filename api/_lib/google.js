import { sha256url } from './tokens.js'

export const GOOGLE_SCOPE = 'openid email https://www.googleapis.com/auth/drive'

function creds() {
  const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret } = process.env
  if (!id || !secret) throw new Error('環境變數 GOOGLE_CLIENT_ID／GOOGLE_CLIENT_SECRET 未設定')
  return { id, secret }
}

export function googleAuthUrl({ redirectUri, state }) {
  const p = new URLSearchParams({
    client_id: creds().id,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: GOOGLE_SCOPE,
    access_type: 'offline', // 要拿 refresh token
    prompt: 'consent',      // 每次都要求同意，Google 才一定會給 refresh token
    state,
  })
  if (process.env.ALLOWED_EMAIL) p.set('login_hint', process.env.ALLOWED_EMAIL)
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`
}

async function tokenRequest(params) {
  const { id, secret } = creds()
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: secret, ...params }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(`Google 拒絕了請求：${body.error || res.status} ${body.error_description || ''}`.trim())
    err.googleError = body.error
    throw err
  }
  return body
}

// 用 Google 回傳的 code 換 token，並從 id_token 讀出登入的信箱
export async function exchangeGoogleCode(code, redirectUri) {
  const t = await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri })
  // id_token 是剛從 Google 的 token 端點經 TLS 直接拿到的，可以直接讀內容
  const claims = JSON.parse(Buffer.from(t.id_token.split('.')[1], 'base64url').toString('utf8'))
  return { refreshToken: t.refresh_token, email: claims.email, emailVerified: claims.email_verified }
}

// refresh token → 短效 access token；同一個執行個體內重複使用到快過期為止
const cache = new Map()
export async function googleAccessToken(refreshToken) {
  const k = sha256url(refreshToken)
  const hit = cache.get(k)
  if (hit && hit.exp > Date.now() + 60_000) return hit.token
  const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken })
  cache.set(k, { token: t.access_token, exp: Date.now() + t.expires_in * 1000 })
  return t.access_token
}
