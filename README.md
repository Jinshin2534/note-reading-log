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
