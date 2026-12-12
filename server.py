"""Deskora local demo application. Run with: python server.py"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json, sqlite3, secrets, hashlib, hmac, time, re, os

ROOT=Path(__file__).resolve().parent; DB=Path(os.environ.get('DESKORA_DB_PATH',ROOT/"deskora.sqlite3"))
SESSIONS={}
DEMO_EMAIL='admin@deskora.local'; DEMO_PASSWORD='Deskora2026!'

def connect():
    db=sqlite3.connect(DB); db.row_factory=sqlite3.Row; db.execute('PRAGMA foreign_keys=ON'); return db
def digest(password, salt=None):
    salt=salt or secrets.token_hex(16)
    return salt,hashlib.pbkdf2_hmac('sha256',password.encode(),salt.encode(),180000).hex()
def init():
    with connect() as d:
        d.executescript('''CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,company TEXT NOT NULL,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,password_salt TEXT NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'admin');
        CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY,company TEXT NOT NULL,name TEXT NOT NULL,email TEXT NOT NULL,UNIQUE(company,email));
        CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY,company TEXT NOT NULL,customer_id INTEGER NOT NULL,subject TEXT NOT NULL,channel TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open',priority TEXT NOT NULL DEFAULT 'Normal',updated_at TEXT NOT NULL,FOREIGN KEY(customer_id) REFERENCES customers(id));
        CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,ticket_id INTEGER NOT NULL,sender TEXT NOT NULL,body TEXT NOT NULL,created_at TEXT NOT NULL,FOREIGN KEY(ticket_id) REFERENCES tickets(id));
        CREATE TABLE IF NOT EXISTS trials(id INTEGER PRIMARY KEY,company TEXT NOT NULL,plan TEXT NOT NULL,created_at TEXT NOT NULL);''')
        # Seed a documented demo account and sample inbox without overwriting an existing database.
        salt,pw=digest(DEMO_PASSWORD)
        d.execute('INSERT OR IGNORE INTO users(company,name,email,password_salt,password_hash,role) VALUES(?,?,?,?,?,?)',('Northstar Studio','Ahmed Abazaid',DEMO_EMAIL,salt,pw,'admin'))
        if d.execute('SELECT count(*) FROM tickets WHERE company=?',('Northstar Studio',)).fetchone()[0]==0:
            now=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())
            samples=[('Maya Chen','maya@example.com','Order arrived damaged','WhatsApp','The package arrived with a cracked case. Could you help?'),('Omar Haddad','omar@example.com','Question about my invoice','Email','Can you explain the additional charge on my latest invoice?'),('Sofia Laurent','sofia@example.com','Can I change my delivery address?','Email','I moved this week. Is it possible to update the address?'),('Liam Brooks','liam@example.com','App sign-in issue','WhatsApp','I cannot sign in after resetting my password.')]
            for name,email,subject,channel,body in samples:
                d.execute('INSERT OR IGNORE INTO customers(company,name,email) VALUES(?,?,?)',('Northstar Studio',name,email)); cid=d.execute('SELECT id FROM customers WHERE company=? AND email=?',('Northstar Studio',email)).fetchone()['id']
                tid=d.execute('INSERT INTO tickets(company,customer_id,subject,channel,status,updated_at) VALUES(?,?,?,?,?,?)',('Northstar Studio',cid,subject,channel,'open',now)).lastrowid
                d.execute('INSERT INTO messages(ticket_id,sender,body,created_at) VALUES(?,?,?,?)',(tid,'customer',body,now))

def ticket_obj(d,row):
    c=d.execute('SELECT name,email FROM customers WHERE id=?',(row['customer_id'],)).fetchone(); ms=d.execute('SELECT sender,body,created_at FROM messages WHERE ticket_id=? ORDER BY id',(row['id'],)).fetchall()
    return {'id':row['id'],'customer':c['name'],'email':c['email'],'subject':row['subject'],'channel':row['channel'],'status':row['status'],'priority':row['priority'],'updated_at':row['updated_at'],'last_message':ms[-1]['body'] if ms else '', 'last_sender':ms[-1]['sender'] if ms else '', 'messages':[dict(m) for m in ms]}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw): super().__init__(*a,directory=str(ROOT),**kw)
    def log_message(self,*a): pass
    def send(self,status,obj,cookie=None):
        b=json.dumps(obj).encode(); self.send_response(status); self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Content-Length',str(len(b))); self.send_header('Cache-Control','no-store')
        if cookie is not None:self.send_header('Set-Cookie',cookie)
        self.end_headers(); self.wfile.write(b)
    def body(self):
        n=int(self.headers.get('Content-Length','0')); return json.loads(self.rfile.read(n) or b'{}')
    def actor(self):
        token=next((p.split('=',1)[1] for p in self.headers.get('Cookie','').split('; ') if p.startswith('deskora_session=')),None)
        uid=SESSIONS.get(token)
        if not uid:return None
        with connect() as d:
            row=d.execute('SELECT id,company,name,email,role FROM users WHERE id=?',(uid,)).fetchone()
            return dict(row) if row else None
    def do_GET(self):
        if self.path.startswith('/api/health'):return self.send(200,{'ok':True,'storage':'sqlite'})
        if self.path.startswith('/api/me'):
            u=self.actor(); return self.send(200,{'user':u} if u else {'user':None})
        if self.path.startswith('/api/tickets'):
            u=self.actor()
            if not u:return self.send(401,{'error':'Please sign in to open your workspace.'})
            with connect() as d:
                rows=d.execute('SELECT * FROM tickets WHERE company=? ORDER BY updated_at DESC,id DESC',(u['company'],)).fetchall(); return self.send(200,{'tickets':[ticket_obj(d,r) for r in rows]})
        if self.path=='/':self.path='/index.html'
        if self.path.startswith('/workspace'):
            if not self.actor():self.send_response(302);self.send_header('Location','/login.html?next=%2Fworkspace.html');self.end_headers();return
        return super().do_GET()
    def do_POST(self):
        try:data=self.body()
        except Exception:return self.send(400,{'error':'Invalid JSON body'})
        path=self.path.split('?',1)[0]
        if path=='/api/signup':
            name=str(data.get('name','')).strip();company=str(data.get('company','')).strip();email=str(data.get('email','')).strip().lower();password=str(data.get('password',''))
            if not name or not company or not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',email) or len(password)<8:return self.send(400,{'error':'Enter your name, company, valid email, and a password with at least 8 characters.'})
            salt,pw=digest(password)
            try:
                with connect() as d:uid=d.execute('INSERT INTO users(company,name,email,password_salt,password_hash,role) VALUES(?,?,?,?,?,?)',(company,name,email,salt,pw,'admin')).lastrowid
            except sqlite3.IntegrityError:return self.send(409,{'error':'An account already exists for this email.'})
            token=secrets.token_urlsafe(32);SESSIONS[token]=uid
            return self.send(201,{'user':{'name':name,'company':company,'email':email,'role':'admin'}},f'deskora_session={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800')
        if path=='/api/login':
            email=str(data.get('email','')).strip().lower(); password=str(data.get('password',''))
            with connect() as d:row=d.execute('SELECT * FROM users WHERE email=?',(email,)).fetchone()
            if not row or not hmac.compare_digest(digest(password,row['password_salt'])[1],row['password_hash']):return self.send(401,{'error':'Email or password is incorrect.'})
            token=secrets.token_urlsafe(32);SESSIONS[token]=row['id']
            return self.send(200,{'user':{'name':row['name'],'company':row['company'],'email':row['email'],'role':row['role']}},f'deskora_session={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800')
        if path=='/api/logout':
            token=next((p.split('=',1)[1] for p in self.headers.get('Cookie','').split('; ') if p.startswith('deskora_session=')),None);SESSIONS.pop(token,None)
            return self.send(200,{'ok':True},'deskora_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0')
        if path=='/api/tickets':
            u=self.actor()
            if not u:return self.send(401,{'error':'Please sign in before submitting a request.'})
            name=str(data.get('name','')).strip(); email=str(data.get('email','')).strip().lower(); subject=str(data.get('subject','')).strip(); body=str(data.get('message','')).strip(); channel=data.get('channel','Web form')
            if not all([name,email,subject,body]) or '@' not in email or channel not in ('Web form','WhatsApp','Email'):return self.send(400,{'error':'Enter a valid name, email, subject, message, and channel.'})
            now=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())
            with connect() as d:
                d.execute('INSERT OR IGNORE INTO customers(company,name,email) VALUES(?,?,?)',(u['company'],name,email));cid=d.execute('SELECT id FROM customers WHERE company=? AND email=?',(u['company'],email)).fetchone()['id'];tid=d.execute('INSERT INTO tickets(company,customer_id,subject,channel,status,updated_at) VALUES(?,?,?,?,?,?)',(u['company'],cid,subject,channel,'open',now)).lastrowid;d.execute('INSERT INTO messages(ticket_id,sender,body,created_at) VALUES(?,?,?,?)',(tid,'customer',body,now));row=d.execute('SELECT * FROM tickets WHERE id=?',(tid,)).fetchone();return self.send(201,{'ticket':ticket_obj(d,row)})
        u=self.actor()
        if not u:return self.send(401,{'error':'Please sign in to use the workspace.'})
        if path.startswith('/api/tickets/') and path.endswith('/replies'):
            try:tid=int(path.split('/')[3])
            except ValueError:return self.send(400,{'error':'Invalid ticket id'})
            body=str(data.get('body','')).strip()
            if not body:return self.send(400,{'error':'Reply cannot be empty.'})
            now=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())
            with connect() as d:
                row=d.execute('SELECT * FROM tickets WHERE id=? AND company=?',(tid,u['company'])).fetchone()
                if not row:return self.send(404,{'error':'Ticket not found.'})
                d.execute('INSERT INTO messages(ticket_id,sender,body,created_at) VALUES(?,?,?,?)',(tid,'agent',body,now));d.execute('UPDATE tickets SET updated_at=? WHERE id=?',(now,tid));return self.send(201,{'ok':True})
        if path=='/api/trial':
            plan=data.get('plan')
            if plan not in ('Starter','Growth'):return self.send(400,{'error':'Choose a valid plan.'})
            with connect() as d:d.execute('INSERT INTO trials(company,plan,created_at) VALUES(?,?,?)',(u['company'],plan,time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())))
            return self.send(201,{'message':plan+' selected for the demo trial.'})
        return self.send(404,{'error':'Not found'})
    def do_PATCH(self):
        path=self.path.split('?',1)[0]
        if not path.startswith('/api/tickets/') or not path.endswith('/status'):return self.send(404,{'error':'Not found'})
        u=self.actor()
        if not u:return self.send(401,{'error':'Please sign in to use the workspace.'})
        try:tid=int(path.split('/')[3]);status=self.body().get('status')
        except Exception:return self.send(400,{'error':'Invalid request'})
        if status not in ('open','resolved'):return self.send(400,{'error':'Status must be open or resolved.'})
        with connect() as d:
            cur=d.execute('UPDATE tickets SET status=?,updated_at=? WHERE id=? AND company=?',(status,time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),tid,u['company']))
            if not cur.rowcount:return self.send(404,{'error':'Ticket not found.'})
        return self.send(200,{'ok':True,'status':status})
if __name__=='__main__':
    init();print('Deskora is running at http://localhost:8000');print(f'Demo sign in: {DEMO_EMAIL} / {DEMO_PASSWORD}');ThreadingHTTPServer(('127.0.0.1',8000),Handler).serve_forever()
