import http.server, os, sys, re
D=sys.argv[1]
class H(http.server.BaseHTTPRequestHandler):
    def c(s): s.send_header('Access-Control-Allow-Origin','http://localhost:8123'); s.send_header('Access-Control-Allow-Headers','*')
    def do_OPTIONS(s): s.send_response(204); s.c(); s.end_headers()
    def do_POST(s):
        n=s.path.strip('/')
        if not re.fullmatch(r'[\w-]+\.(jpg|wav)',n): s.send_response(400); s.end_headers(); return
        open(os.path.join(D,n),'wb').write(s.rfile.read(int(s.headers['Content-Length']))); s.send_response(200); s.c(); s.send_header('Content-Length','0'); s.end_headers()
    def log_message(s,*a): pass
http.server.ThreadingHTTPServer(('127.0.0.1',8124),H).serve_forever()
