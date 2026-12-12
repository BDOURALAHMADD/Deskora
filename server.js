const {createServer} = require('node:http')
const {DatabaseSync} = require('node:sqlite')
const {readFileSync} = require('node:fs')
const path = require('node:path')

const day = 86400000
function app(file = path.join(__dirname,'deskora.sqlite')) {
  const db = new DatabaseSync(file)
  db.exec(`
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY, name TEXT, contact TEXT, channel TEXT,
      subject TEXT, status TEXT, created INTEGER, updated INTEGER
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY, ticket INTEGER REFERENCES tickets(id),
      sender TEXT, body TEXT, sent INTEGER
    );
    CREATE TABLE IF NOT EXISTS subscription (id INTEGER PRIMARY KEY, plan TEXT, trialEnd INTEGER);
  `)
  function message(id,sender,body,time) {
    db.prepare('INSERT INTO messages(ticket,sender,body,sent) VALUES(?,?,?,?)').run(id,sender,body,time)
  }
  function ticket(name,contact,channel,subject,body,time,status='Open') {
    const id = db.prepare('INSERT INTO tickets(name,contact,channel,subject,status,created,updated) VALUES(?,?,?,?,?,?,?)')
      .run(name,contact,channel,subject,status,time,time).lastInsertRowid
    message(id,'Customer',body,time)
    return id
  }
  if (!db.prepare('SELECT id FROM subscription').get()) {
    db.exec("BEGIN; INSERT INTO subscription VALUES(1,'Free',NULL);")
    const samples = [
      ['Olivia Bennett','Unable to reset my password','I tried twice this morning but the reset link has already expired. Could you send another?'],
      ['James Wilson','Order #8421 delivery update','Hi! Is my parcel still arriving on Friday? Tracking hasn’t changed since Monday.'],
      ['Sophia Chen','Invoice for last month','Could you send a PDF invoice for our finance team?'],
      ['Ethan Brooks','Change shipping address','I moved last week. Can I update the address before order #8317 ships?'],
      ['Amara Davis','Upgrade to the team plan','Will my current credit apply if I upgrade today?'],
      ['Lucas Silva','Missing confirmation email','I placed an order yesterday and haven’t received a receipt.'],
      ['Maya Patel','Duplicate payment','My card shows two charges of $39. Can you check the payment?'],
      ['Noah Reed','Exporting customer records','Where can I download a CSV of my contacts?'],
      ['Zoe Martin','New teammate invitation','My colleague needs a fresh invitation to our workspace.'],
      ['Omar Hassan','Return pickup time','Could you confirm my pickup window for tomorrow?'],
      ['Ella Kim','Updating billing details','How do I change the company name on future invoices?'],
      ['Leo Fischer','Mobile sign-in issue','The app keeps returning to the login screen after I sign in.']
    ]
    const now = Date.now()
    let n=0
    ;[4,8,5,10,7,12,9].forEach((count,d)=>{
      for(let j=0;j<count;j++,n++){
        const i=54-n
        const [name,subject,body]=samples[i%samples.length]
        const wa=i%5===1 || i%5===3
        const time=now-(6-d)*day-(count-j)**2*120000
        const status=['Open','Pending','Resolved','Open','Pending','Resolved','Resolved'][i%7]
        const id=ticket(name,wa?'+1 202 555 01'+String(i).padStart(2,'0'):name.toLowerCase().replace(' ','.')+i+'@example.com',wa?'WhatsApp':'Email',subject,body,time,status)
        if(status!=='Open') message(id,'Agent',status==='Pending'?'Thanks for reaching out. Could you confirm the email on your account?':'Thanks for your patience. We’ve sent the details to your account email.',time+60000)
        if(status==='Resolved') message(id,'Customer','That helped, thank you!',time+120000)
      }
    })
    db.exec('COMMIT')
  }
  const files = new Map([['/','index.html'],['/app.js','app.js'],['/style.css','style.css']])
  const server=createServer(async(req,res)=>{
    function send(data,code=200){
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify(data))
    }
    try {
      const url=req.url
      if(req.method==='GET' && files.has(url)){
        const mime=url==='/'?'text/html':url.endsWith('css')?'text/css':'text/javascript'
        res.setHeader('Content-Type',mime+'; charset=utf-8')
        return res.end(readFileSync(path.join(__dirname,'public',files.get(url))))
      }
      if(req.method==='GET' && url==='/api'){
        const subscription=db.prepare('SELECT plan,trialEnd FROM subscription').get()
        if(subscription.trialEnd && subscription.trialEnd<=Date.now()) subscription.plan='Free'
        return send({tickets:db.prepare('SELECT * FROM tickets ORDER BY updated DESC,id DESC').all(),
          messages:db.prepare('SELECT * FROM messages ORDER BY id').all(),subscription})
      }
      if(req.method!=='POST'||req.headers['content-type']!=='application/json') return send({error:'Unknown route'},404)
      let raw=''
      req.setEncoding('utf8')
      for await(const chunk of req){raw+=chunk;if(raw.length>40000)return send({error:'Request too large'},413)}
      const input=JSON.parse(raw)
      function field(key,max,allowed){
        const value=typeof input?.[key]==='string'?input[key].trim():''
        if(!value||value.length>max||(allowed&&!allowed.includes(value))) throw new RangeError('Check '+key)
        return value
      }
      const now=Date.now()
      if(url==='/api/tickets'){
        const channel=field('channel',10,['Email','WhatsApp'])
        const contact=field('contact',160)
        const valid=channel==='Email'
          ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)
          : /^\+?\d{7,15}$/.test(contact.replace(/[ ()-]/g,''))
        if(!valid)
          return send({error:'Enter a valid email or phone number'},400)
        const id=ticket(field('name',80),contact,channel,field('subject',140),field('body',4000),now)
        return send({id},201)
      }
      const match=url.match(/^\/api\/tickets\/(\d+)\/(reply|status)$/)
      if(match){
        const id=Number(match[1])
        if(!db.prepare('SELECT id FROM tickets WHERE id=?').get(id))return send({error:'Ticket missing'},404)
        const reply=match[2]==='reply'
        const status=reply?'Pending':field('status',10,['Open','Pending','Resolved'])
        if(reply) message(id,'Agent',field('body',4000),now)
        db.prepare('UPDATE tickets SET status=?, updated=? WHERE id=?').run(status,now,id)
        return send({id})
      }
      if(url==='/api/plan'){
        const plan=field('plan',12,['Free','Pro','Business','Trial'])
        if(plan==='Trial'){
          if(!db.prepare("UPDATE subscription SET plan='Pro',trialEnd=? WHERE trialEnd IS NULL AND plan='Free'").run(now+14*day).changes)
            return send({error:'Trial unavailable'},409)
        }else db.prepare('UPDATE subscription SET plan=?,trialEnd=CASE WHEN trialEnd IS NULL THEN NULL ELSE 0 END').run(plan)
        return send({plan})
      }
      send({error:'Unknown route'},404)
    }catch(e){
      if(e instanceof SyntaxError||e instanceof RangeError)return send({error:e instanceof RangeError?e.message:'Invalid JSON'},400)
      console.error(e)
      send({error:'Server error'},500)
    }
  })
  return server.on('close',()=>db.close())
}
module.exports=app
if(require.main===module)app().listen(3000,'127.0.0.1',()=>console.log('Deskora running at http://127.0.0.1:3000'))
