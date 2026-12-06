"""Portable lecture reader with a read-only local homework bridge."""
import hmac
import json
import mimetypes
import os
import re
import secrets
import sys
import webbrowser
import zipfile
from datetime import datetime
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

COOKIE = 'mechanics_class_session'
MAX_BRIDGE_BYTES = 262144


def bridge_path():
    local = os.environ.get('LOCALAPPDATA')
    return Path(local) / 'CampusClassChecklist' / 'mechanics-homework.json' if local else None


def entry(value):
    if not isinstance(value, dict):
        raise ValueError('invalid homework entry')
    title, questions = value.get('title'), value.get('questions')
    if not isinstance(title, str) or not title.strip() or len(title) > 200:
        raise ValueError('invalid homework title')
    if not isinstance(questions, list) or len(questions) > 150:
        raise ValueError('invalid homework questions')
    if any(not isinstance(q, str) or not q.strip() or len(q) > 120 for q in questions):
        raise ValueError('invalid homework question')
    clean = {'title': title.strip(), 'questions': list(dict.fromkeys(q.strip() for q in questions))}
    for field in ('due', 'note'):
        if field in value:
            val = value[field]
            if not isinstance(val, str) or len(val) > 1200:
                raise ValueError('invalid homework detail')
            if val.strip():
                clean[field] = val.strip()
    return clean


def all_entries(value):
    latest = entry(value)
    history = value.get('history')
    if not isinstance(history, list) or len(history) > 150:
        raise ValueError('invalid homework archive')
    return latest, [entry(item) for item in history]


def identity(row):
    number = re.search(r'第\s*(\d+)\s*次作业', row['title'])
    return ('number', int(number[1])) if number else ('title', row['title'])


def timeline(current, *groups):
    seen = {identity(current)}
    result = []
    for group in groups:
        for row in group:
            key = identity(row)
            if key not in seen:
                seen.add(key)
                result.append(row)
    return result


def homework(path, publication):
    published, older = publication
    fallback = {**published, 'history': older, 'source': 'release', 'bridgeState': 'missing'}
    if path is None:
        return fallback
    try:
        with path.open('rb') as file:
            raw = file.read(MAX_BRIDGE_BYTES + 1)
        if len(raw) > MAX_BRIDGE_BYTES:
            raise ValueError('homework file exceeds size limit')
        data = json.loads(raw.decode('utf-8-sig'))
        if not isinstance(data, dict) or type(data.get('schemaVersion')) is not int or data['schemaVersion'] != 1:
            raise ValueError('unknown homework schema')
        stamp = data.get('checkedAt')
        if not isinstance(stamp, str) or len(stamp) > 80:
            raise ValueError('missing verification time')
        time = datetime.fromisoformat(stamp)
        if time.utcoffset() is None:
            raise ValueError('verification time must include time zone')
        current, history = all_entries(data)
    except FileNotFoundError:
        return fallback
    except (OSError, ValueError, TypeError):
        return {**fallback, 'bridgeState': 'unreadable'}
    return {**current, 'history': timeline(current, history, [published], older),
            'source': 'checklist', 'checkedAt': time.isoformat(), 'bridgeState': 'ready'}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, body=b'', mime='application/json; charset=utf-8', headers=None):
        if isinstance(body, dict):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store' if not self.path.startswith('/book/') else 'private, max-age=600')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Content-Security-Policy',
            "default-src 'self'; connect-src 'self'; script-src 'self' 'unsafe-inline'; "
            "style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; "
            "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def visitor(self):
        try:
            cookies = SimpleCookie(self.headers.get('Cookie', ''))
            value = cookies[COOKIE].value if COOKIE in cookies else ''
            return value.isascii() and hmac.compare_digest(value, self.server.session)
        except (CookieError, TypeError):
            return False

    def do_GET(self):
        if self.headers.get('Host') != self.server.address:
            return self.reply(403)
        path = unquote(urlsplit(self.path).path)
        if path.startswith('/start/') and path.isascii() and hmac.compare_digest(path[7:], self.server.session):
            return self.reply(303, headers={'Location': '/book/index.html#home',
                'Set-Cookie': f'{COOKIE}={self.server.session}; HttpOnly; SameSite=Strict; Path=/'})
        if not self.visitor() or self.headers.get('Sec-Fetch-Site') == 'cross-site':
            return self.reply(403, {'error': '请使用启动程序打开的本机讲义地址。'})
        if path == '/homework':
            return self.reply(200, homework(self.server.bridge, self.server.publication))
        if path == '/':
            return self.reply(303, headers={'Location': '/book/index.html#home'})
        if path.startswith('/book/'):
            name = path[6:] or 'index.html'
            if any(piece in ('..', '.') for piece in name.split('/')) or '\\' in name or name.startswith('/'):
                return self.reply(404)
            try:
                resource = self.server.book.read(name)
            except KeyError:
                return self.reply(404)
            mime = 'text/javascript' if name.endswith('.js') else mimetypes.guess_type(name)[0] or 'application/octet-stream'
            if mime.startswith('text/'):
                mime += '; charset=utf-8'
            return self.reply(200, resource, mime)
        return self.reply(404)


def main():
    folder = Path(sys.executable if getattr(sys, 'frozen', False) else __file__).resolve().parent
    try:
        book = zipfile.ZipFile(folder / 'lecture.zip')
        publication = all_entries(json.loads(book.read('class-homework.json')))
    except (OSError, KeyError, ValueError, zipfile.BadZipFile):
        print('找不到完整的 lecture.zip。请先把整个下载包解压到同一个文件夹。')
        if '--no-open' not in sys.argv[1:] and sys.stdin.isatty():
            input('按 Enter 退出。')
        return
    with book:
        try:
            server = ThreadingHTTPServer(('127.0.0.1', 61304), Handler)
        except OSError:
            server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        with server:
            server.book = book
            server.publication = publication
            server.bridge = bridge_path()
            server.session = secrets.token_urlsafe(32)
            server.address = f'127.0.0.1:{server.server_port}'
            url = 'http://' + server.address + '/start/' + server.session
            print('班级力学离线讲义已启动。使用时请保留这个窗口。', flush=True)
            print(url, flush=True)
            if '--no-open' not in sys.argv[1:]:
                webbrowser.open(url)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == '__main__':
    main()
