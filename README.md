# note読書ログ

note.com で読んだ記事をURL貼付で取り込み、ステータス・評価・タグ・感想を付けて管理する個人用Webアプリ。データは端末内(localStorage)に保存。

## 開発

```bash
pnpm install
pnpm dev      # http://localhost:5290
pnpm test     # Vitest
pnpm build    # 本番ビルド(dist/)
```

## 構成

- `src/lib/` 純粋ロジック(URL処理・メタ解析・CRUD・絞り込み)— Vitestでテスト
- `src/io/` localStorage保存・corsproxy経由のメタ取得
- `src/ui/` 一覧描画・追加バー・絞り込み・編集モーダル・バックアップ
- `src/main.js` 状態保持と結線

## 仕様メモ

- メタ取得は CORSプロキシ(corsproxy.io → allorigins)経由のベストエフォート。全滅時は手動入力にフォールバックします。
- 保存形式: `{ version: 1, articles: [...] }`(エクスポートJSONも同形式)。
- ステータス: あとで読む / 読んでる途中 / 読んだ。

## ブラウザ拡張(Chrome系 / Firefox)

note記事を見ているときに、ツールバーのボタン→ポップアップでワンクリック記録できます(拡張版はCORSプロキシ不要)。一覧管理は「一覧を開く」から別タブで開きます。

### ビルド

```bash
pnpm build:ext
# -> extension-dist/ (Chrome系の「パッケージ化されていない拡張機能を読み込む」で読み込む)
# -> dist/note-reading-log-<version>.xpi (Firefox用)
```

### 入れ方(Chrome / Edge / Brave / Arc)

1. `chrome://extensions` を開く（Edgeは `edge://extensions` 等）
2. 「デベロッパーモード」をON
3. 「パッケージ化されていない拡張機能を読み込む」で `extension-dist/` を選ぶ

### 入れ方(Firefox / Firefox Developer Edition)

- 一時的に試す: `about:debugging#/runtime/this-firefox` →「一時的なアドオンを読み込む」で `extension-dist/manifest.json` を選ぶ（再起動で消える）
- 恒久: `about:config` で `xpinstall.signatures.required` を `false` にし、`dist/note-reading-log-<version>.xpi` をドラッグ＆ドロップ

### データ

拡張のデータは拡張オリジンのローカル保存で、Web版(Vercel)とは独立します。移行は一覧画面のJSONエクスポート/インポートで行えます。
