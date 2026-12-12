const test=require('node:test')
const assert=require('node:assert/strict')
const app=require('./server')
const {once}=require('node:events')
const {mkdtempSync,rmSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join}=require('node:path')

test('Deskora support and subscription workflow',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'deskora-'))
  const file=join(dir,'test.sqlite')
  let server
  async function start(){
    server=app(file).listen(0,'127.0.0.1')
    await once(server,'listening')
  }
  async function stop(){
    server.close()
    await once(server,'close')
  }
  t.after(async()=>{
    if(server.listening)await stop()
    rmSync(dir,{recursive:true})
  })
  await start()
  async function request(route,data,expected=200){
    const res=await fetch('http://127.0.0.1:'+server.address().port+route,data&&{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
    })
    assert.equal(res.status,expected,route)
    return route.startsWith('/api')?res.json():res.text()
  }
  for(const path of ['/','/app.js','/style.css'])assert.ok((await request(path)).length)
  const initial=await request('/api')
  assert.ok(initial.tickets.length)
  const input={name:'Casey',channel:'Email',contact:'casey@example.com',subject:'Account',body:'Please help'}
  await request('/api/tickets',{...input,contact:'bad'},400)
  const {id}=await request('/api/tickets',input,201)
  await request('/api/tickets',{...input,channel:'WhatsApp',contact:'+1 202 555 0177'},201)
  const route='/api/tickets/'+id
  await request(route+'/reply',{body:' '},400)
  await request(route+'/reply',{body:'How can I help?'})
  assert.equal((await request('/api')).tickets.find(t=>t.id===id).status,'Pending')
  await request(route+'/status',{status:'Wrong'},400)
  await request(route+'/status',{status:'Resolved'})
  await request('/api/plan',{plan:'Trial'})
  await request('/api/plan',{plan:'Trial'},409)
  await stop()
  await start()
  const {tickets,messages,subscription}=await request('/api')
  assert.equal(tickets.length,initial.tickets.length+2)
  assert.equal(tickets.find(t=>t.id===id).status,'Resolved')
  assert.equal(messages.filter(m=>m.ticket===id).length,2)
  assert.equal(subscription.plan,'Pro')
  assert.ok(subscription.trialEnd>Date.now())
  await request('/api/plan',{plan:'Business'})
  assert.equal((await request('/api')).subscription.plan,'Business')
})
