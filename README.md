# Spout Receiver (Browser)

Spout は Windows のネイティブ GPU テクスチャ共有 API なので、Web ブラウザから直接受信はできません。この画面は、Spout SDK で取得した映像を WebSocket に中継するブリッジの受信先です。

## 起動

静的ファイルとして配信してください。たとえば VS Code の Live Server、または任意の Web サーバーで `index.html` を開きます。画面の **テストパターン** はブリッジなしで動作確認できます。

## ネイティブ Spout ブリッジ

すぐに実行できる Windows 用 Python ブリッジを [bridge/](./bridge/) に追加しています。インストール方法と実行手順は [bridge/README.md](./bridge/README.md) を参照してください。

## WebSocket プロトコル

`ws://localhost:8080` に接続し、各フレームを `image/jpeg` または `image/png` の **バイナリ WebSocket メッセージ**として送信します。

```js
// Spout SDK で受信 → JPEG/PNG にエンコードした frameBuffer
webSocket.send(frameBuffer)
```

任意で、接続後に次の JSON を送るとステータス表示にストリーム名を出せます。

```json
{ "type": "info", "name": "Resolume Output" }
```
