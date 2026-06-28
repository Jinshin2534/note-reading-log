import { sanitizeImportedArticles } from '../lib/importData.js'

export function initBackup({ getArticles, setArticles }) {
  const exportBtn = document.getElementById('export-btn')
  const importInput = document.getElementById('import-input')

  exportBtn.addEventListener('click', () => {
    const payload = JSON.stringify({ version: 1, articles: getArticles() }, null, 2)
    const blob = new Blob([payload], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'note-reading-log.json'
    a.click()
    URL.revokeObjectURL(a.href)
  })

  importInput.addEventListener('change', async () => {
    const file = importInput.files && importInput.files[0]
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      const clean = sanitizeImportedArticles(data, Date.now())
      setArticles(clean)
      alert(`${clean.length}件を読み込みました`)
    } catch {
      alert('インポートに失敗しました(JSON形式が不正です)')
    } finally {
      importInput.value = ''
    }
  })
}
