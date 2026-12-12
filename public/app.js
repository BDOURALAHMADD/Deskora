const $=s=>document.querySelector(s)
const paths={
 Dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 Inbox:'M3 13l3-9h12l3 9v7H3z M3 13h5l2 3h4l2-3h5',
 Tickets:'M3 5h18v5a2 2 0 000 4v5H3v-5a2 2 0 000-4z M15 5v2m0 4v2m0 4v2',
 Request:'M5 3h14v18H5z M9 8h6m-6 4h6m-6 4h3',
 Plans:'M2 5h20v14H2z M2 10h20M6 15h3',
 Open:'M21 11a9 9 0 01-13 8l-5 2 2-6a9 9 0 1116-4z',
 Pending:'M21 12a9 9 0 11-18 0 9 9 0 1118 0M12 7v5l3 2',
 Resolved:'M21 12a9 9 0 11-18 0 9 9 0 1118 0M8 12l3 3 5-6',
 Email:'M2 5h20v14H2z M2 6l10 7 10-7',
 WhatsApp:'M21 12a9 9 0 01-13 8l-5 1 1-5a9 9 0 1117-4 M8 8q0 7 8 8l1-2-3-1-1 1-3-3 1-1-1-3z',
 plus:'M5 12h14M12 5v14', arrow:'M4 12h16m-6-6 6 6-6 6',spark:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z'
}
const icon=k=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const statuses=['Open','Pending','Resolved']
let tickets,messages,subscription,timer
const count=(k,list=tickets)=>list.filter(t=>t.status===k).length
const channel=t=>`<span class="${t.channel}">${icon(t.channel)} ${t.channel}</span>`
const badge=t=>`<span class="badge ${t.status}">● &nbsp;${t.status}</span>`
const avatar=t=>`<b class="avatar c${t.id%5}">${esc(t.name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase())}</b>`
const age=time=>{
 const m=Math.floor((Date.now()-time)/60000)
 return m<1?'Just now':m<60?m+'m ago':m<1440?Math.floor(m/60)+'h ago':Math.floor(m/1440)+'d ago'
}
const options=(items,value)=>items.map(k=>`<option ${k===value?'selected':''}>${k}</option>`).join('')
function header(title,sub,action=true){
 return `<header><div><h1>${title}</h1><p>${sub}</p></div>${action?'<a class="button" href="#request">'+icon('plus')+' New ticket</a>':''}</header>`
}
function table(list){
 return `<div class="scroll"><table><thead><tr><th>Ticket</th><th>Customer</th><th>Channel</th><th>Status</th><th>Updated</th></tr></thead><tbody>${list.map(t=>`<tr onclick="location.hash='tickets/${t.id}'"><td><a href="#tickets/${t.id}"><small>#${t.id}</small> ${esc(t.subject)}</a></td><td><span>${avatar(t)}${esc(t.name)}</span></td><td>${channel(t)}</td><td>${badge(t)}</td><td>${age(t.updated)}</td></tr>`).join('')}</tbody></table></div>${list.length?'':'<p class="pad">No tickets match your filters.</p>'}`
}
function charts(days){
 const now=Date.now(),day=86400000
 const list=tickets.filter(t=>now-t.created<days*day)
 const bins=Array.from({length:days},(_,i)=>list.filter(t=>Math.floor((now-t.created)/day)===days-1-i).length)
 const max=Math.max(4,Math.ceil(Math.max(...bins)/4)*4)
 const x=i=>32+i*548/(days-1), y=v=>172-156*v/max
 let line='M32 '+y(bins[0])
 bins.slice(1).forEach((v,i)=>{
   const mid=(x(i)+x(i+1))/2
   line+=' C'+[mid,y(bins[i]),mid,y(v),x(i+1),y(v)].join(' ')
 })
 const mail=list.filter(t=>t.channel==='Email').length
 const pct=Math.round(mail*100/(list.length||1))
 return `<section><div class="bar"><h2>Ticket volume</h2><select aria-label="Chart period" onchange="$('#charts').innerHTML=charts(+this.value)"><option value="7">Last 7 days</option><option value="14" ${days===14?'selected':''}>Last 14 days</option></select></div>
 <svg class="plot" viewBox="0 0 600 210" role="img" aria-label="Tickets per day: ${bins.join(', ')}">
 <defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#7961ff" stop-opacity=".25"/><stop offset="1" stop-color="#7961ff" stop-opacity=".01"/></linearGradient></defs>
 ${[0,1,2,3,4].map(i=>`<path stroke="#e7e8ef" stroke-dasharray="4 4" d="M32 ${y(i*max/4)}H580"/><text y="${y(i*max/4)+4}">${i*max/4}</text>`).join('')}
 <path d="${line}V172H32Z" fill="url(#fade)"/><path d="${line}" fill="none" stroke="#7056ed" stroke-width="3"/>
 ${bins.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="white" stroke="#7056ed" stroke-width="2.5"><title>${v} tickets</title></circle><text text-anchor="middle" x="${x(i)}" y="201">${new Date(now-(days-1-i)*day).toLocaleDateString('en',{weekday:'short'})}</text>`).join('')}</svg></section>
 <section><div class="bar"><h2>Tickets by channel</h2></div><div class="ring" style="--pct:${pct}%"><div>${list.length}<small>Total tickets</small></div></div>
 ${['Email','WhatsApp'].map((c,i)=>`<div class="legend"><span><i style="background:${i?'#22be92':'#7056ed'}"></i>${c}</span><strong>${i?list.length-mail:mail} <small>${i&&list.length?100-pct:pct}%</small></strong></div>`).join('')}</section>`
}
function dashboard(){
 return header('Dashboard','Welcome back, Bdour. Here’s your support overview.')+
 `<div class="stats">${['Tickets',...statuses].map((k,i)=>`<a href="#tickets/${i?k:''}" class="card"><div class="tile ${k}">${icon(k)}</div><div>${i?k:'Total tickets'}<strong>${i?count(k):tickets.length}</strong></div></a>`).join('')}</div>
 <div id="charts">${charts(7)}</div><section><div class="bar"><h2>Recent tickets</h2><a href="#tickets">View all ${icon('arrow')}</a></div>${table(tickets.slice(0,5))}</section>`
}
function conversation(t){
 return `<article><div class="bar"><h2>#${t.id} · ${esc(t.subject)}</h2><select aria-label="Ticket status" onchange="save('/tickets/${t.id}/status',{status:this.value},'Status updated')">${options(statuses,t.status)}</select></div>
 <div class="person">${avatar(t)}<div>${esc(t.name)}<small>${esc(t.contact)}</small></div>${channel(t)}</div>
 <div class="thread">${messages.filter(m=>m.ticket===t.id).map(m=>`<div class="bubble ${m.sender}">${esc(m.body)}<small>${m.sender==='Agent'?'You':'Customer'} · ${new Date(m.sent).toLocaleString()}</small></div>`).join('')}</div>
 <form data-route="/tickets/${t.id}/reply"><textarea aria-label="Reply" required maxlength="4000" rows="3" name="body" placeholder="Write a reply…"></textarea><footer><small>Local ${t.channel} simulation · Sets status to Pending</small><button>Send reply ${icon('arrow')}</button></footer></form></article>`
}
function listing(inbox,id){
 const t=tickets.find(t=>t.id===+id)
 if(!inbox&&t)return '<a href="#tickets">← All tickets</a><section class="detail">'+conversation(t)+'</section>'
 return header(inbox?'Unified inbox':'Tickets',inbox?'Email and WhatsApp conversations in one place.':'Search and manage support requests.')+
 `<section><div class="filters"><input type="search" placeholder="Search tickets or customers…" aria-label="Search" oninput="filterList()"><select id="channel" aria-label="Channel" onchange="filterList()">${options(['All channels','Email','WhatsApp'])}</select><select id="status" aria-label="Status" onchange="filterList()">${options(['All statuses',...statuses],id)}</select></div><div id="results" class="${inbox?'split':''}"></div></section>`
}
function filterList(){
 const q=$('input[type=search]').value.toLowerCase().trim()
 const list=tickets.filter(t=>(!$('#channel').selectedIndex||$('#channel').value===t.channel)&&(!$('#status').selectedIndex||$('#status').value===t.status)&&
 ('#'+t.id+' '+t.name+' '+t.contact+' '+t.subject).toLowerCase().includes(q))
 const results=$('#results')
 if(!results.className){results.innerHTML=table(list);return}
 const t=list.find(t=>t.id===+location.hash.split('/')[1])||list[0]
 results.innerHTML=t?`<div class="queue">${list.map(item=>`<a href="#inbox/${item.id}" class="${item===t?'selected':''}"><span>${avatar(item)}${esc(item.name)}<small>${age(item.updated)}</small></span><p>${esc(item.subject)}</p><footer>${channel(item)}${badge(item)}</footer></a>`).join('')}</div>${conversation(t)}`:'<p class="pad">No conversations found.</p>'
}
function request(){
 return header('Customer support','Send a request to the Deskora support team.',false)+
 `<section class="detail"><form data-route="/tickets"><h2>New support request</h2>
 <label>Full name<input name="name" maxlength="80" required></label>
 <label>Preferred channel<select name="channel" onchange="contactField(this.value)">${options(['Email','WhatsApp'])}</select></label>
 <label id="contact">Email address<input name="contact" type="email" required maxlength="160"></label>
 <label>Subject<input required name="subject" maxlength="140"></label>
 <label>How can we help?<textarea rows="5" required name="body" maxlength="4000"></textarea></label>
 <footer><small>Messages stay in this demo workspace.</small><button>Submit request</button></footer></form></section>`
}
function contactField(c){
 $('#contact').innerHTML=c==='Email'?'Email address<input type="email" name="contact" required maxlength="160">':'WhatsApp phone number<input type="tel" name="contact" placeholder="+1 202 555 0145" required maxlength="30">'
}
function plans(){
 const {plan,trialEnd}=subscription
 return header('Subscription plans','Demo pricing. Plan changes are local and no payment is taken.',false)+
 (trialEnd?' <p>Pro trial ends '+new Date(trialEnd).toLocaleDateString()+'</p>':'')+
 `<div class="plans">${['Free','Pro','Business'].map((k,i)=>`<section class="pad"><h2>${k}</h2><h1>$${[0,29,79][i]} <small>/ month</small></h1><p>${['For solo agents','For growing teams','For larger teams'][i]}</p><p>✓ ${[1,5,20][i]} agent seats</p><p>✓ Email and WhatsApp</p><p>✓ Unified inbox</p>
 <button onclick="choose('${k}')" ${plan===k?'disabled':''}>${plan===k?'Current plan':'Choose '+k}</button>
 ${i===1&&trialEnd===null&&plan==='Free'?'<button onclick="choose(\'Trial\')">Start 14-day free trial</button>':''}</section>`).join('')}</div><p>Seat limits are illustrative. All features are available during the demo.</p>`
}
function choose(plan){save('/plan',{plan},plan==='Trial'?'Pro trial started':'Plan updated')}
function render(){
 const [page,id]=location.hash.slice(1).split('/')
 $('nav').innerHTML=['Dashboard','Inbox','Tickets','Request','Plans'].map(k=>`<a href="#${k.toLowerCase()}" class="${(page||'dashboard')===k.toLowerCase()?'active':''}">${icon(k)}${k==='Request'?'Support form':k}${k==='Inbox'?'<b>'+count('Open')+'</b>':''}</a>`).join('')
 $('#upgrade').innerHTML=`<a href="#plans">${icon('spark')}${subscription.trialEnd?'Pro trial':subscription.plan+' plan'}<small>${subscription.plan==='Free'&&subscription.trialEnd===null?'Try Pro free for 14 days →':'Manage plan →'}</small></a>`
 $('main').innerHTML=page==='inbox'||page==='tickets'?listing(page==='inbox',id):page==='request'?request():page==='plans'?plans():dashboard()
 if($('#results'))filterList()
 const thread=$('.thread')
 if(thread)thread.scrollTop=thread.scrollHeight
}
function notify(text){
 clearTimeout(timer)
 $('#notice').textContent=text
 $('#notice').hidden=false
 timer=setTimeout(()=>$('#notice').hidden=true,4500)
}
async function load(){
 const res=await fetch('/api')
 if(!res.ok)throw Error('Unable to load workspace')
 ;({tickets,messages,subscription}=await res.json())
 render()
}
async function save(route,data,success){
 try{
   const res=await fetch('/api'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
   const result=await res.json()
   if(!res.ok)throw Error(result.error)
   if(route==='/tickets')success='Request received. Ticket #'+result.id
   if(route.startsWith('/tickets/')&&location.hash.startsWith('#inbox'))history.replaceState(null,'','#inbox/'+result.id)
   await load()
   notify(success)
 }catch(e){notify(e.message)}
}
document.addEventListener('submit',async e=>{
 e.preventDefault()
 const form=e.target
 form.querySelector('button').disabled=true
 await save(form.dataset.route,Object.fromEntries(new FormData(form)),'Reply saved')
 form.querySelector('button').disabled=false
})
window.onhashchange=()=>{
 if(location.hash.startsWith('#inbox/')&&$('.split'))filterList()
 else render()
 window.scrollTo(0,0)
}
load().catch(e=>notify(e.message))
