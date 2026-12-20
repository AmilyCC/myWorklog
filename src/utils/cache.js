// 簡易 localStorage 快取工具
// 用途：畫面先用上次抓到的舊資料立即顯示，背景再打 API 拿新資料靜默更新
// （stale-while-revalidate），避免每次都要等 Google Drive API 回應才有畫面。
import { DEMO } from '../demo'

// 示範模式用另一組 key，假資料不會混進真的快取
const PREFIX = DEMO ? 'pmj_demo_' : 'pmj_cache_'

export function getCache(key) {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw === null ? null : JSON.parse(raw)
  } catch {
    return null
  }
}

export function setCache(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // localStorage 滿了或被瀏覽器封鎖時直接略過，不影響功能
  }
}

export function removeCache(key) {
  try {
    localStorage.removeItem(PREFIX + key)
  } catch {
    // ignore
  }
}
