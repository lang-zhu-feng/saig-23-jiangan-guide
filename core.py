import os,sys,sqlite3,json,io,csv,time,secrets,threading,hashlib,re,base64,traceback
from pathlib import Path
from datetime import datetime
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlparse,parse_qs,quote
from http.cookies import SimpleCookie
from settings import HOST, PORT, BASE, COOKIE, HERE, ROOT
from storage import db, init
os.chdir(HERE)
def require(x,m='输入不符合要求，请检查后重试'):
    if not x: raise ValueError(m)
def clean(x,n=40):
    require(isinstance(x,str) and 0<len(x.strip())<=n and '\0' not in x,'请填写完整信息并检查长度')
    return x.strip()
def uid(): return secrets.token_hex(8)
def digest(b):return hashlib.sha256(b).hexdigest()
def unpack(x): return json.loads(x)
def pack(x): return json.dumps(x,ensure_ascii=False)
def csvdata(rows):
    buf=io.StringIO(newline='')
    for row in rows:csv.writer(buf).writerow([("'" if re.match(r'^[\s]*[=\-+@]',str(v)) else '')+str(v) for v in row])
    return buf.getvalue().encode('utf-8-sig')
def file(b,t='image/png',n=''):return b,t,n
def serve(api):
    class Request(BaseHTTPRequestHandler):
        def log_message(self,*a):pass
        def do_GET(self):self.handle_api(False)
        def do_POST(self):self.handle_api(True)
        def handle_api(self,post):
            try:
                require(self.headers.get('Host') in (BASE[7:],'localhost:'+str(PORT)),'仅限本机访问')
                route=urlparse(self.path)
                cookies=SimpleCookie(self.headers.get('Cookie',''))
                sid=cookies[COOKIE].value if COOKIE in cookies else ''
                new=not re.fullmatch('[a-f0-9]{48}',sid)
                if new:sid=secrets.token_hex(24)
                if route.path=='/favicon.ico':result=file(b'','image/x-icon')
                elif route.path=='/':
                    result=file(Path('guide.html').read_bytes(),'text/html; charset=utf-8')
                elif route.path in ('/theme09.css','/ui.js','/guide.css','/guide.js','/desk.js','/walk08.js','/walk08.css'):
                    result=file(Path(route.path[1:]).read_bytes(),'text/css' if route.path.endswith('css') else 'text/javascript; charset=utf-8')
                else:
                    if post:
                        require(self.headers.get('Origin') in (None,BASE,'http://localhost:'+str(PORT)) and self.headers.get('X-App')=='23' and not new,'请在本机刷新页面后重试')
                        n=int(self.headers.get('Content-Length','0'))
                        require(0<n<=4096,'请求过大或内容为空')
                        args=unpack(self.rfile.read(n))
                        require(type(args)==dict)
                    else:args={k:v[0] for k,v in parse_qs(route.query).items()}
                    result=api(route.path,args,digest(sid.encode()),post)
                if route.path in ('/login','/logout'):
                    sid=result.pop('_sid')
                    new=True
                if not isinstance(result,tuple):result=file(pack(result).encode(),'application/json; charset=utf-8')
                status=200
            except PermissionError as e:
                result=file(pack({'error':str(e)}).encode(),'application/json; charset=utf-8')
                status=403
                new=False
            except Exception as e:
                if not isinstance(e,(KeyError,ValueError,TypeError,FileNotFoundError)):traceback.print_exc()
                result=file(pack({'error':str(e) if isinstance(e,ValueError) else '无法完成，请检查输入或刷新页面'}).encode(),'application/json; charset=utf-8')
                status=400
                new=False
            b,t,n=result
            self.send_response(status)
            if new:self.send_header('Set-Cookie',COOKIE+'='+sid+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800')
            if n:self.send_header('Content-Disposition',"attachment; filename*=UTF-8''"+quote(n))
            self.send_header('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; img-src 'self' data:; connect-src 'self' blob:")
            self.send_header('Permissions-Policy','geolocation=(self), microphone=(self)')
            self.send_header('Cache-Control','no-store')
            self.send_header('X-Content-Type-Options','nosniff')
            self.send_header('Referrer-Policy','no-referrer')
            self.send_header('Content-Length',str(len(b)))
            self.send_header('Content-Type',t)
            self.end_headers()
            try:self.wfile.write(b)
            except OSError:pass
    srv=ThreadingHTTPServer((HOST,PORT),Request)
    print(BASE,flush=True)
    if '--open' in sys.argv:
        import webbrowser
        webbrowser.open(BASE + ('/#desk' if '--desk' in sys.argv else '/'))
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()
