"""Read-only homework sources, local opt-in preference, and Shanghai schedule."""
import http.client
import json
import os
import re
import tempfile
import threading
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

SITE = 'https://zxztom.github.io/mechanics-solutions/class-homework.json'
UTC = timezone.utc
SHANGHAI = timezone(timedelta(hours=8), 'Asia/Shanghai')
MAX_FEED = 262_144
MAX_STATE = 1_000_000
AUTO_DELAYS = (300, 1200)
MANUAL_COOLDOWN = 30


def profile_path():
    local = os.environ.get('LOCALAPPDATA')
    return Path(local) / 'MechanicsClassReader' if local else None


def bridge_path():
    local = os.environ.get('LOCALAPPDATA')
    return Path(local) / 'CampusClassChecklist' / 'mechanics-homework.json' if local else None


def iso(value):
    if not isinstance(value, str) or len(value) > 80:
        raise ValueError('invalid timestamp')
    result = datetime.fromisoformat(value)
    if result.utcoffset() is None:
        raise ValueError('timestamp requires an offset')
    return result.astimezone(UTC)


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
    for key in ('due', 'note'):
        if key in value:
            item = value[key]
            if not isinstance(item, str) or len(item) > 1200:
                raise ValueError('invalid homework detail')
            if item.strip():
                clean[key] = item.strip()
    return clean


def identity(row):
    number = re.search(r'第\s*([0-9]{1,6})\s*次作业', row['title'])
    return ('number', int(number[1])) if number else ('title', row['title'])


def rank(row):
    kind, number = identity(row)
    return number if kind == 'number' else -1


def ordered(*groups, limit=151):
    rows = {}
    for group in groups:
        for row in group:
            rows.setdefault(identity(row), row)
    return sorted(rows.values(), key=rank, reverse=True)[:limit]


def feed(value):
    first = entry(value)
    history = value.get('history')
    if not isinstance(history, list) or len(history) > 150:
        raise ValueError('invalid homework archive')
    rows = ordered([first], (entry(item) for item in history))
    return {**rows[0], 'history': rows[1:]}


def feed_file(path, max_bytes):
    with path.open('rb') as handle:
        data = handle.read(max_bytes + 1)
    return decode(data, max_bytes)


def decode(data, max_bytes):
    if len(data) > max_bytes:
        raise ValueError('homework file too large')
    value = json.loads(data.decode('utf-8-sig'))
    if not isinstance(value, dict):
        raise ValueError('invalid homework document')
    return value


def read_bridge(path):
    try:
        value = feed_file(path, MAX_FEED) if path is not None else None
        if value is None:
            return None, None, 'missing'
        if type(value.get('schemaVersion')) is not int or value.get('schemaVersion') != 1:
            raise ValueError('unsupported bridge schema')
        return feed(value), iso(value.get('checkedAt')), 'ready'
    except FileNotFoundError:
        return None, None, 'missing'
    except (OSError, ValueError, TypeError, OverflowError, RecursionError):
        return None, None, 'unreadable'


def scheduled_slot(now):
    local = now.astimezone(SHANGHAI)
    for offset in range(7):
        day = (local - timedelta(days=offset)).replace(hour=0, minute=30, second=0, microsecond=0)
        if day.weekday() in (0, 4) and day <= local:
            return day.date().isoformat()
    raise AssertionError('no weekly publication slot')


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def fetch_public():
    # Not a browser request. No cookies, proxy credentials, account data, or redirects.
    opener = build_opener(ProxyHandler({}), NoRedirect())
    query = Request(SITE, headers={'Accept': 'application/json', 'Cache-Control': 'no-cache',
                                  'User-Agent': 'MechanicsClassReader/1.1'}, method='GET')
    with opener.open(query, timeout=8) as response:
        if response.status != 200 or response.geturl() != SITE:
            raise HTTPError(SITE, response.status, 'Unexpected public response', response.headers, None)
        if response.headers.get_content_type() != 'application/json':
            raise ValueError('expected a JSON response')
        raw = response.read(MAX_FEED + 1)
        revised = None
        try:
            revised = parsedate_to_datetime(response.headers['Last-Modified'])
            if revised.utcoffset() is None:
                revised = None
            else:
                revised = revised.astimezone(UTC)
        except (TypeError, ValueError, OverflowError):
            pass
    return feed(decode(raw, MAX_FEED)), revised


