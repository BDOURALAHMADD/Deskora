"""Local HTTP tests. Only Gemini's HTTP transport is mocked."""
import http.client
import io
import json
import os
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import server


class ToneTests(unittest.TestCase):
    def setUp(self):
        tmp = self.enterContext(tempfile.TemporaryDirectory(ignore_cleanup_errors=True))
        self.enterContext(patch.object(server, 'DB', Path(tmp)/'test.sqlite3'))
        self.enterContext(patch.object(server, 'AUTH', None))  # Seed the demo inbox even with local Supabase settings.
        session = server.Session({'id': 'demo'}, 'Northstar Studio', '', time.monotonic()+120)
        self.enterContext(patch.object(server, 'SESSIONS', {'demo': session}))
        self.enterContext(patch.dict(os.environ, GEMINI_API_KEY='mock', GEMINI_MODEL='test-model'))
        self.provider = self.enterContext(patch.object(server.urllib.request, 'urlopen'))
        server.init()
        self.http = server.ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        self.addCleanup(self.http.server_close)
        self.addCleanup(self.http.shutdown)

    def post(self, body, expected=200, session='demo', route='tone-check'):
        client = http.client.HTTPConnection(*self.http.server_address, timeout=5)
        client.request('POST', '/api/tickets/1/'+route, json.dumps({'body': body}),
                       {'Cookie': 'deskora_session='+session})
        response = client.getresponse()
        data = json.loads(response.read())
        client.close()
        self.assertEqual(response.status, expected, data)
        return data

    def respond(self, result):
        part = {'text': json.dumps(result)}
        payload = {'candidates': [{'content': {'parts': [part]}}]}
        self.provider.return_value = io.BytesIO(json.dumps(payload).encode())

    def test_drafts(self):
        cases = [
            ('Thank you for waiting. Your order shipped.', 'Professional', ''),
            ('Read the invoice, idiot!', 'Unprofessional', 'Please review the invoice.'),
            ('Send the receipt.', 'Needs Improvement', 'Could you please send the receipt?'),
            ('The request is pending. '*320+'Reference 987.', 'Professional', ''),
            ('أرسل رقم الطلب الآن.', 'Needs Improvement', 'يرجى إرسال رقم الطلب الآن.'),
            ('Faturayı oku!', 'Needs Improvement', 'Lütfen faturayı okuyun.'),
        ]
        for draft, tone, revision in cases:
            with self.subTest(tone=tone, length=len(draft)):
                result = dict(tone=tone, explanation='Mock explanation.', improved_reply=revision)
                self.respond(result)
                self.assertEqual(self.post(draft), result)
                request = self.provider.call_args.args[0]
                self.assertIn('/test-model:', request.full_url)
                payload = json.loads(request.data)
                self.assertEqual(payload['generationConfig']['responseJsonSchema'], server.TONE_SCHEMA)
                prompt = payload['contents'][0]['parts'][0]['text']
                self.assertEqual(json.loads(prompt.split('Draft JSON:\n')[1]), draft)
        with server.connect() as db:
            self.assertEqual(db.execute('SELECT count(*) FROM messages').fetchone()[0], 4)

    def test_local_config_is_private(self):
        root = server.DB.parent
        (root/'.env').write_text('GEMINI_API_KEY=local-test-value\n', encoding='utf-8')
        with patch.object(server, 'ROOT', root):
            self.assertEqual(server.gemini_config()[0], 'mock')
            del os.environ['GEMINI_API_KEY']
            self.assertEqual(server.gemini_config()[0], 'local-test-value')
            for method in ('GET', 'HEAD'):
                client = http.client.HTTPConnection(*self.http.server_address, timeout=5)
                client.request(method, '/.env')
                response = client.getresponse()
                self.assertEqual(response.status, 404)
                response.read()
                client.close()

    def test_guards(self):
        self.post('Hello', 401, session='')
        for body in ('  ', None, 42, 'x'*8001):
            self.post(body, 400)
        os.environ['GEMINI_API_KEY'] = ''
        self.post('Hello', 503)
        with server.connect() as db:
            db.execute("UPDATE tickets SET status='resolved' WHERE id=1")
        self.post('Hello', 409)
        with server.connect() as db:
            db.execute("UPDATE tickets SET company='Other' WHERE id=1")
        self.post('Hello', 404)
        self.provider.assert_not_called()

    def test_provider_errors(self):
        for result in ({}, None, dict(tone='Bad', explanation='Bad', improved_reply=''),
                       dict(tone='Unprofessional', explanation='Rude', improved_reply=''),
                       dict(tone='Needs Improvement', explanation='Abrupt', improved_reply='Wait 5 days.')):
            self.respond(result)
            self.post('Wait 2 days.', 502)
        self.provider.side_effect = TimeoutError()
        self.post('Hello', 504)

    def test_suggestion_contract(self):
        result = dict(suggested_reply='Hello', language='English', tone='calm', agent_note='Greeting')
        self.respond(result)
        self.assertEqual(self.post('', route='ai-suggestion'), {'suggestion': result})
