#!/usr/bin/env python3
"""A stand-in for LahLah Post, for testing both phone apps without the live site.
Run: python3 scripts/fake_server.py [port]. Any email, code 123456 or password secret-pass.
The publishing post goes live 20 seconds after the first list that follows a sign-in."""
import json, sys, time
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

first = None
def iso(minutes): return (datetime.now(timezone.utc) + timedelta(minutes=minutes)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
def posts():
    global first
    first = first or time.time()
    done = time.time() - first > 20
    row = lambda i, s, t, sch, cr, r: dict(request_id=i, status=s, title=t, scheduled_date=sch, created_at=cr, results=r)
    return [
        row("s1", "scheduled", "Server: scheduled video", iso(90), iso(-5), {"youtube": {"status": "pending"}}),
        row("p1", "published" if done else "publishing", "Server: goes live soon", None, iso(-1),
            {"youtube": {"status": "published", "url": "https://youtu.be/server1"} if done else {"status": "publishing"}}),
        row("l1", "published", "Server: odd links", None, iso(-100), {
            "instagram": {"status": "published", "url": "https://www.instagram.com/"},
            "tiktok": {"status": "published", "url": "https://www.tiktok.com/@sample"},
            "youtube": {"status": "published", "url": "https://youtube.com.evil.example/x"}}),
        row("d1", "draft", "Server: a draft", None, iso(-200), {}),
    ]

class H(BaseHTTPRequestHandler):
    def send(self, code, body, cookie=None):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        if cookie: self.send_header("Set-Cookie", f"sp_session={cookie}; Path=/; HttpOnly; Secure; SameSite=Lax")
        self.end_headers()
        self.wfile.write(data)
    def body(self): return json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or "{}")
    def signed_in(self): return "sp_session=good" in (self.headers.get("Cookie") or "")
    def do_POST(self):
        global first
        first = None  # every sign-in starts the clock again
        b = self.body()
        if self.path == "/api/auth/request-otp": return self.send(200, {"success": True})
        ok = b.get("code") == "123456" or b.get("password") == "secret-pass"
        if self.path.startswith("/api/auth/"): return self.send(200, {"success": True}, "good") if ok else self.send(401, {"error": "That code is wrong or has run out."})
        self.send(404, {"error": "Not found"})
    def do_GET(self):
        if not self.signed_in(): return self.send(401, {"error": "Unauthorized"})
        if self.path == "/api/internal/posts": return self.send(200, {"success": True, "posts": posts()})
        if self.path == "/api/internal/profiles": return self.send(200, {"email": "sunny@example.com", "profiles": []})
        self.send(404, {"error": "Not found"})
    def do_DELETE(self): self.send(200, {"success": True}) if self.signed_in() else self.send(401, {"error": "Unauthorized"})

ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 8123), H).serve_forever()
