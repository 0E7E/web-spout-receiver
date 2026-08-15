# Spout → WebSocket bridge（Python）

Windows の Spout sender を受信し、JPEG にしてブラウザへ WebSocket 配信する Python プログラムです。Spout の GPU テクスチャ受信には [liru](https://pypi.org/project/liru/) を使い、ModernGL でテクスチャを読み出します。

## 前提条件

- Windows 10 / 11
- Python **3.13 以降**（liru の現在の対応バージョン）
- Spout が動作する環境と Spout sender

Spout sender とこのプログラムは同じ GPU を使う必要があります。ノート PC では、Windows のグラフィック設定で両方を「高パフォーマンス」に設定してください。

## インストールと実行

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r bridge\requirements.txt

# アクティブな sender を受信
python bridge\spout_websocket_bridge.py

# sender 名を指定
python bridge\spout_websocket_bridge.py "Resolume Output"
```

既定では `ws://127.0.0.1:8080` で待ち受けます。ブラウザ画面の relay URL を同じ値にして **接続**してください。`--max-fps 30` が既定で、`--quality 82` で JPEG 圧縮します。

> セキュリティ: ローカル開発用のため認証と TLS はありません。`--host 0.0.0.0` で LAN に公開する場合は、VPN または認証付き TLS リバースプロキシを利用してください。
