#!/usr/bin/env python3
"""Serve the folder that holds this repo with caching off, to try the walkthrough locally. The Realistic style and the
detailed builds load the object library from lib/ (a copy; sync-lib.sh refreshes it from ../finca-jabali-three).

    python3 serve-local.py [port]      (default 8650, then open http://localhost:8650/finca-jabali/)
"""
import functools, http.server, os, sys

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8650
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
print(f'Walkthrough: http://localhost:{port}/finca-jabali/')
http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(NoCache, directory=root)).serve_forever()
