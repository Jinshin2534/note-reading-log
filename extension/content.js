import { ext } from './ext.js'
import { extractArticle } from './extract.js'

// note.comページに注入され、ポップアップからの問い合わせに現在記事のメタを返す。
ext.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'getArticle') {
    sendResponse(extractArticle(document.documentElement.outerHTML, location.href))
  }
  // 同期応答のため true は返さない
})
