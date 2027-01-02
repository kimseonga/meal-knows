"""여러 프로그램이 함께 쓰는 것: 키 읽기, 이 컴퓨터에서 화면 열기."""
import functools, http.server, os, re, sys, threading
from pathlib import Path
HERE = Path(__file__).resolve().parents[1]
RAW, DIST = HERE / "data" / "raw", HERE / "dist"


def env_lines():
    """가장 가까운 .env의 줄들. 없으면 빈 목록."""
    return next((f.read_text(encoding="utf-8-sig").splitlines() for d in [HERE, *HERE.parents] if (f := d / ".env").exists()), [])


def env_key(name):
    """환경 변수나 .env에서 키를 읽는다. .env는 이 앱의 폴더에서 위로 올라가며 찾는다. 출력하지 않는다."""
    if os.environ.get(name):
        return os.environ[name]
    for line in env_lines():
        m = re.match(rf'\s*{name}\s*=\s*"?([^"\s#]+)', line)
        if m:
            return m.group(1)
    sys.exit(f"{name}가 없습니다")


def serve(folder, port=0):
    """folder를 열고 주소를 돌려준다. port가 0이면 빈 포트를 쓴다."""
    class Quiet(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript", ".webp": "image/webp"}
        def log_message(self, *a): pass
        def end_headers(self): self.send_header("Cache-Control", "no-cache"); super().end_headers()
    class Many(http.server.ThreadingHTTPServer):
        request_queue_size = 128   # 기본값 5로는 그림을 한꺼번에 받을 때 연결이 거부된다
    srv = Many(("127.0.0.1", port), functools.partial(Quiet, directory=str(folder)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{srv.server_port}/"


if __name__ == "__main__":   # 미리보기: python common.py
    print(serve(DIST, 8790), flush=True); threading.Event().wait()
