"""Portable lecture reader with independent local and opt-in public homework."""
from contextlib import contextmanager
import hmac
import json
import mimetypes
import secrets
import sys
import webbrowser
import zipfile
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from homework_service import HomeworkService, bridge_path, feed, profile_path

COOKIE = 'mechanics_class_session'


class AlreadyRunning(Exception):
    pass


@contextmanager
def local_instance(profile):
    """Keep opt-in consistent across desktop launches for the same Windows user."""
    if profile is None or sys.platform != 'win32':
        yield profile
        return
    import msvcrt
    try:
        profile.mkdir(parents=True, exist_ok=True)
        lock = (profile / 'reader.lock').open('a+b')
    except OSError:
        # Reading does not depend on a writable preference directory.
        yield None
        return
    with lock:
        lock.seek(0)
        try:
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError as error:
            raise AlreadyRunning from error
        try:
            yield profile
        finally:
            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_UNLCK, 1)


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
            return self.reply(200, self.server.homework.view())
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

    def do_POST(self):
        if (self.headers.get('Host') != self.server.address or not self.visitor()
                or self.headers.get('Origin') != 'http://' + self.server.address
                or self.headers.get('Sec-Fetch-Site') not in (None, 'same-origin')):
            return self.reply(403, {'error': '只接受本机讲义页面的操作。'})
        if self.path not in ('/homework/preference', '/homework/sync'):
            return self.reply(404)
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 1 <= length <= 120 or self.headers.get_content_type() != 'application/json':
                return self.reply(400, {'error': '无效操作。'})
            value = json.loads(self.rfile.read(length).decode('utf-8'))
            if self.path == '/homework/preference':
                if not isinstance(value, dict) or set(value) != {'enabled'} or type(value['enabled']) is not bool:
                    return self.reply(400, {'error': '无效的同步设置。'})
                self.server.homework.set_enabled(value['enabled'])
                return self.reply(200, {'result': 'saved'})
            if value != {}:
                return self.reply(400, {'error': '无效的同步请求。'})
            result = self.server.homework.request_sync()
            return self.reply(200 if result != 'disabled' else 409, {'result': result})
        except (ValueError, TypeError, RecursionError):
            return self.reply(400, {'error': '无效的同步请求。'})
        except OSError:
            return self.reply(503, {'error': '无法写入本机设置。请检查后重试。'})


def create_server(book, service, port=61304):
    try:
        server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    except OSError:
        server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    server.book = book
    server.homework = service
    server.session = secrets.token_urlsafe(32)
    server.address = f'127.0.0.1:{server.server_port}'
    return server


def main():
    folder = Path(sys.executable if getattr(sys, 'frozen', False) else __file__).resolve().parent
    no_open = '--no-open' in sys.argv[1:]
    try:
        book = zipfile.ZipFile(folder / 'lecture.zip')
        with book:
            publication = feed(json.loads(book.read('class-homework.json')))
            try:
                with local_instance(profile_path()) as directory:
                    store = directory / 'homework-state-v1.json' if directory else None
                    service = HomeworkService(publication, store, bridge_path())
                    with create_server(book, service) as server:
                        url = 'http://' + server.address + '/start/' + server.session
                        print('班级力学离线讲义已启动。使用时请保留这个窗口。', flush=True)
                        print(url, flush=True)
                        service.start()
                        try:
                            if not no_open:
                                webbrowser.open(url)
                            server.serve_forever()
                        except KeyboardInterrupt:
                            pass
                        finally:
                            service.stop()
            except AlreadyRunning:
                print('讲义已经启动，请回到之前打开的浏览器标签页。', flush=True)
                if not no_open and sys.stdin.isatty():
                    input('按 Enter 关闭此窗口。')
    except (OSError, KeyError, ValueError, RecursionError, zipfile.BadZipFile):
        print('找不到完整的 lecture.zip。请先把整个下载包解压到同一个文件夹。')
        if not no_open and sys.stdin.isatty():
            input('按 Enter 退出。')


if __name__ == '__main__':
    main()
