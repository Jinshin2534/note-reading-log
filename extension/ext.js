// Chrome(chrome.*) と Firefox(browser.*)のAPI差を吸収。
// MV3ではcallback省略時にPromiseを返すため、両ブラウザでPromise形に統一できる。
export const ext = globalThis.browser ?? globalThis.chrome

export async function queryActiveTab() {
  const tabs = await ext.tabs.query({ active: true, currentWindow: true })
  return tabs && tabs[0]
}

export function sendMessageToTab(tabId, msg) {
  return ext.tabs.sendMessage(tabId, msg)
}

export function openExtPage(path) {
  return ext.tabs.create({ url: ext.runtime.getURL(path) })
}
