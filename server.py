"""Dependency-free Deskora demo API. Run: python server.py"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json, sqlite3, secrets, hashlib, hmac, time

ROOT=Path(__file__).resolve().parent; DB=ROOT/"deskora.sqlite3"; TOKENS={}
def connect():
    db=sqlite3.connect(DB); db.row_factory=sqlite3.Row; return db
def init():
    with connect() as d:
        d.executescript('''CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY, company TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, UNIQUE(company,email)); CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY, company TEXT NOT NULL, customer_id INTEGER NOT NULL, subject TEXT NOT NULL, channel TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', priority TEXT NOT NULL DEFAULT 'Normal', updated_at TEXT NOT NULL, FOREIGN KEY(customer_id) REFERENCES customers(id)); CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,ticket_id INTEGER NOT NULL,sender TEXT NOT NULL,body TEXT NOT NULL,created_at TEXT NOT NULL,FOREIGN KEY(ticket_id) REFERENCES tickets(id)); CREATE TABLE IF NOT EXISTS trials(id INTEGER PRIMARY KEY,company TEXT NOT NULL,plan TEXT NOT NULL,created_at TEXT NOT NULL);''')
        if d.execute('SELECT count(*) FROM tickets').fetchone()[0]==0:
            now=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())
            for name,email,subject,channel,body in [('Maya Chen','maya@example.com','Order arrived damaged','WhatsApp','The package arrived with a cracked case. Could you help?'),('Omar Haddad','omar@example.com','Question about my invoice','Email','Can you explain the additional charge on my latest invoice?'),('Sofia Laurent','sofia@example.com','Can I change my delivery address?','Email','I moved this week. Is it possible to update the address?'),('Liam Brooks','liam@example.com','App sign-in issue','WhatsApp','I cannot sign in after resetting my password.')]:
                cid=d.execute('INSERT OR IGNORE INTO customers(company,name,email) VALUES(?,?,?)',('Northstar Studio',name,email)).lastrowid
                tid=d.execute('INSERT INTO tickets(company,customer_id,subject,channel,status,updated_at) VALUES(?,?,?,?,?,?)',('Northstar Studio',cid,subject,channel,'open',now)).lastrowid
                d.execute('INSERT INTO messages(ticket_id,sender,body,created_at) VALUES(?,?,?,?)',(tid,'customer',body,now))
                d.execute('INSERT INTO messages(ticket_id,sender,body,created_at) VALUES(?,?,?,?)',(tid,'agent','Thanks for reaching out. I’m looking into this for you.',now))
def ticket_obj(d,row):
    c=d.execute('SELECT name,email FROM customers WHERE id=?',(row['customer_id'],)).fetchone(); ms=d.execute('SELECT sender,body,created_at FROM messages WHERE ticket_id=? ORDER BY id',(row['id'],)).fetchall()
    return {'id':row['id'],'customer':c['name'],'email':c['email'],'subject':row['subject'],'channel':row['channel'],'status':row['status'],'priority':row['priority'],'updated_at':row['updated_at'],'last_message':ms[-1]['body'] if ms else '', 'last_sender':ms[-1]['sender'] if ms else '', 'messages':[dict(m) for m in ms]}
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw): super().__init__(*a,directory=str(ROOT),**kw)
    def log_message(self,*a): pass
    def send(self,status,obj):
        b=json.dumps(obj).encode(); self.send_response(status); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.send_header('Access-Control-Allow-Origin','http://localhost:8000'); self.end_headers(); self.wfile.write(b)
    def body(self):
        n=int(self.headers.get('Content-Length','0')); return json.loads(self.rfile.read(n) or b'{}')
    def do_OPTIONS(self): self.send_response(204); self.send_header('Access-Control-Allow-Origin','http://localhost:8000'); self.send_header('Access-Control-Allow-Headers','Content-Type,Authorization'); self.send_header('Access-Control-Allow-Methods','GET,POST,PATCH,OPTIONS'); self.end_headers()
    def do_GET(self):
        if self.path.startswith('/api/health'): return self.send(200,{'ok':True,'storage':'sqlite'})
        if self.path.startswith('/api/tickets'):
            with connect() as d:
                rows=d.execute('SELECT * FROM tickets WHERE company=? ORDER BY updated_at DESC,id DESC',('Northstar Studio',)).fetchall(); return self.send(200,{'tickets':[ticket_obj(d,r) for r in rows]})
        if self.path=='/' : self.path='/index.html'
        return super().do_GET()
    def do_POST(self):
        try: data=self.body()
        except Exception: return self.send(400,{'error':'Invalid JSON body'})
        if self.path=='/api/tickets':
            name=str(data.get('name','')).strip(); email=str(data.get('email','')).strip().lower(); subject=str(data.get('subject','')).strip(); body=str(data.get('message','')).strip(); channel=data.get('channel','Web form')
            if not all([name,email,subject,body]) or '@' not in email or channel not in ('Web form','WhatsApp','Email'): return self.send(400,{'error':'Enter a valid name, email, subject, message, and channel.'})
            now=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())
            with connect() as d:
                d.execute('INSERT OR IGNORE INTO customers(company,name,email) VALUES(?,?,?)',('Northstar Studio',name,email)); cid=d.execute('SELECT id FROM customers WHERE company=? AND email=?',('Northstar Studio',email)).fetchone()['id']; cur=d.execute('INSERT INTO tickets(company,customer_id,subject,channel,status,updated_at) VALUES(?,?,?,?,?,?)',('Northstar Studio',cid,subject,channel,'open',now)); tid=cur.lastrowid; d.execute('INSERT INTO messages(ticket_id,sender,body,created_at) VALUES(?,?,?,?)',(tid,'customer',body,now)); row=d.execute('SELECT * FROM tickets WHERE id=?',(tid,)).fetchone(); return self.send(201,{'ticket':ticket_obj(d,row)})
        if self.path.startswith('/api/tickets/') and self.path.endswith('/replies'):
            try: tid=int(self.path.split('/')[3])
            except ValueError:return self.send(400,{'error':'Invalid ticket id'})
            body=str(data.get('body','')).strip()
            if not body:return self.send(400,{'error':'Reply cannot be empty.'})
            now=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())
            with connect() as d:
                row=d.execute('SELECT * FROM tickets WHERE id=? AND company=?',(tid,'Northstar Studio')).fetchone()
                if not row:return self.send(404,{'error':'Ticket not found.'})
                d.execute('INSERT INTO messages(ticket_id,sender,body,created_at) VALUES(?,?,?,?)',(tid,'agent',body,now)); d.execute('UPDATE tickets SET updated_at=? WHERE id=?',(now,tid)); return self.send(201,{'ok':True})
        if self.path=='/api/trial':
            plan=data.get('plan');
            if plan not in ('Starter','Growth'):return self.send(400,{'error':'Choose a valid plan.'})
            with connect() as d:d.execute('INSERT INTO trials(company,plan,created_at) VALUES(?,?,?)',('Northstar Studio',plan,time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())))
            return self.send(201,{'message':plan+' selected for the demo trial.'})
        return self.send(404,{'error':'Not found'})
    def do_PATCH(self):
        if not self.path.startswith('/api/tickets/') or not self.path.endswith('/status'):return self.send(404,{'error':'Not found'})
        try:tid=int(self.path.split('/')[3]); status=self.body().get('status')
        except Exception:return self.send(400,{'error':'Invalid request'})
        if status not in ('open','resolved'):return self.send(400,{'error':'Status must be open or resolved.'})
        with connect() as d:
            cur=d.execute('UPDATE tickets SET status=?,updated_at=? WHERE id=? AND company=?',(status,time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),tid,'Northstar Studio'))
            if not cur.rowcount:return self.send(404,{'error':'Ticket not found.'})
        return self.send(200,{'ok':True,'status':status})
if __name__=='__main__':
    init(); print('Deskora is running at http://localhost:8000'); ThreadingHTTPServer(('127.0.0.1',8000),Handler).serve_forever()
