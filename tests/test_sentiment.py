"""Isolated HTTP tests for AI sentiment analysis. Gemini transport is mocked."""
from contextlib import ExitStack
import http.client
import io
import json
import os
import tempfile
import threading
import time
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch

import server


class SentimentTests(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        tmp = stack.enter_context(tempfile.TemporaryDirectory())
        stack.enter_context(patch.object(server, 'DB', Path(tmp) / 'test.sqlite3'))
        stack.enter_context(patch.object(server, 'AUTH', None))
        session = server.Session({'id': 'demo'}, 'Northstar Studio', '', time.monotonic() + 120)
        stack.enter_context(patch.object(server, 'SESSIONS', {'demo': session}))
        stack.enter_context(patch.dict(os.environ, GEMINI_API_KEY='mock-secret-key', GEMINI_MODEL='gemini-3.5-flash-lite'))
        self.provider = stack.enter_context(patch.object(server.urllib.request, 'urlopen'))
        server.init()
        self.http = server.ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        self.addCleanup(self.http.server_close)
        self.addCleanup(self.http.shutdown)

    def post(self, path='/api/tickets/1/ai-sentiment', expected=200, session='demo'):
        client = http.client.HTTPConnection(*self.http.server_address, timeout=5)
        headers = {'Content-Type': 'application/json'}
        if session:
            headers['Cookie'] = 'deskora_session=' + session
        client.request('POST', path, json.dumps({}), headers)
        response = client.getresponse()
        raw = response.read()
        data = json.loads(raw)
        client.close()
        self.assertEqual(response.status, expected, data)
        self.assertNotIn('mock-secret-key', raw.decode('utf-8'))
        return data

    def respond(self, result):
        part = {'text': json.dumps(result)}
        payload = {'candidates': [{'content': {'parts': [part]}}]}
        self.provider.return_value = io.BytesIO(json.dumps(payload).encode())

    def test_valid_sentiments_and_normalization(self):
        cases = [
            ('angry', 'Angry', 'Customer is frustrated about a cracked case.\nNeeds urgent replacement.'),
            ('neutral', ' neutral ', 'Customer is asking a routine billing question.'),
            ('happy', 'HAPPY', 'Customer thanked the team for fast delivery.'),
        ]
        for expected_sentiment, raw_sentiment, raw_reason in cases:
            with self.subTest(expected_sentiment=expected_sentiment):
                self.respond({'sentiment': raw_sentiment, 'reason': raw_reason})
                data = self.post('/api/tickets/1/ai-sentiment', 200)
                self.assertEqual(data['sentiment'], expected_sentiment)
                self.assertEqual(data['reason'], ' '.join(raw_reason.split()))
                self.assertNotIn('\n', data['reason'])
                request = self.provider.call_args.args[0]
                self.assertEqual(self.provider.call_args.kwargs['timeout'], 15)
                payload = json.loads(request.data)
                self.assertEqual(payload['generationConfig']['responseJsonSchema'], server.AI_SENTIMENT_SCHEMA)
                prompt = payload['contents'][0]['parts'][0]['text']
                self.assertIn('Order arrived damaged', prompt)
                self.assertIn('cracked case', prompt)
        # Works on resolved tickets too (read-only) and never writes messages.
        with server.connect() as db:
            db.execute("UPDATE tickets SET status='resolved' WHERE id=1")
            before_count = db.execute('SELECT count(*) FROM messages').fetchone()[0]
        self.respond({'sentiment': 'neutral', 'reason': 'Issue was handled calmly.'})
        data = self.post('/api/tickets/1/ai-sentiment', 200)
        self.assertEqual(data['sentiment'], 'neutral')
        with server.connect() as db:
            self.assertEqual(db.execute('SELECT count(*) FROM messages').fetchone()[0], before_count)

    def test_auth_validation_and_company_scope(self):
        self.post('/api/tickets/1/ai-sentiment', 401, session='')
        for bad_path in ('/api/tickets/0/ai-sentiment', '/api/tickets/abc/ai-sentiment', '/api/tickets/-5/ai-sentiment'):
            self.post(bad_path, 400)
        self.post('/api/tickets/9999/ai-sentiment', 404)
        with server.connect() as db:
            db.execute("UPDATE tickets SET company='Other Company' WHERE id=1")
        self.post('/api/tickets/1/ai-sentiment', 404)
        self.provider.assert_not_called()

    def test_missing_key_and_env_fallback(self):
        os.environ['GEMINI_API_KEY'] = ''
        err = self.post('/api/tickets/1/ai-sentiment', 503)
        self.assertIn('error', err)
        self.provider.assert_not_called()

        root = server.DB.parent
        (root / '.env').write_text('GEMINI_API_KEY=env-only-secret\n', encoding='utf-8')
        with patch.object(server, 'ROOT', root):
            del os.environ['GEMINI_API_KEY']
            self.respond({'sentiment': 'happy', 'reason': 'Positive tone.'})
            data = self.post('/api/tickets/1/ai-sentiment', 200)
            self.assertEqual(data['sentiment'], 'happy')
            self.assertEqual(self.provider.call_args.args[0].headers.get('X-goog-api-key'), 'env-only-secret')

    def test_provider_errors_and_invalid_outputs(self):
        for bad in (
            {},
            None,
            {'sentiment': 'frustrated', 'reason': 'Not allowed value.'},
            {'sentiment': 'angry', 'reason': '   '},
            {'sentiment': 'happy', 'reason': 'x' * 241},
            {'sentiment': 123, 'reason': 'Bad type'},
        ):
            self.respond(bad)
            data = self.post('/api/tickets/1/ai-sentiment', 502)
            self.assertIn('error', data)

        self.provider.side_effect = TimeoutError()
        data = self.post('/api/tickets/1/ai-sentiment', 504)
        self.assertIn('error', data)

        self.provider.side_effect = urllib.error.HTTPError('https://example.test', 401, 'Unauthorized', {}, None)
        data = self.post('/api/tickets/1/ai-sentiment', 502)
        self.assertIn('error', data)

        before_503 = self.provider.call_count
        self.provider.side_effect = urllib.error.HTTPError('https://example.test', 503, 'Unavailable', {}, None)
        data = self.post('/api/tickets/1/ai-sentiment', 503)
        self.assertEqual(self.provider.call_count - before_503, 1)
        self.assertIn('error', data)
