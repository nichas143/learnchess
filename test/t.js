const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');
const A=require('path').join(__dirname,'../app/'),MT={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json'};
const srv=http.createServer((q,r)=>{const p=A+(q.url.split('?')[0]==='/'?'index.html':q.url.slice(1));if(!fs.existsSync(p)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':MT[p.split('.').pop()]||'application/octet-stream'});fs.createReadStream(p).pipe(r)}).listen(0);
const part=process.argv[2];
(async()=>{const U='http://localhost:'+srv.address().port+'/';const b=await chromium.launch({channel:'chrome',args:['--no-sandbox']});
 const mk=async(vp,o={})=>{const c=await b.newContext({viewport:vp,reducedMotion:'reduce',...o});const p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/ERR_|Failed to load/.test(m.text()))console.log('CON',m.text().slice(0,200))});
  await p.addInitScript(()=>{const K='mockdb',rd=()=>JSON.parse(localStorage.getItem(K)||'{}');window.claude={use:async n=>n==='user'?{id:async()=>'u1'}:n==='db'?{collection:()=>({get:async()=>({docs:Object.entries(rd()).map(([id,v])=>({id,data:()=>Object.freeze(v)}))}),doc:i=>({set:async v=>{const d=rd();d[i]=v;localStorage.setItem(K,JSON.stringify(d))}})})}:null}});return p};
 const L=JSON.parse(fs.readFileSync(A+'lessons.json')).lessons;
 const sq=(p,s)=>p.click(`#board [data-s=${s}]`);
 const move=async(p,u)=>{await sq(p,u.slice(0,2));await sq(p,u.slice(2,4));if(u[4])await p.click(`#promo [data-p=${u[4]}]`)};
 const shot=(p,n)=>p.screenshot({path:'/tmp/'+n+'.png'});
 const solve=async(p,q,rt)=>{if(q.type==='pick')await p.click(`#panel [data-i="${q.a}"]`);else if(q.type==='sq'){for(const s of q.a)await sq(p,s);await p.click('[data-act=check]')}else if(q.type==='move'){await move(p,q.a[0]);let u=q.a[0];for(let n=q.next;n&&n[u];){if(await p.$('[data-act=sure]'))await p.click('[data-v=u]');const[r,b,more]=n[u];await p.waitForSelector(`.say.ok:has-text("answers")`,{timeout:4000});u=b[0];n=more;await move(p,u);if(n&&n[u])await p.waitForSelector('.say.ok:has-text("Wait for")',{timeout:3000})}}else for(const m of rt)await move(p,m)};
 if(part==='lessons'){const p=await mk({width:1280,height:800});await p.goto(U);await p.waitForSelector('#panel .btn');await shot(p,'a1');
  const from=+process.argv[3],to=+process.argv[4];
  for(const l of L.slice(from,to)){await p.click(`[data-low="step:${l.step}"]`);await p.click(`[data-low="lesson:${l.id}"]`);
   for(const q of l.items){if(q.type==='read'){await p.click('#next');continue}
    let rt=[];if(q.type==='route'){/* brute: use Show me path */ await p.click('[data-act=hint]');
      const {route}=require('./route.js');rt=route(q)}
    try{await solve(p,q,rt);await p.waitForSelector('#next',{timeout:3000});if(!await p.$('.say.ok'))throw 1}catch(e){console.log('FAIL',q.id,(await p.textContent('#panel')).slice(0,200));process.exit(1)}
    if(q.id==='royals-6'||q.id==='check-5')await shot(p,q.id);await p.click('#next')}
   await p.fill('#note','my words');await p.click('[data-act=cmp]');await p.click('[data-act=next]');console.log(l.id,(await p.textContent('.big')))}
  await p.waitForTimeout(900);console.log('db docs',await p.evaluate(()=>Object.keys(JSON.parse(localStorage.mockdb)).join()),await p.textContent('#sync'));
  if(from===0){ // make due, review
   await p.evaluate(()=>{const d=JSON.parse(localStorage['chess-steps']);for(const k in d.cards){d.cards[k].due='2020-01-01';d.cards[k].t=Date.now()+1}localStorage['chess-steps']=JSON.stringify(d)});await p.goto(U+'#review');await p.reload();await p.waitForSelector('[data-act=go]');await shot(p,'r0');await p.click('[data-act=go]');
   for(let i=0;i<30&&!await p.$('text=Review finished');i++){const T=await p.textContent('.ask');if(i===2)await shot(p,'r1');
     // answer deliberately via own state: guess wrong once, else show
     const ids=await p.evaluate(()=>null);const opt=await p.$('[data-act=opt]'),chk=await p.$('[data-act=check]');
     if(opt)await opt.click();else if(chk){await sq(p,'a1');await p.click('[data-act=check]')}else{for(let k=0;k<1;k++){const s=await p.$$('#board .can');let done=false;for(const e of s){const f=await e.getAttribute('data-s');for(const t of ['a','b','c','d','e','f','g','h'].flatMap(f=>[1,2,3,4,5,6,7,8].map(r=>f+r))){if(t===f)continue;await sq(p,f).catch(()=>{});await sq(p,t).catch(()=>{});if(await p.$('#promo'))await p.click('#promo [data-p=q]');if(await p.$('[data-act=sure]')||await p.$('.say.ok')){done=true;break}if(await p.$('text=could be taken')) await p.waitForTimeout(1350)}if(done)break}}}
     if(await p.$('[data-act=sure]')){if(i===3)await shot(p,'r2');await p.click('[data-v=s]')}
     for(let k=0;k<4&&!await p.$('#next');k++){await p.waitForTimeout(1600);if(await p.$('[data-act=hint]'))await p.click('[data-act=hint]').catch(()=>{});if(await p.$('[data-act=show]'))await p.click('[data-act=show]').catch(()=>{});}
     if(i===1)await shot(p,'r3');if(!await p.$('#next')){console.log('stuck',await p.textContent('#panel'));break}await p.click('#next')}
   console.log((await p.textContent('#panel')).slice(0,160));await p.goto(U+'#progress');await p.waitForTimeout(400);await p.screenshot({path:'/tmp/pr.png',fullPage:true})}
 }
 // two-move exercises: wrong second move, hint, Show me before and after the first move, mirrored review, Step switch
 if(part==='two'){const p=await mk({width:1280,height:800});await p.goto(U);await p.waitForSelector('.path');
  const go=async(id,i)=>{await p.evaluate(([id,i])=>{const d=JSON.parse(localStorage['chess-steps']||'{"cards":{},"seen":{},"mine":{},"log":{}}');d.seen[id]={i,t:Date.now()};localStorage['chess-steps']=JSON.stringify(d);localStorage.mockdb='{}'},[id,i]);await p.goto(U+'#learn');await p.reload();await p.waitForSelector('.path');await p.click('[data-low="step:2"]');await p.click(`[data-low="lesson:${id}"]`)};
  const Q=id=>L.flatMap(l=>l.items).find(q=>q.id===id),txt=()=>p.textContent('#panel .say');
  await shot(p,'s1');let q=Q('nfork-1');await go('nfork',0);await shot(p,'s2');await move(p,'d5c7');console.log('wrong first:',await txt());await p.waitForTimeout(1200);
  await move(p,q.a[0]);console.log(await txt());await p.waitForSelector('text=answers');await shot(p,'s3');console.log(await txt());await p.click('[data-act=hint]');console.log(await txt());
  await move(p,'h1g1');console.log('wrong second:',await txt());await p.waitForTimeout(1200);await p.click('[data-act=show]');console.log(await txt());await shot(p,'s4');await p.click('[data-act=playon]');await p.waitForSelector('#mv');console.log('play on',await p.textContent('.where'));
  await go('mateq2',2);await p.click('[data-act=hint]');await p.click('[data-act=show]');console.log(await txt());await shot(p,'s5');
  await p.addInitScript(()=>{Math.random=()=>.1});await p.evaluate(()=>{localStorage.mockdb='{}';localStorage['chess-steps']=JSON.stringify({seen:{},mine:{},log:{},cards:{'nfork-9':{ease:2.5,ivl:3,n:2,lapses:0,tot:2,ok:2,t:Date.now(),due:'2020-01-01'}}})});await p.goto(U+'#review');await p.reload();await p.click('[data-act=go]');
  const mf=u=>u.replace(/[a-h]/g,f=>'hgfedcba'['abcdefgh'.indexOf(f)]);q=Q('nfork-9');await solve(p,{type:'move',a:q.a.map(mf),next:{[mf(q.a[0])]:[0,q.next[q.a[0]][1].map(mf)]}});await p.waitForSelector('#next');console.log('mirrored:',await txt(),await p.$$eval('#panel .small',e=>e.map(x=>x.textContent).join()));await shot(p,'s6');
  // three and four moves deep, mirrored
  const mn=n=>n&&Object.fromEntries(Object.entries(n).map(([k,[r,x,y]])=>[mf(k),[mf(r),x.map(mf),mn(y)]]));
  for(const id of ['mate3-1','mate3-6','cutoff-4']){await p.evaluate(id=>{localStorage.mockdb='{}';localStorage['chess-steps']=JSON.stringify({seen:{},mine:{},log:{},cards:{[id]:{ease:2.5,ivl:3,n:2,lapses:0,tot:2,ok:2,t:Date.now(),due:'2020-01-01'}}})},id);await p.goto(U+'#review');await p.reload();await p.click('[data-act=go]');await p.waitForSelector('.ask');q=Q(id);await solve(p,{type:'move',a:q.a.map(mf),next:mn(q.next)});await p.waitForSelector('#next');console.log(id,'mirrored:',await txt())}
  await p.goto(U+'#progress');await p.waitForTimeout(300);await p.screenshot({path:'/tmp/pr.png',fullPage:true})}
 if(part==='review'){const p=await mk({width:1280,height:800});await p.addInitScript(()=>{Math.random=()=>.9});await p.goto(U);await p.waitForSelector('#panel h2, .ask');
  const ids=['mateq-1','mateq-4','lines-1','castle-3','pawn-7'],own={id:'gx',type:'move',kind:'own',from:'game',fen:'6k1/5pp1/7p/3n4/8/8/5PPP/3R2K1 w - - 0 1',a:['d1d5'],ask:'From your own game. White to move. Find a good move.',hint:'h',why:'w',t:1};
  await p.evaluate(([ids,own])=>{const d={cards:{},seen:{},mine:{gx:own},log:{}};for(const i of [...ids,'gx'])d.cards[i]={ease:2.5,ivl:3,n:2,lapses:0,tot:2,ok:2,t:Date.now(),due:'2020-01-01'};localStorage.mockdb='{}';localStorage['chess-steps']=JSON.stringify(d)},[ids,own]);await p.goto(U+'#review');await p.reload();await p.waitForSelector('[data-act=go]');console.log(await p.textContent('#due'));await p.click('[data-act=go]');
  const Q=Object.fromEntries(L.flatMap(l=>l.items).map(q=>[q.id,q]));Q.gx=own;let wrong=false,n=0;
  while(!await p.$('text=Review finished')&&n++<10){const lab=await p.$$eval('#board .sq',e=>e.map(x=>x.getAttribute('aria-label')).filter(x=>x.includes(',')).sort().join('|'));
   const q=[...ids,'gx'].map(i=>Q[i]).find(q=>{const N={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'},o=[];q.fen.split(' ')[0].split('/').forEach((r,i)=>{let x=0;for(const c of r)if(+c)x+=+c;else o.push('abcdefgh'[x++]+(8-i)+', '+(c<'a'?'white ':'black ')+N[c.toLowerCase()])});return o.sort().join('|')===lab});
   console.log(q.id,'|',await p.textContent('.ask'));
   if(q.id==='mateq-1'&&!wrong){wrong=true;await move(p,'d1d7');await p.click('[data-v=s]');console.log('  ',await p.textContent('.say'));await p.waitForTimeout(1300)}
   if(q.id==='gx'){await move(p,'d1e1')}else await solve(p,q);
   if(await p.$('[data-act=sure]'))await p.click('[data-v=u]');
   if(q.id==='gx'){await p.waitForFunction(()=>/Not yet/.test(document.querySelector('.say').textContent),null,{timeout:15000});console.log('  engine check:',await p.textContent('.say'));await p.waitForTimeout(1300);await move(p,'d1d5')}
   await p.waitForSelector('#next');console.log('  ',await p.$$eval('.small',e=>e.map(x=>x.textContent).join()));await p.click('#next')}
  console.log((await p.textContent('#panel')).slice(0,120));await p.goto(U+'#progress');await p.waitForTimeout(500);await p.screenshot({path:'/tmp/pr.png',fullPage:true})}
 if(part==='play'){const p=await mk({width:1280,height:800});await p.goto(U+'#play');await p.waitForSelector('[data-act=hint]');const n0=Date.now();
  await p.click('[data-act=hint]');await p.waitForSelector('#board .mk',{timeout:20000});console.log('hint1',await p.textContent('.say'),Date.now()-n0,'ms incl. engine start');await p.click('[data-act=hint]');await p.waitForTimeout(200);console.log('hint2',await p.textContent('.say'));
  await p.selectOption('#lvl','5');
  const mv=async u=>{await move(p,u);await p.waitForFunction(()=>/Your move|Game over/.test(document.querySelector('#under').textContent)||document.querySelector('[data-act=undo1]'),null,{timeout:20000})};
  await mv('e2e4');console.log(await p.textContent('.say'));await shot(p,'p1');await mv('d1g4');console.log('Qg4?',await p.textContent('.say'));await shot(p,'p2');
  if(await p.$('[data-act=undo1]')){await p.click('[data-act=undo1]');await p.waitForTimeout(300)}
  await mv('g1f3');await p.waitForTimeout(300);console.log(await p.textContent('#mv'));
  await p.reload();await p.waitForSelector('#mv');console.log('after reload',await p.textContent('#mv'));await p.click('[data-act=undo]');await p.waitForTimeout(200);console.log('undo',await p.textContent('#mv'));
  await p.click('[data-low="start:0b"]');await p.waitForFunction(()=>/Your move/.test(document.querySelector('#under').textContent),null,{timeout:20000});console.log('black',await p.textContent('#mv'));
  // coach on a clear blunder: queen hangs
  await p.evaluate(()=>localStorage.setItem('chess-pref-game',JSON.stringify({start:'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1',ms:[],me:'w',name:'t'})));await p.reload();await p.waitForSelector('#mv');await mv('d1h5');await p.waitForTimeout(200);const w0=await p.$('[data-act=undo1]');console.log('Qh5',!!w0,await p.textContent('.say'));
  await p.evaluate(()=>localStorage.setItem('chess-pref-game',JSON.stringify({start:'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1',ms:[],me:'w',name:'t'})));await p.reload();await p.waitForSelector('#mv');await mv('d1g4');console.log('Qg4b',!!await p.$('[data-act=undo1]'),await p.textContent('.say'));await shot(p,'p2');
  await p.evaluate(()=>localStorage.setItem('chess-pref-game',JSON.stringify({start:'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1',ms:[],me:'w',name:'Full game'})));await p.reload();await p.waitForSelector('#mv');await mv('d1h5');await p.waitForTimeout(150);console.log('QX',!!await p.$('[data-act=undo1]'),await p.textContent('.say'));
  await p.evaluate(()=>localStorage.setItem('chess-pref-game',JSON.stringify({start:'rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1',ms:[],me:'w',name:'Full game'})));await p.reload();await p.waitForSelector('#mv');await mv('d1h5');await p.waitForTimeout(150);console.log('Qhang',!!await p.$('[data-act=undo1]'),await p.textContent('.say'));await shot(p,'p2');
  console.log('mine',await p.evaluate(()=>JSON.stringify(Object.values(JSON.parse(localStorage['chess-steps']).mine))))}
 if(part==='read'){const F=['r1bqk2r/ppp2ppp/2n2n2/2bpp3/4P3/2PP1N2/PP2BPPP/RNBQ1RK1','8/5pk1/6p1/3R4/8/2r3P1/5PK1/8','2kr3r/pppq1ppp/2n5/8/3P4/2N1B3/PP3PPP/R2Q1RK1','4k3/8/8/3N4/8/8/4B3/4K3'];
  const p=await mk({width:1280,height:800});await p.goto(U);await p.waitForSelector('#board svg');
  const pdf=await(async()=>{const q=await mk({width:800,height:1100});await q.goto(U);await q.waitForSelector('#board svg');
   await q.evaluate(F=>{const defs=document.querySelector('defs').outerHTML;let h='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1100" width="700">'+defs;
    F.forEach((f,n)=>{const x0=60+(n%2)*380,y0=100+(n>>1)*420;h+=`<rect x="${x0}" y="${y0}" width="320" height="320" fill="#fff" stroke="#000"/>`;f.split('/').forEach((r,y)=>{let x=0;const cells=r.replace(/\d/g,d=>'.'.repeat(d));for(;x<8;x++){const X=x0+x*40,Y=y0+y*40;if((x+y)%2)h+=`<rect x="${X}" y="${Y}" width="40" height="40" fill="#ccc"/>`;const c=cells[x];if(c!=='.')h+=`<use href="#${c<'a'?'w':'b'}${c.toLowerCase()}" x="${X}" y="${Y}" width="40" height="40"/>`}});if(n===1)h+=`<circle cx="${x0+332}" cy="${y0+10}" r="6"/>`});
    document.documentElement.style.background='#fff';document.body.style.background='#fff';document.body.innerHTML=h+'</svg>'},F);return q.pdf({printBackground:true,format:'A4'})})();
  await p.goto(U+'#book');await p.waitForSelector('#file',{state:'attached'});await p.setInputFiles('#file',{name:'own.pdf',mimeType:'application/pdf',buffer:pdf});await p.waitForSelector('#cv',{timeout:15000});await p.waitForTimeout(1000);await shot(p,'read');
  let bad=0;for(let n=0;n<F.length;n++){const at=await p.evaluate(n=>{const c=document.getElementById('cv'),d=document.getElementById('pdf'),b=c.getBoundingClientRect(),k=b.width*700/794/800,o=(b.width-800*k)/2;const y=(260+(n>>1)*420)*k;d.scrollTop=y-120;const r=c.getBoundingClientRect();return[r.x+(220+(n%2)*380)*k,r.y+y]},n);await p.mouse.click(...at);await p.waitForTimeout(1500);
   const got=await p.evaluate(()=>JSON.parse(localStorage['chess-pref-setup']).split(' ').slice(0,2).join(' ')),want=F[n]+(n===1?' b':' w');if(got!==want){bad++;console.log('READ',n,got,'expected',want)}}
  console.log('read',F.length-bad,'of',F.length);
  const ok=(n,v)=>{console.log(v?'ok  ':'FAIL',n);if(!v)bad++},fen=()=>p.evaluate(()=>JSON.parse(localStorage['chess-pref-setup']).split(' ').slice(0,2).join(' ')),n=()=>p.locator('.studied li').count();
  const tap=async n=>{const at=await p.evaluate(n=>{const c=document.getElementById('cv'),d=document.getElementById('pdf'),b=c.getBoundingClientRect(),k=b.width*700/794/800;d.scrollIntoView({block:'center'});const y=(260+(n>>1)*420)*k;d.scrollTop=y-120;const r=c.getBoundingClientRect();return[r.x+(b.width-800*k)/2+(220+(n%2)*380)*k,r.y+y]},n);await p.mouse.click(...at);await p.waitForTimeout(1200)};
  ok('every tapped diagram is in the list',await n()===4);await p.locator('.studied').scrollIntoViewIfNeeded();await shot(p,'studied');
  await tap(1);ok('tapping it again adds nothing',await n()===4&&/Page 1, today/.test(await p.textContent('.studied li')));
  await p.click('#pal [data-t=wq]');await sq(p,'a8');const fix='Q7/5pk1/6p1/3R4/8/2r3P1/5PK1/8 b';await tap(0);await p.locator('.studied li button').nth(2).click();ok('a correction is kept in the list',await fen()===fix);
  await tap(1);ok('and used when the diagram is tapped again',await fen()===fix&&/corrected/.test(await p.textContent('#bmsg')));
  await p.click('#pal [data-t=move]');await sq(p,'a8');await sq(p,'a1');await p.locator('.studied li button').first().click();ok('trying moves does not change the list',await fen()===fix);
  await p.locator('.studied li .link').nth(1).click();ok('remove',await n()===3);await p.reload();await p.waitForSelector('.studied');ok('still there after a reload',await n()===3);await p.waitForSelector('#cv');
  await tap(0);ok('a removed diagram comes back when tapped',await n()===4);await p.click('[data-act=bundo]');ok('undo takes a new one out again',await n()===3);
  ok('review is untouched',await p.evaluate(()=>!Object.keys(Store.s.mine).length&&!Object.keys(Store.s.cards).length));
  await p.evaluate(()=>{for(let i=0;i<130;i++)Store.study('8/8/8/8/8/8/8/K1k5 w '+i,{b:'x',p:1})});ok('keeps the newest 100',await p.evaluate(()=>Object.keys(Store.s.studied).length)===100);
  if(bad)process.exitCode=1}
 if(part==='login'){/* needs the Firebase emulators, see README */
  const E='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x',run=Date.now(),who=n=>`${n}${run}@example.com`;let bad=0;const ok=(n,v)=>{console.log(v?'ok  ':'FAIL',n);if(!v){bad++;process.exitCode=1}};
  const id={};for(const n of['a','b'])id[n]=(await(await fetch(E,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:who(n),password:'secret-'+n,returnSecureToken:true})})).json()).localId;
  const page=async(vp={width:1280,height:800})=>{const c=await b.newContext({viewport:vp,reducedMotion:'reduce'});const p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.message));await p.route('**/config.js',r=>r.fulfill({contentType:'text/javascript',body:"const LOGIN={apiKey:'x',projectId:'demo-chess',local:true}"}));await p.goto(U);await p.waitForSelector('#em');return p};
  const enter=async(p,n,pw='secret-'+n)=>{await p.waitForSelector('#em');await p.fill('#em',who(n));await p.fill('#pw',pw);await p.click('#login .go')};
  const seen=p=>p.evaluate(()=>Object.keys(Store.s.cards).length);
  const p=await page();await shot(p,'login');ok('nothing of the app before login',!await p.isVisible('#board')&&!await p.isVisible('nav')&&await p.evaluate(()=>typeof Chess==='undefined'&&typeof Store.s.cards==='object'&&!document.querySelector('script[src="app.js"]')));
  await enter(p,'a','wrong');await p.waitForSelector('#login .say:visible');ok('wrong password refused',/not right/.test(await p.textContent('#login .say')));await shot(p,'login-wrong');
  await p.fill('#em',who('nobody'));await p.click('#login .go');await p.waitForFunction(()=>!document.querySelector('#login .go').disabled);ok('unknown person refused with the same words',/not right/.test(await p.textContent('#login .say'))&&!await p.isVisible('#board'));
  await p.fill('#em',who('a'));await p.click('#forgot');await p.waitForFunction(()=>/on its way/.test(document.querySelector('#login .say').textContent));ok('new password mail',true);
  await enter(p,'a');await p.waitForSelector('#panel .btn');await shot(p,'login-in');ok('right password opens the app',await p.isVisible('#board'));
  await p.evaluate(()=>{Store.grade('board-2',2);Store.count(true,'s');Store.lesson('board',{done:1});Store.study('8/8/8/8/8/8/8/K1k5 w',{b:'Book',p:3});Store.addMine({id:'g1',type:'move',fen:'8/8/8/8/8/8/8/K1k5 w - - 0 1',a:['a1a2'],from:'game',why:'x'})});await p.waitForTimeout(2500);
  ok('progress saved to the account',await p.evaluate(()=>Store.state)==='account');
  await p.reload();await p.waitForSelector('#panel .btn');ok('still signed in after a reload',await seen(p)===2);
  const q=await page({width:390,height:844});await shot(q,'login-m');await enter(q,'a');await q.waitForSelector('#panel .btn');await q.waitForFunction(()=>Store.state==='account');ok('same progress on another device',await seen(q)===2);ok('and the same studied list',await q.evaluate(()=>Object.values(Store.s.studied).map(x=>x.p).join())==='3');await shot(q,'login-in-m');ok('fits a phone',await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.click('#logout');await p.waitForSelector('#em');ok('log out closes the app',!await p.isVisible('#board'));
  await enter(p,'b');await p.waitForSelector('#panel .btn');await p.waitForTimeout(1500);ok('second person starts empty in the same browser',await seen(p)===0&&await p.evaluate(()=>!Object.keys(Store.s.studied).length));
  const peek=(p,u)=>p.evaluate(u=>firebase.firestore().collection('data/users/'+u).get().then(s=>'read '+s.size,e=>e.code),u);
  ok('second person cannot read the first',await peek(p,id.a)==='permission-denied');ok('second person cannot write to the first',await p.evaluate(u=>firebase.firestore().collection('data/users/'+u).doc('x').set({a:1}).then(()=>'wrote',e=>e.code),id.a)==='permission-denied');
  ok('owner can read',/read [1-9]/.test(await peek(q,id.a)));console.log(bad?bad+' failed':'login ok')}
 if(part==='book'){const p=await mk({width:1280,height:800});await p.goto(U+'#book');await p.waitForSelector('#file',{state:'attached'});await p.setInputFiles('#file','/tmp/s.pdf');await p.waitForSelector('#cv',{timeout:15000});await p.waitForTimeout(800);await p.click('[data-act=nextp]');await p.waitForTimeout(500);
  for(const[t,s]of[['wk','g1'],['wq','d1'],['bk','g8'],['bp','f7'],['bp','g7'],['bp','h7']]){await p.click(`#pal [data-t=${t}]`);await sq(p,s)}
  await shot(p,'b1');await p.click('[data-act=bsave]');await move(p,'d1d8');console.log(await p.textContent('#bmsg'));
  await p.reload();await p.waitForSelector('#cv',{timeout:15000});console.log('restored page',await p.inputValue('#pgn'));await p.click('#pal [data-t=move]');
  const a=await(await p.$('[data-s=d1]')).boundingBox(),z=await(await p.$('[data-s=e4]')).boundingBox();await p.mouse.move(a.x+20,a.y+20);await p.mouse.down();await p.mouse.move(z.x+20,z.y+20,{steps:5});await p.mouse.up();console.log('dragged',await p.getAttribute('[data-s=e4]','aria-label'));
  await p.click('#pal [data-t=wk]');await sq(p,'a1');await p.click('[data-act=bplay]');console.log(await p.textContent('#bmsg'));await sq(p,'a1');await p.click('[data-act=bplay]');await p.waitForSelector('#mv');console.log('play ok')}
 if(part==='look'){for(const[n,vp,o]of[['m',{width:390,height:844},{}],['d',{width:720,height:900},{colorScheme:'dark'}]]){const p=await mk(vp,o);for(const v of['learn','review','play','book','progress']){await p.goto(U+'#'+v);await p.waitForTimeout(700);const w=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(w>0)console.log(n,v,'overflow',w);await p.screenshot({path:`/tmp/${n}-${v}.png`,fullPage:v==='learn'})}}}
 await b.close();srv.close()})().catch(e=>{console.log('ERR',e.message.slice(0,500));process.exit(1)});