def rows(snapshot):
    if snapshot is None:
        return []
    return [entry(snapshot), *snapshot['history']]


def merge_site(previous, previous_revision, incoming, incoming_revision, bundled):
    """Newer issue wins; an older snapshot can supply only missing history."""
    old_baseline = previous if previous is not None and rank(previous) >= rank(bundled) else bundled
    older_revision = (previous is not None and rank(incoming) == rank(previous)
                      and previous_revision is not None and incoming_revision is not None
                      and incoming_revision < previous_revision)
    stale = rank(incoming) < rank(old_baseline) or older_revision
    if stale and previous is None:
        return incoming, incoming_revision, 'older'
    preferred, secondary = (previous, incoming) if stale else (incoming, previous)
    result = ordered(rows(preferred), rows(secondary))
    revision = previous_revision if stale else incoming_revision
    if not stale and previous is not None and rank(previous) == rank(incoming) and revision is None:
        revision = previous_revision
    snapshot = {**result[0], 'history': result[1:]}
    return snapshot, revision, 'older' if stale else ('unchanged' if snapshot == previous else 'ok')


def initial():
    return {'version': 1, 'enabled': False, 'site': None, 'siteRevision': None,
            'lastSuccess': None, 'lastAttempt': None, 'covered': None, 'slot': None,
            'attempts': 0, 'outcome': 'idle'}


