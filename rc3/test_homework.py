from collections import deque
from datetime import datetime, timedelta
from pathlib import Path
import json
import tempfile
import threading
import unittest

from homework_service import HomeworkService, decode, identity, scheduled_slot


def stamp(text):
    return datetime.fromisoformat(text+'+08:00')


def row(n, q='1-1', dated='12.07'):
    return {'title': f'第{n}次作业（{dated}）', 'questions': [q]}


def doc(n, q='1-1', *history):
    return {**row(n, q), 'history': list(history)}


class ServiceTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='class-sync-')
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.clock = stamp('2026-12-07T00:20:00')
        self.responses = deque()
        self.calls = 0
        self.store = self.root/'reader'/'state.json'
        self.bridge = self.root/'bridge.json'
        self.service = self.make_service()

    def make_service(self):
        return HomeworkService(doc(16, '7-1', row(15), row(1)), self.store, self.bridge,
                               now=lambda: self.clock, remote=self.next_response)

    def next_response(self):
        self.calls += 1
        item = self.responses.popleft()
        if isinstance(item, Exception):
            raise item
        if isinstance(item, bytes):
            return decode(item, 2000), None
        return item

    def write_bridge(self, n, q, *older):
        self.bridge.write_text(json.dumps({**doc(n,q,*older), 'schemaVersion':1,
                                           'checkedAt':self.clock.isoformat()}), encoding='utf-8-sig')

    def assert_current(self, n, q, origin):
        v = self.service.view()
        self.assertEqual(identity(v), ('number', n))
        self.assertEqual(v['source'], origin)
        self.assertEqual(v['questions'], [q])
        return v

    def test_cutoff_uses_shanghai_not_host_or_utc(self):
        self.assertEqual(scheduled_slot(stamp('2026-12-07T00:29:59')), '2026-12-04')
        self.assertEqual(scheduled_slot(datetime.fromisoformat('2026-12-06T16:30:00+00:00')), '2026-12-07')
        self.assertEqual(scheduled_slot(stamp('2026-12-11T00:29:59')), '2026-12-07')
        self.assertEqual(scheduled_slot(stamp('2026-12-11T00:30:00')), '2026-12-11')
        self.assertEqual(scheduled_slot(stamp('2026-12-13T13:00:00')), '2026-12-11')

    def test_default_off_and_only_local_bridge(self):
        self.assertFalse(self.service.pump())
        self.assertEqual(self.calls,0)
        self.assertEqual(self.service.request_sync(),'disabled')
        self.assertFalse(self.store.exists())
        self.assert_current(16,'7-1','release')
        self.write_bridge(17,'7-2',row(15,'7-4'))
        v=self.assert_current(17,'7-2','checklist')
        self.assertEqual(len(v['history']),3)
        self.assertIsNotNone(v['bridgeCheckedAt'])
        self.assertFalse(self.service.pump())
        self.assertEqual(self.calls,0)
        self.bridge.write_text('invalid!', encoding='utf-8')
        self.assertEqual(self.assert_current(16,'7-1','release')['bridgeState'],'unreadable')

    def test_enable_first_deadlines_catch_up_and_manual(self):
        self.responses.extend([(doc(16,'7-1'),None),(doc(17,'7-2'),None),
                               (doc(18,'7-3'),None),(doc(18,'7-4'),None)])
        self.service.set_enabled(True)
        self.assertTrue(self.service.pump())
        self.assert_current(16,'7-1','website')
        self.assertFalse(self.service.pump())
        self.assertEqual(self.service.request_sync(),'cooldown')
        self.clock=stamp('2026-12-07T00:29:59')
        self.assertFalse(self.service.pump())
        self.clock=stamp('2026-12-07T00:30:00')
        self.assertTrue(self.service.pump())
        self.assert_current(17,'7-2','website')
        self.clock=stamp('2026-12-11T11:20:00')
        self.service=self.make_service()
        self.assertTrue(self.service.view()['site']['enabled'])
        self.assertTrue(self.service.pump())
        self.assert_current(18,'7-3','website')
        self.assertFalse(self.service.pump())
        self.clock+=timedelta(seconds=31)
        self.assertEqual(self.service.request_sync(),'queued')
        self.assertTrue(self.service.pump())
        self.assert_current(18,'7-4','website')
        self.assertEqual(self.calls,4)

    def test_stale_response_corrections_merge_and_hide_site_when_disabled(self):
        older=stamp('2026-12-06T15:20:00')
        newer=stamp('2026-12-07T12:30:00')
        self.responses.extend([
            (doc(18,'7-2',row(15,'7-9'),row(12),row(12,'9-1')),newer),
            (doc(17,'7-3',row(15,'8-1'),row(11)),newer),
            (doc(18,'9-9',row(15,'8-1')),older),
            (doc(18,'7-4',row(15,'7-8')),newer+timedelta(minutes=1)),
        ])
        self.service.set_enabled(True)
        self.assertTrue(self.service.pump())
        self.assert_current(18,'7-2','website')
        for expected in ['older','older','ok']:
            self.clock+=timedelta(seconds=31)
            self.assertEqual(self.service.request_sync(),'queued')
            self.assertTrue(self.service.pump())
            self.assertEqual(self.service.view()['site']['status'],expected)
        v=self.assert_current(18,'7-4','website')
        self.assertEqual([identity(x)[1] for x in v['history']],[17,16,15,12,11,1])
        self.assertEqual(v['history'][2]['questions'],['7-8'])
        self.write_bridge(18,'7-5')
        self.assert_current(18,'7-5','checklist')
        self.write_bridge(19,'7-6')
        self.assert_current(19,'7-6','checklist')
        self.service.set_enabled(False)
        self.service=self.make_service()
        self.assertFalse(self.service.pump())
        v=self.assert_current(19,'7-6','checklist')
        self.assertEqual([identity(x)[1] for x in v['history']],[16,15,1])
        self.assertIsNone(v['site']['lastSuccess'])
        self.bridge.unlink()
        self.assert_current(16,'7-1','release')
        self.assertEqual(self.calls,4)

    def test_network_bad_json_preserve_and_rate_limit(self):
        self.responses.extend([(doc(17,'7-2'),None),OSError('offline'),b'{"unclosed"',
                               ({'title':'bad','questions':['1-1']},None),(doc(18,'7-3'),None)])
        self.service.set_enabled(True)
        self.assertTrue(self.service.pump())
        success=self.service.view()['site']['lastSuccess']
        self.clock=stamp('2026-12-07T00:30:00')
        self.assertTrue(self.service.pump())
        self.assertEqual(self.service.view()['site']['status'],'network')
        self.assertFalse(self.service.pump())
        self.clock+=timedelta(minutes=5)
        self.assertTrue(self.service.pump())
        self.assertEqual(self.service.view()['site']['status'],'invalid')
        self.clock+=timedelta(minutes=20)
        self.assertTrue(self.service.pump())
        self.assertEqual(self.service.view()['site']['status'],'invalid')
        self.service=self.make_service()
        v=self.assert_current(17,'7-2','website')
        self.assertEqual(datetime.fromisoformat(v['site']['lastSuccess']),datetime.fromisoformat(success))
        self.assertTrue(v['site']['autoPaused'])
        self.clock+=timedelta(hours=2)
        self.assertFalse(self.service.pump())
        self.assertEqual(self.calls,4)
        self.assertEqual(self.service.request_sync(),'queued')
        self.assertTrue(self.service.pump())
        self.assert_current(18,'7-3','website')

    def test_disable_drops_in_flight_response(self):
        started, finish=threading.Event(),threading.Event()
        def slow():
            started.set()
            self.assertTrue(finish.wait(2))
            return doc(25,'7-2'),None
        self.service.remote=slow
        self.service.set_enabled(True)
        t=threading.Thread(target=self.service.pump)
        t.start()
        self.assertTrue(started.wait(2))
        self.service.set_enabled(False)
        finish.set()
        t.join(2)
        self.assertFalse(t.is_alive())
        self.assert_current(16,'7-1','release')
        self.assertIsNone(json.loads(self.store.read_bytes())['site'])
        self.assertFalse(self.service.pump())


if __name__=='__main__':
    unittest.main(verbosity=2)
