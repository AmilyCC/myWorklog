// 伺服器不存任何資料：授權碼、存取權杖、更新權杖都是用 MCP_SECRET 加密的字串（JWE），
// 裡面包著 Google 的 refresh token。別人拿不到 MCP_SECRET 就解不開，也偽造不了。
import { EncryptJWT, jwtDecrypt } from 'jose'
import { createHash } from 'node:crypto'

function key() {
  const s = process.env.MCP_SECRET
  if (!s || s.length < 32) throw new Error('環境變數 MCP_SECRET 未設定或長度不足 32 字元')
  return createHash('sha256').update(s).digest()
}

export async function seal(typ, payload, ttlSec) {
  return new EncryptJWT({ ...payload, typ })
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + ttlSec)
    .encrypt(key())
}

// 解不開、過期、或種類不符都會丟錯
export async function unseal(typ, token) {
  const { payload } = await jwtDecrypt(token, key())
  if (payload.typ !== typ) throw new Error('token 種類不符')
  return payload
}

export const sha256url = (s) => createHash('sha256').update(s).digest('base64url')
