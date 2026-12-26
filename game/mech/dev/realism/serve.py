# 本機伺服器：python serve.py [埠=8977] [資料夾=repo 根目錄]
import http.server, functools, sys
from pathlib import Path
class H(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    # Windows 的登錄檔可能把 .js 當純文字，瀏覽器會拒載模組，所以寫死
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
                      '.json': 'application/json', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.hdr': 'application/octet-stream'}
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
class S(http.server.ThreadingHTTPServer): request_queue_size = 256; daemon_threads = True
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8977
root = sys.argv[2] if len(sys.argv) > 2 else str(Path(__file__).resolve().parents[4])
print(f'http://127.0.0.1:{port}/game/mech/zero/', root, flush=True)
S(('127.0.0.1', port), functools.partial(H, directory=root)).serve_forever()
