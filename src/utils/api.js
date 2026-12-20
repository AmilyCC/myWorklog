import { DEMO } from '../demo'
import * as drive from './driveApi'
import * as demo from './demoApi'

// 資料來源：正式是 Google Drive，示範模式是記憶體假資料（兩者函式介面相同）
export const api = DEMO ? demo : drive
