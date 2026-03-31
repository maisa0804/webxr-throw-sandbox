#!/bin/bash
# このフォルダをルートにして HTTP サーバーを起動
cd "$(dirname "$0")"
echo "Serving: $(pwd)"
echo "  Top:     http://localhost:3000/"
echo "  Throw:   http://localhost:3000/throw-demo.html"
echo ""
python3 -m http.server 3000