class HomeworkService:
    def __init__(self, publication, storage, bridge, *, now=None, remote=None):
        self.publication = feed(publication)
        self.storage = storage
        self.bridge = bridge
        self.now = now or (lambda: datetime.now(UTC))
        self.remote = remote or fetch_public
        self.lock = threading.RLock()
        self.wake = threading.Event()
        self.stopping = threading.Event()
        self.worker = None
        self.busy = False
        self.manual = False
        self.generation = 0
        self.disk_problem = False
        self.state = self._load()

    def _load(self):
        default = initial()
        try:
            if self.storage is None:
                return default
            state = feed_file(self.storage, MAX_STATE)
            if type(state.get('version')) is not int or state['version'] != 1 or type(state.get('enabled')) is not bool:
                raise ValueError('unknown settings')
            default['enabled'] = state['enabled']
            if state.get('site') is not None:
                default['site'] = feed(state['site'])
            for key in ('siteRevision', 'lastSuccess', 'lastAttempt'):
                if state.get(key) is not None:
                    default[key] = iso(state[key]).isoformat()
            for key in ('covered', 'slot'):
                if state.get(key) is not None:
                    datetime.strptime(state[key], '%Y-%m-%d')
                    default[key] = state[key]
            if type(state.get('attempts')) is not int or not 0 <= state['attempts'] <= 3:
                raise ValueError('invalid retry state')
            default['attempts'] = state['attempts']
            if state.get('outcome') in ('idle', 'ok', 'unchanged', 'older', 'network', 'invalid'):
                default['outcome'] = state['outcome']
            return default
        except FileNotFoundError:
            return initial()
        except (OSError, ValueError, TypeError, OverflowError, RecursionError):
            self.disk_problem = True
            return initial()

    def _commit(self, state):
        if self.storage is None:
            self.disk_problem = True
            raise OSError('unavailable storage')
        temp = None
        try:
            self.storage.parent.mkdir(parents=True, exist_ok=True)
            payload = json.dumps(state, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
            if len(payload) > MAX_STATE and state['site'] is not None:
                site = state['site']
                # Bound the retained archive if several individually valid feeds accumulate.
                for keep in range(len(site['history'])-1, -1, -1):
                    trimmed = {**state, 'site': {**site, 'history': site['history'][:keep]}}
                    payload = json.dumps(trimmed, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
                    if len(payload) <= MAX_STATE:
                        state = trimmed
                        break
            if len(payload) > MAX_STATE:
                raise OSError('homework cache exceeds local size cap')
            with tempfile.NamedTemporaryFile('wb', dir=self.storage.parent,
                                             prefix='.reader-', suffix='.tmp', delete=False) as file:
                temp = Path(file.name)
                file.write(payload)
            os.replace(temp, self.storage)
            self.state = state
            self.disk_problem = False
        except OSError:
            self.disk_problem = True
            raise
        finally:
            if temp is not None:
                try:
                    temp.unlink(missing_ok=True)
                except OSError:
                    pass

    def set_enabled(self, enabled):
        with self.lock:
            if self.state['enabled'] != enabled:
                state = {**self.state, 'enabled': enabled}
                if enabled:
                    state.update(covered=None, slot=None, attempts=0, outcome='idle')
                try:
                    self._commit(state)
                except OSError:
                    if not enabled:
                        self.state = state
                        self.generation += 1
                        self.manual = False
                    raise
                self.generation += 1
                self.manual = False
            self.wake.set()

    def _wait_seconds(self, now, seconds):
        value = self.state['lastAttempt']
        if not value:
            return 0
        delta = (now - iso(value)).total_seconds()
        # A backward system clock adjustment should not block the feature for days.
        return max(0, seconds - delta) if delta >= 0 else 0

    def request_sync(self):
        with self.lock:
            if not self.state['enabled']:
                return 'disabled'
            if self.busy or self.manual:
                return 'running'
            if self.state['outcome'] != 'idle' and self._wait_seconds(self.now(), MANUAL_COOLDOWN):
                return 'cooldown'
            self.manual = True
            self.wake.set()
            return 'queued'

    def pump(self):
        """At most one read at a time, with three automatic tries per due slot."""
        with self.lock:
            if self.stopping.is_set() or self.busy or not self.state['enabled']:
                return False
            now = self.now()
            slot = scheduled_slot(now)
            tries = self.state['attempts'] if self.state['slot'] == slot else 0
            if not self.manual:
                if self.state['covered'] is not None and slot <= self.state['covered']:
                    return False
                if tries >= 3 or (tries and self._wait_seconds(now, AUTO_DELAYS[tries-1])):
                    return False
            self.manual = False
            try:
                self._commit({**self.state, 'slot': slot, 'attempts': min(tries + 1, 3),
                              'lastAttempt': now.astimezone(UTC).isoformat()})
            except OSError:
                return False
            self.busy = True
            generation = self.generation
        received, revision = None, None
        try:
            received, revision = self.remote()
            received = feed(received)
            outcome = 'ok'
        except (OSError, http.client.HTTPException):
            received = None
            outcome = 'network'
        except (ValueError, TypeError, OverflowError, RecursionError):
            received = None
            outcome = 'invalid'
        with self.lock:
            self.busy = False
            if generation != self.generation or not self.state['enabled'] or self.stopping.is_set():
                self.wake.set()
                return True
            state = self.state
            if received is not None:
                previous = iso(state['siteRevision']) if state['siteRevision'] else None
                snapshot, changed, outcome = merge_site(state['site'], previous, received, revision,
                                                         self.publication)
                covered = max(slot, state['covered'] or slot)
                state = {**state, 'site': snapshot, 'siteRevision': changed.isoformat() if changed else None,
                         'covered': covered, 'lastSuccess': self.now().astimezone(UTC).isoformat()}
            try:
                self._commit({**state, 'outcome': outcome})
            except OSError:
                pass
        return True

    def _run(self):
        while not self.stopping.is_set():
            self.wake.wait(25)
            self.wake.clear()
            self.pump()

    def start(self):
        self.wake.set()
        self.worker = threading.Thread(target=self._run, name='public-homework', daemon=True)
        self.worker.start()

    def stop(self):
        self.stopping.set()
        self.wake.set()

    def view(self):
        local, checked, bridge_state = read_bridge(self.bridge)
        with self.lock:
            state = self.state
            site = state['site'] if state['enabled'] else None
            source_rows = [('checklist', local), ('website', site), ('release', self.publication)]
            source, current = max(((name, value) for name, value in source_rows if value is not None),
                                  key=lambda pair: rank(pair[1]))
            history = ordered([entry(current)], *(rows(value) for _, value in source_rows))[1:]
            status = 'off'
            if state['enabled']:
                if self.busy or self.manual:
                    status = 'syncing'
                elif self.disk_problem:
                    status = 'storage'
                elif state['outcome'] == 'idle':
                    status = 'pending'
                else:
                    status = state['outcome']
            return {**entry(current), 'history': history, 'source': source, 'bridgeState': bridge_state,
                    'bridgeCheckedAt': checked.isoformat() if checked else None,
                    'site': {'enabled': state['enabled'], 'status': status,
                             'lastSuccess': state['lastSuccess'] if state['enabled'] else None,
                             'autoPaused': bool(state['enabled'] and state['outcome'] in ('network', 'invalid')
                                                and state['attempts'] >= 3 and state['covered'] != state['slot'])}}
