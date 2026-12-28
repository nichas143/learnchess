{
const {Chess}=ChessLib,$=i=>document.getElementById(i),S=Store.s;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const VAL={p:1,n:3,b:3,r:5,q:9,k:0},op=c=>c==='w'?'b':'w',SIDE={w:'White',b:'Black'};
const board=new Board($('board'),$('arrows'),$('boardwrap')),panel=$('panel'),low=$('low');
let L=[],EX={},view='',tok=0;

/* chess helpers */
const load=f=>{const c=new Chess();c.load(f,{skipValidation:true});return c};
const moves=(c,sq)=>c.moves({verbose:true,...(sq?{square:sq}:{})});
const uci=m=>m.from+m.to+(m.promotion||'');
const unpack=u=>({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
const tryMove=(c,f,t,p)=>{try{return c.move({from:f,to:t,promotion:p||'q'})}catch{return null}};
const kingAt=(c,col)=>{const p=c.board().flat().find(p=>p&&p.type==='k'&&p.color===col);return p&&p.square};
const checked=c=>{const k=kingAt(c,c.turn());return k&&c.isAttacked(k,op(c.turn()))?k:null};
const pick=a=>a[Math.floor(Math.random()*a.length)];
function risks(c,col){return c.board().flat().filter(p=>p&&p.color===col&&p.type!=='k').filter(p=>{const at=c.attackers(p.square,op(col));if(!at.length)return false;return !c.attackers(p.square,col).length||at.some(s=>VAL[c.get(s).type]<VAL[p.type]&&c.get(s).type!=='k')})}

/* mirror a position left to right, so that review tests the idea and not the picture */
const mf=s=>s.replace(/([a-h])(?=[1-8])/g,f=>FILES[7-FILES.indexOf(f)]);
function canMirror(q){return ['sq','route','move'].includes(q.type)&&!q.nolabel&&!['at','san','castle','ep'].includes(q.kind)&&/ - - /.test(q.fen)}
const mirrorNext=n=>Object.fromEntries(Object.entries(n).map(([k,[r,a,x]])=>[mf(k),[mf(r),a.map(mf),x&&mirrorNext(x)]]));
function mirror(q){const m={...q};const p=q.fen.split(' ');p[0]=p[0].split('/').map(r=>[...r].reverse().join('')).join('/');m.fen=p.join(' ');
  for(const k of['a','stars','last','arrows','arrows2','marks'])if(Array.isArray(q[k]))m[k]=q[k].map(mf);
  for(const k of['ask','hint','why','target','piece'])if(q[k])m[k]=mf(q[k]).replace(/\b([a-h])-file/g,(_,f)=>FILES[7-FILES.indexOf(f)]+'-file');
  if(q.next)m.next=mirrorNext(q.next);
  if(q.wrong)m.wrong=Object.fromEntries(Object.entries(q.wrong).map(([k,v])=>[mf(k),mf(v)]));return m}

/* layout helpers */
function frame(h){panel.innerHTML=h;panel.scrollTop=0}
const btn=(act,label,cls='',x='')=>`<button type="button" class="btn ${cls}" data-act="${act}" ${x}>${label}</button>`;
let acts={};panel.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled&&acts[b.dataset.act])acts[b.dataset.act](b)});
low.addEventListener('click',e=>{const b=e.target.closest('[data-low]');if(b){const[a,v]=b.dataset.low.split(':');lowActs[a](v)}});
const lowActs={lesson:id=>{openLesson(id);$('board').scrollIntoView({block:'nearest'})},drop:id=>{Store.dropMine(id);renderProgress()}};
function under(l='',b=''){$('under').innerHTML=`<span>${l}</span>${b}`}
$('under').addEventListener('click',e=>{if(e.target.id==='flip'){board.up({flip:!board.o.flip});if(G&&view==='play')G.flip=board.o.flip}});
const turnText=f=>f.split(' ')[1]==='w'?'White to move':'Black to move';

/* ---------- one exercise ---------- */
// host: {where, dots, ask:bool(confidence), generic:bool, end(result), next label}
function exercise(q,host){
  const my=++tok;let tries=0,first=null,helped=false,taps=[],start=Date.now(),busy=false,sure=null,steps=0,got=[],cur=q.fen,fbHTML='';
  let pf=q.fen,good=q.a,next=q.next,second=false; // position and answers of the move that is asked now; `second` after the first reply, `next` holds the replies still to come
  const side=q.fen.split(' ')[1],generic=host.generic&&['mate','mate2','free','best','capcheck'].includes(q.kind);
  const ask=generic?`${SIDE[side]} to move. Find the best move${q.next?', then the follow-up':''}.`:host.generic?q.ask.replace(/^Try (first|before you are told)\. /,''):q.ask;
  const base={fen:q.fen,flip:side==='b',last:q.last,nolabel:q.nolabel,hide:q.hide,stars:q.stars,marks:q.marks};
  let c0=load(q.fen);if(q.type!=='route'&&q.type!=='sq')base.check=checked(c0);
  const alive=()=>my===tok;
  function draw(){
    if(!alive())return;
    let mid='',foot='';
    if(q.type==='pick')mid=`<div class="row">${q.options.map((o,i)=>btn('opt',esc(o),'wide',`data-i="${i}"`)).join('')}</div>`;
    if(q.type==='sq')foot+=btn('check','Check my squares','go',taps.length?'':'disabled')+(taps.length?btn('clear','Clear'):'');
    if(q.type==='route')foot+=(steps?btn('reset','Start again'):'')+`<span class="small">${steps} ${steps===1?'move':'moves'} so far</span>`;
    if(!helped)foot+=btn('hint','Hint');
    if(helped||tries>=2)foot+=btn('show','Show me');
    frame(`${host.where||''}<p class="ask">${esc(ask)}</p>${mid}<div aria-live="polite">${fbHTML}</div><div class="row push">${foot}</div>`);
    acts={opt:b=>answer(+b.dataset.i),check:()=>answer(taps.slice()),clear:()=>{taps=[];sqBoard();draw()},reset:()=>{resetRoute();draw()},
      hint:()=>{helped=true;fbHTML=`<div class="say"><b>Hint</b>${esc(!second?q.hint:q.kind==='mate2'?'Look at every check. Which one leaves no answer?':'Take what your first move has won.')}</div>`;draw()},show:()=>{if(first===null)first=false;reveal(false)}};
  }
  function say(ok,head,text){fbHTML=`<div class="say ${ok?'ok':'no'}"><b>${esc(head)}</b>${esc(text||'')}</div>`}
  const sqBoard=x=>board.set({...base,taps,onTap:s=>{if(busy)return;taps=taps.includes(s)?taps.filter(t=>t!==s):[...taps,s];sqBoard();draw()},...x});
  function moveBoard(x){board.set({...base,movable:side,legal:(f,t)=>moves(c0,f).some(m=>m.to===t),onMove:(f,t,p)=>{if(busy)return;const c=load(pf),m=tryMove(c,f,t,p);
      if(!m){say(false,'That move is not allowed',illegal(c0,f,t));draw();return}answer(uci(m),c,m)},...x})}
  function resetRoute(){cur=q.fen;steps=0;got=[];routeBoard()}
  function routeBoard(x){board.set({...base,fen:cur,stars:q.stars.filter(s=>!got.includes(s)),movable:side,onMove:routeMove,...x})}
  function routeMove(f,t){if(busy)return;const c=load(cur);const pc=c.get(f),m=pc&&pc.type!=='p'?tryMove(c,f,t):null;
    if(!m){say(false,'It cannot go there',pc&&pc.type==='p'?'Only move the piece, not the pawns.':'');draw();return}
    if(q.safe&&c.isAttacked(m.to,op(side))){board.set({...base,fen:c.fen(),stars:[],wrong:[m.to]});busy=true;miss();say(false,'It could be taken there','Black attacks that square. Start again and look first.');draw();setTimeout(()=>{if(alive()){busy=false;resetRoute();draw()}},1300);return}
    steps++;if(q.stars.includes(m.to)&&!got.includes(m.to))got.push(m.to);
    const p=c.fen().split(' ');p[1]=side;p[3]='-';cur=p.join(' ');routeBoard({last:[m.from,m.to]});board.slide(m.from,m.to);fbHTML='';
    if(got.length===q.stars.length)answer(steps);else draw()}
  function miss(){tries++;if(first===null)first=false}
  // when confidence is asked, the verdict waits for it
  function answer(a,c,m){
    if(busy)return;
    if(host.ask&&first===null&&sure===null){busy=true;if(m){board.set({...base,fen:c.fen(),last:[m.from,m.to],check:null})}
      frame(`${host.where||''}<p class="ask">${esc(ask)}</p><div class="say"><b>Before you see the answer</b>How sure are you?</div><div class="row">${btn('sure','Sure','','data-v="s"')}${btn('sure','Fairly sure','','data-v="u"')}${btn('sure','Guessing','','data-v="g"')}</div>`);
      acts={sure:b=>{sure=b.dataset.v;busy=false;judge(a,c,m)}};return}
    judge(a,c,m)}
  async function judge(a,c,m){
    let ok=false,head='Not yet',text='';
    if(q.type==='pick'){ok=a===q.a;text=ok?'':'Look again and think it through before you choose another answer.'}
    else if(q.type==='sq'){const extra=a.filter(s=>!q.a.includes(s)),left=q.a.filter(s=>!a.includes(s));ok=!extra.length&&!left.length;
      if(!ok){text=[extra.length&&`${extra.length} ${extra.length===1?'square does':'squares do'} not belong (red).`,left.length&&`${left.length} still missing.`].filter(Boolean).join(' ');taps=a.filter(s=>q.a.includes(s));sqBoard({wrong:extra});miss();say(false,head,text);draw();return}}
    else if(q.type==='route'){ok=a<=q.a;if(!ok){head=`You got there in ${a}`;text=`It can be done in ${q.a}. Try again.`}}
    else{ok=good.includes(a);
      board.set({...base,fen:c.fen(),last:[m.from,m.to],check:checked(c)});board.slide(m.from,m.to);
      if(!ok&&q.kind==='own'){busy=true;say(true,'Checking','That is not the saved answer. The engine is having a look.');draw();
        try{const b=(await Engine.search(q.fen,{depth:12}))[0],r=c.isCheckmate()?1e4:-(await Engine.search(c.fen(),{depth:12}))[0]?.score;ok=clamp(b.score)-clamp(r)<60}catch{}
        busy=false;if(!alive())return}
      if(!ok)text=whyWrong(second&&!next&&q.kind==='mate2'?{...q,kind:'mate'}:q,m,c);
      else if(next&&next[a]){follow(next[a],c,m);return}}
    if(ok){if(first===null)first=true;reveal(true,m);return}
    miss();say(false,head,text);
    if(q.type==='move'){busy=true;draw();setTimeout(()=>{if(alive()){busy=false;moveBoard()}},1100)}
    else if(q.type==='route'){busy=true;draw();setTimeout(()=>{if(alive()){busy=false;resetRoute();draw()}},1500)}
    else draw()}
  const after=()=>{const c=load(pf);let u=good[0],n=next,t='';while(n&&n[u]){c.move(unpack(u));const[r,a,more]=n[u],x=c.move(unpack(r));u=a[0];n=more;const d=load(c.fen());t+=`. After ${x.san} play ${d.move(unpack(u)).san}`}return t};
  // the first move was right: play the reply on the board, then ask for the second move
  function follow([rep,ans,more],c,m){
    busy=true;say(true,`${m.san} is right`,'Wait for the answer.');draw();
    setTimeout(()=>{if(!alive())return;const x=c.move(unpack(rep));pf=c.fen();c0=load(pf);good=ans;next=more;second=true;busy=false;
      Object.assign(base,{fen:pf,last:[x.from,x.to],check:checked(c0),marks:undefined});moveBoard();board.slide(x.from,x.to);
      say(true,`${SIDE[x.color]} answers ${x.san}`,q.kind!=='mate2'?next?'Keep going.':'Now play the follow-up.':next?'Keep the attack going.':'Now give mate.');draw()},900)}
  function reveal(ok,m){
    if(!alive())return;busy=true;let ans='',arrows;
    if(!ok){
      if(q.type==='move'){const mm=good.map(u=>{const x=unpack(u);return moves(c0,x.from).find(z=>uci(z)===u)}).filter(Boolean);ans=(mm.length>1?'Good answers: ':'Answer: ')+mm.map(z=>z.san).join(', ')+after()+'. ';arrows=good.slice(0,3).map(u=>u.slice(0,4));board.set({...base,arrows})}
      if(q.type==='pick')ans=`Answer: ${q.options[q.a]}. `;if(q.type==='sq')board.set({...base,good:q.a.filter(s=>taps.includes(s)),miss:q.a.filter(s=>!taps.includes(s))});
      if(q.type==='route'){const p=route(q);resetRoute();board.set({...base,arrows:p});ans='Follow the arrows. '}}
    else if(q.type==='sq')board.set({...base,good:q.a});
    if(q.hide)board.up({hide:false});
    const right=first&&!helped,g=!first?0:helped?1:sure==='g'?1:sure==='s'&&Date.now()-start<12000?3:2;
    const res={ok:!!first,g,sure};const line=host.grade?host.grade(res):'';
    const cal=sure==='s'&&!first?'You felt sure about this one. Those are the most useful mistakes, so it comes back soon.':sure==='g'&&first?'Right, though you were guessing. It will come back a little sooner.':'';
    const more=q.type==='move'&&kingAt(c0,'w')&&kingAt(c0,'b');
    frame(`${host.where||''}<p class="ask">${esc(ask)}</p><div class="say ${ok?'ok':'no'}" aria-live="polite"><b>${ok?(right?(m?m.san+' is right':'Right'):'Got it'):'Here is the idea'}</b>${esc(ans+q.why)}</div>${cal?`<p>${cal}</p>`:''}${line?`<p class="small">${line}</p>`:''}
      <div class="row push">${btn('next',host.next||'Next','go','id="next"')}${more?btn('playon','Play on against the engine'):''}</div>`);
    acts={next:()=>host.end(res),playon:()=>{const f=ok&&m?(()=>{const c=load(pf);c.move(m.san);return c.fen()})():pf;startGame({fen:f,me:side});location.hash='play'}};
    $('next').focus({preventScroll:true})}
  under(q.type==='pick'||q.type==='move'?turnText(q.fen):'');
  if(q.type==='sq')sqBoard();else if(q.type==='route')resetRoute();else if(q.type==='move')moveBoard();else board.set(base);
  draw()}
function illegal(c,f,t){const p=c.get(f);if(!p)return'';const d=load(c.fen());d.remove(f);if(p.type==='k'&&d.isAttacked(t,op(p.color)))return'The king would step into an attack.';
  if(checked(c))return'Your king would still be in check.';return`The ${NAMES[p.type]} does not move like that here.`}
function takeBack(c,to){return moves(c,undefined).filter(m=>!to||m.to===to).filter(m=>m.captured).sort((a,b)=>VAL[a.piece]-VAL[b.piece])[0]}
function whyWrong(q,m,c){
  const them=SIDE[c.turn()];if(q.wrong&&q.wrong[uci(m)])return q.wrong[uci(m)];
  if(c.isStalemate())return`That is stalemate. ${them} has no move and is not in check, so the game is a draw.`;
  if(q.kind==='mate'){if(!c.isCheck())return`That is not check, so ${them} simply plays on.`;const r=takeBack(c,m.to)||moves(c)[0];return`Check, but ${them} answers ${r.san}.`}
  if(q.kind==='mate2'&&!m.captured)return c.isCheck()?`After ${pick(moves(c)).san} there is no mate on the next move.`:`${them} has time to defend. Look for a move that leaves fewer answers.`;
  if(q.kind==='threat')return'That does not threaten mate on the next move, or the piece can be taken.';
  if(q.kind==='end')return'That changes the result. Work out who comes first, or which square the king needs.';
  if(q.kind==='kpk')return/p/i.test(q.fen.split(' ')[0])&&q.fen.split(' ')[0].includes(m.color==='w'?'P':'p')?'After that it is only a draw.':`After that ${them} can win.`;
  if(q.kind==='attack'){const r=takeBack(c,m.to);return r?`${them} can take it with ${r.san}.`:`From there it does not attack ${q.target}.`}
  if((q.kind==='check'||q.kind==='checksafe')&&!c.isCheck())return'That does not give check.';
  if(q.kind==='promo')return'Push the pawn to the last rank and choose a queen.';
  if(q.kind==='castle')return'Move the king two squares towards the rook.';if(q.kind==='ep')return'Use the pawn, and land on the square that was skipped.';
  if(q.kind==='san')return`You played ${m.san}. Read the move once more.`;
  const mate=moves(c).find(x=>x.san.endsWith('#'));if(mate)return`Then ${them} plays ${mate.san}, and that is mate.`;
  const all=moves(c).filter(x=>x.captured).map(x=>{const d=load(c.fen());d.move(x.san);const b=moves(d).some(y=>y.to===x.to&&y.captured);return{x,g:VAL[x.captured]-(b?VAL[x.piece]:0)}}).sort((a,b)=>b.g-a.g)[0];
  const won=m.captured?VAL[m.captured]:0;if(all&&all.g>0&&all.g>=won)return`Then ${them} plays ${all.x.san} and takes your ${NAMES[all.x.captured]}.`;
  return'There is something stronger. Look at what is attacked and who protects it.'}
function route(q){const me=q.fen.split(' ')[1],full=(1<<q.stars.length)-1;let fr=[[q.fen,q.piece,0,[]]];const seen=new Set();for(let n=0;n<q.a;n++){const nx=[];for(const[f,s,st,pa]of fr)for(const m of moves(load(f),s)){const e=load(f);e.move(m);if(q.safe&&e.isAttacked(m.to,op(me)))continue;const i=q.stars.indexOf(m.to),t=i<0?st:st|1<<i,p=e.fen().split(' ');p[1]=me;p[3]='-';const P=[...pa,m.from+m.to];if(t===full)return P;const k=p[0]+t;if(!seen.has(k)){seen.add(k);nx.push([p.join(' '),m.to,t,P])}}fr=nx}return[]}

/* ---------- step by step ---------- */
let cur=null; // {l, i, res:{}, again:[]}
const stepsOf=l=>l.items.concat({type:'recall',id:l.id+'-r'});
function nextLesson(){return L.find(l=>!(S.seen[l.id]&&S.seen[l.id].done))||L[0]}
function openLesson(id,i){const l=L.find(x=>x.id===id)||nextLesson(),s=S.seen[l.id];cur={l,i:i??(s&&!s.done?Math.min(s.i||0,l.items.length):0),res:(s&&!s.done&&s.res)||{},again:[],fix:null};step=l.step;Store.pref('lesson',l.id);if(view!=='learn')location.hash='learn';else learn()}
function prog(){const st=stepsOf(cur.l);return`<div class="where"><span>${esc(cur.l.title)}</span><span>${cur.fix!==null?'Second try':`${cur.i+1} of ${st.length}`}</span></div><div class="prog" aria-hidden="true">${st.map((x,i)=>`<i class="${i===cur.i?'c':cur.res[x.id]===0?'w':cur.res[x.id]||i<cur.i?'d':''}"></i>`).join('')}</div>`}
function learn(){
  if(!cur){openLesson(Store.pref('lesson')&&!(S.seen[Store.pref('lesson')]||{}).done?Store.pref('lesson'):nextLesson().id);return}
  $('bar').hidden=$('pal').hidden=true;renderPath();
  if(cur.fix!==null){const q=EX[cur.again[cur.fix]];exercise(q,{where:prog(),end:()=>{cur.fix++;if(cur.fix>=cur.again.length){cur.fix=null;finish()}else learn()}});return}
  const st=stepsOf(cur.l),q=st[cur.i];
  if(q.type==='recall')return recall();
  const go=()=>{cur.i++;Store.lesson(cur.l.id,{i:cur.i,res:{...cur.res}});learn()};
  if(q.type==='read'){tok++;const c=load(q.fen);under('');board.set({fen:q.fen,marks:q.marks,arrows:q.arrows,arrows2:q.arrows2,last:q.last,check:checked(c),flip:false});
    frame(`${prog()}<h2>${esc(q.h)}</h2><p>${esc(q.p)}</p><div class="row push">${cur.i?btn('back','Back'):''}${btn('next','Continue','go','id="next"')}</div>`);acts={next:go,back:()=>{cur.i--;learn()}};return}
  exercise(q,{where:prog(),end:go,grade:r=>{
    if(cur.res[q.id]===undefined){cur.res[q.id]=r.ok?1:0;if(!r.ok&&!q.first)cur.again.push(q.id);
      const c=S.cards[q.id];if(!c||!r.ok){Store.grade(q.id,r.ok?Math.max(1,Math.min(r.g,2)):0)}Store.count(r.ok)}
    return q.first&&!r.ok?'Trying before you know the answer makes the explanation stick better. It is meant to be hard.':''}})}
function recall(){tok++;const l=cur.l,s=S.seen[l.id]||{};board.set({fen:'8/8/8/8/8/8/8/8 w - - 0 1'});under('The board is empty on purpose.');
  const draft=Store.pref('note-'+l.id)??s.note??'';
  frame(`${prog()}<h2>Now from memory</h2><label for="note">What do you remember from this lesson? Write it in your own words.</label><textarea id="note" maxlength="1500">${esc(draft)}</textarea><p class="small">A few words will do. Pulling it out of your memory is what makes it last.</p><div class="row push">${btn('cmp','Compare','go')}${btn('back','Back')}</div>`);
  $('note').oninput=e=>Store.pref('note-'+l.id,e.target.value);
  acts={back:()=>{cur.i--;learn()},cmp:()=>{const note=$('note').value.trim();Store.lesson(l.id,{note});frame(`${prog()}<h2>How does it compare?</h2>${note?`<div class="say"><b>You wrote</b>${esc(note)}</div>`:''}<h3>The main points</h3><ul>${l.keys.map(k=>`<li>${esc(k)}</li>`).join('')}</ul><div class="row push">${btn('next',cur.again.length?`Try the ${cur.again.length} you missed`:'Finish lesson','go')}</div>`);
    acts={next:()=>{if(cur.again.length){cur.fix=0;learn()}else finish()}}}}}
function finish(){tok++;const l=cur.l,q=l.items.filter(x=>x.type!=='read'),ok=q.filter(x=>cur.res[x.id]).length;Store.lesson(l.id,{done:Store.day(),i:0,res:null});renderPath();badge();
  const n=L[L.indexOf(l)+1];
  frame(`<h2>${esc(l.title)} is done</h2><p class="big">${ok} of ${q.length}</p><p>right at the first try.</p><p>These positions come back tomorrow in Review, mixed with other lessons and sometimes mirrored, so that you learn the idea and not the picture.</p><div class="row push">${n?btn('next','Next: '+esc(n.title),'go'):''}${btn('play','Play a game')}</div>`);
  acts={next:()=>openLesson(n.id,0),play:()=>location.hash='play'};cur={...cur,i:0,res:{},again:[]}}
function strength(id){const c=S.cards[id];return!c?0:!c.n?.1:Math.min(1,.2+Math.log2(1+c.ivl)/5.6)}
const ICON={board:'wq',lines:'wr',royals:'wk',knight:'wn',attack:'wb',pawn:'wp',defend:'bn',capture:'br',check:'bk',mateq:'wq',mater:'wr',castle:'wk',value:'bq',twofold:'bb',stale:'bk',passant:'bp',notation:'wn',active:'wn',targets:'wb',qfork:'wq',pin:'wb',remove:'br',opening:'wp',mateq2:'wq',nfork:'wn',mater2:'wr',fork:'wp',disco:'wb',defmate:'bk',short:'wn',develop:'wp',dcheck:'wr',pinhit:'wb',access:'wq',square:'bp',lure:'br',savefork:'bn',plan:'wk',draw:'bk',xray:'wr',punish:'wq',unpin:'wn',trapped:'bb',keysq:'wk',pinbad:'bn',threats:'bq',keysq2:'bk',matetwo:'wr',rightfork:'wq',weaken:'bp',cutoff:'wp',lurefork:'wn',guardfork:'bn',chasing:'wq',clearing:'wb',pinprep:'wb',magnet:'bk',headstart:'wn',kingattack:'wq',convert:'wb',weakpawn:'bp',passer:'wp',seventhrank:'wr',pawnplan:'wk',queenpawn:'wq',timewar:'bq',mate3:'wq',ranks:'wr',discover5:'wb',pin5:'wb',defend5:'bk',attack5:'wn',opening5:'wn',outpost:'wn',openfile:'wr',race:'wp',breakthru:'wp',rookpawn:'br',rookend:'wr',holddraw:'bk',wrongbishop:'wb'};
let step=1;const steps=()=>[...new Set(L.map(l=>l.step))],parts=n=>[...new Set(L.filter(l=>l.step===n).map(l=>l.part||''))];
lowActs.step=v=>{step=+v;renderPath();low.querySelector(`[data-low="step:${v}"]`).focus()};
function renderPath(){low.innerHTML=`<div><div class="row steps"><h2>Lessons</h2>${steps().map(n=>`<button type="button" class="btn" data-low="step:${n}" aria-pressed="${n===step}">Step ${n}</button>`).join('')}</div>${parts(step).map(p=>`${p?`<h3 class="part">${esc(p)}</h3>`:''}<ol class="path">${L.filter(l=>l.step===step).map((l,i)=>{if((l.part||'')!==p)return'';const q=l.items.filter(x=>x.type!=='read'),s=S.seen[l.id]||{},m=q.reduce((a,x)=>a+strength(x.id),0)/q.length;
  return`<li><button type="button" data-low="lesson:${l.id}" ${cur&&cur.l===l?'aria-current="true"':''}>${pieceSvg(ICON[l.id]||'wp')}<span><strong>${i+1}. ${esc(l.title)}</strong><span class="small">${s.done?'Done':s.i?'Started':esc(l.about)}</span>${s.done||s.i?`<span class="m" style="display:block" title="How well it sticks"><i style="width:${m*100}%"></i></span>`:''}</span></button></li>`}).join('')}</ol>`).join('')}</div>`}

/* ---------- review ---------- */
const all=id=>EX[id]||(S.mine[id]&&!S.mine[id].gone?S.mine[id]:null);
const dueIds=()=>{const d=Store.day();return Object.keys(S.cards).filter(i=>all(i)&&S.cards[i].due<=d).sort((a,b)=>S.cards[a].due<S.cards[b].due?-1:1)};
const topic=i=>S.mine[i]?'mine':i.split('-')[0];
function mix(ids){const a=ids.map(i=>[Math.random(),i]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]),o=[];while(a.length){let k=a.findIndex(i=>!o.length||topic(i)!==topic(o[o.length-1]));o.push(a.splice(Math.max(0,k),1)[0])}return o}
let R=null;
function badge(){const n=dueIds().length;$('due').hidden=!n;$('due').textContent=n}
function review(){
  $('bar').hidden=$('pal').hidden=true;badge();
  if(R&&R.i<R.q.length)return reviewItem();
  tok++;const d=dueIds(),known=Object.keys(S.cards).filter(all);board.set({fen:'8/8/8/8/8/8/8/8 w - - 0 1'});under('');
  const soon=known.map(i=>S.cards[i].due).filter(x=>x>Store.day()).sort()[0],done=R&&R.done;
  const nice=x=>x===Store.plus(1)?'tomorrow':new Date(x+'T12:00').toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'});
  frame(`<h2>${done?'Review finished':d.length?`${d.length} ${d.length===1?'position':'positions'} to remember`:known.length?'Nothing is due today':'Review starts after your first lesson'}</h2>
   ${done?`<p>${R.ok} of ${R.n} right at the first try.</p>`:''}
   <p>${d.length?'They are mixed on purpose, and nobody tells you which lesson they belong to. Recognising what a position asks for is half the skill.':known.length?`The next positions come back ${nice(soon)}. A little forgetting in between is what makes the memory strong.`:'Finish a lesson, and its positions come back here the next day, then after a few days, then after weeks.'}</p>
   <label class="chk"><input type="checkbox" id="conf" ${Store.pref('conf')!==false?'checked':''}>Ask how sure I am before showing the answer</label>
   <div class="row push">${d.length?btn('go','Start review','go'):''}${known.length?btn('extra',d.length?'Mixed practice':'Practise anyway',d.length?'':'go'):btn('learn','Go to the lesson','go')}</div>`);
  $('conf').onchange=e=>Store.pref('conf',e.target.checked);
  acts={go:()=>begin(mix(d.slice(0,20)),false),extra:()=>begin(mix(known.sort((a,b)=>strength(a)-strength(b)+(Math.random()-.5)*.4).slice(0,10)),true),learn:()=>location.hash='learn'};
  renderHow()}
function begin(ids,extra){R={q:ids.map(id=>({id})),i:0,n:0,ok:0,extra};review()}
function reviewItem(){const it=R.q[R.i],q0=all(it.id);if(!q0){R.i++;return review()}
  if(it.m===undefined)it.m=canMirror(q0)&&Math.random()<.5;const q=it.m?mirror(q0):q0,left=R.q.length-R.i;
  exercise(q,{generic:true,ask:!it.retry&&Store.pref('conf')!==false,where:`<div class="where"><span>${R.extra?'Mixed practice':'Review'}</span><span>${left} left</span></div><div class="prog" aria-hidden="true">${R.q.map((x,i)=>`<i class="${i===R.i?'c':x.r===0?'w':x.r?'d':''}"></i>`).join('')}</div>`,
    grade:r=>{it.r=r.ok?1:0;let c=S.cards[it.id];if(!it.retry){R.n++;if(r.ok)R.ok++;Store.count(r.ok,r.sure);if(!R.extra||!r.ok||c.due<=Store.day())c=Store.grade(it.id,r.g)}
      const again=!r.ok&&(it.retry||0)<2;if(again)R.q.splice(Math.min(R.q.length,R.i+4),0,{id:it.id,retry:(it.retry||0)+1});badge();
      return(it.m?'This was the mirror image of the position you learned. ':'')+(again?'You will see it again in a moment.':!r.ok?'Leave it for today. It comes back tomorrow.':R.extra?'':`Next time in ${c.ivl} ${c.ivl===1?'day':'days'}.`)},
    end:()=>{R.i++;if(R.i>=R.q.length)R.done=1;review()}})}
function renderHow(){low.innerHTML=`<div><h2>Why review works this way</h2><div class="cols">${[['Remember, do not reread','You find the move yourself each time. Bringing something back from memory strengthens it far more than seeing it again.'],['Spaced out','A right answer pushes a position further away: 1 day, 3 days, about a week, then weeks. A mistake brings it back tomorrow.'],['Mixed up','Mates, trades and rules come in random order, as they do in a real game.'],['Know what you know','You say how sure you are first. Progress shows if your feeling can be trusted.']].map(([h,p])=>`<div><h3>${h}</h3><p>${p}</p></div>`).join('')}</div></div>`}

/* ---------- play ---------- */
const clamp=x=>Math.max(-1500,Math.min(1500,x??0));
const LEVELS=[['First games',.55,0,1],['Beginner',.3,0,1],['Casual',.12,0,2],['Club beginner',0,2,4],['Stronger',0,6,7],['Hard',0,12,10],['Full strength',0,20,14]];
const STARTS=[['Full game','rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'],['Pawns and kings','4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1'],['Mate with two rooks','8/8/8/3k4/8/8/8/R3K2R w - - 0 1'],['Mate with a queen','8/8/8/3k4/8/8/8/3QK3 w - - 0 1'],['Mate with one rook','8/8/8/3k4/8/8/8/R3K3 w - - 0 1']];
let G=null;
function keep(){Store.pref('game',G&&{start:G.start,ms:G.c.history(),me:G.me,flip:G.flip,name:G.name})}
function startGame(o){tok++;G={start:o.fen,c:load(o.fen),me:o.me||'w',flip:(o.me||'w')==='b',name:o.name||'From your position',msg:'',st:'',hint:0,ev:null};keep();if(view==='play')play()}
function resume(){const g=Store.pref('game');if(!g||!g.start)return false;try{startGame({fen:g.start,me:g.me,name:g.name});for(const m of g.ms)G.c.move(m);G.flip=g.flip;keep();return true}catch{G=null;return false}}
function play(){
  $('pal').hidden=true;$('bar').hidden=false;if(!G&&!resume())startGame({fen:STARTS[0][1],me:'w',name:STARTS[0][0]});
  tok++;G.st='';G.busy=false;G.pre=null;drawGame();renderPlayLow();turn()}
const opt=k=>Store.pref(k)!==false;
function drawGame(x={}){if(view!=='play')return;const c=G.c,h=c.history({verbose:true}),l=h[h.length-1],my=c.turn()===G.me&&!c.isGameOver()&&!G.busy;
  board.set({fen:c.fen(),flip:G.flip,last:l&&[l.from,l.to],check:checked(c),movable:my?G.me:null,dots:s=>moves(c,s).map(m=>m.to),legal:(f,t)=>moves(c,f).some(m=>m.to===t),onMove:userMove,risk:opt('danger')&&my?risks(c,G.me).map(p=>p.square):[],...x});
  under(c.isGameOver()?'Game over':c.turn()===G.me?'Your move':'Engine to move','<button type="button" id="flip">Turn the board</button>');
  const e=G.ev;$('bar').firstElementChild.style.width=(e==null?50:50+50*(2/(1+Math.exp(-e/250))-1))+'%';$('bar').title='Who is ahead: light is White';
  let end='';if(c.isCheckmate())end=c.turn()===G.me?'Mate. The engine wins this one. Take back a few moves and look for the turning point.':'Mate. You win!';else if(c.isStalemate())end='Stalemate: no legal move and no check. The game is a draw.';else if(c.isGameOver())end='The game is a draw.';
  const ms=c.history(),st=G.start.split(' ')[1]==='b'?1:0,rows=[];ms.forEach((m,i)=>{const k=i+st;if(k%2===0||!i)rows.push(`${(k>>1)+1}.${k%2?' …':''} ${m}`);else rows[rows.length-1]+=' '+m});
  frame(`<div class="where"><span>${esc(G.name)}, you are ${SIDE[G.me]}</span></div>
   <div class="row"><label for="lvl">Engine strength</label><select id="lvl">${LEVELS.map((v,i)=>`<option value="${i}" ${i===(Store.pref('lvl')??1)?'selected':''}>${v[0]}</option>`).join('')}</select></div>
   <div aria-live="polite">${end?`<div class="say ok"><b>${end}</b></div>`:G.msg||(G.st?`<div class="say">${G.st}</div>`:'<div class="say">Play your move. Before you do, look at what is attacked.</div>')}</div>
   ${G.warn?`<div class="row">${btn('undo1','Take it back','go')}${btn('keep','Keep my move')}</div>`:''}
   <p class="moves" id="mv">${rows.map(esc).join('&ensp; ')||'No moves yet.'}</p>
   <div><label class="chk"><input type="checkbox" id="coach" ${opt('coach')?'checked':''}>Warn me about big mistakes</label><label class="chk"><input type="checkbox" id="danger" ${opt('danger')?'checked':''}>Outline my pieces in danger</label></div>
   <div class="row push">${btn('hint',G.hint?'Show the move':'Hint','',my?'':'disabled')}${btn('undo','Take back','',ms.length&&!G.busy?'':'disabled')}${btn('new','New game')}</div>`);
  $('mv').scrollTop=1e5;$('lvl').onchange=e=>Store.pref('lvl',+e.target.value);
  $('coach').onchange=e=>Store.pref('coach',e.target.checked);$('danger').onchange=e=>{Store.pref('danger',e.target.checked);drawGame()};
  acts={hint,undo,new:()=>startGame({fen:G.start,me:G.me,name:G.name}),undo1:()=>{G.warn=null;G.c.undo();G.msg='<div class="say">Try to find something better. The hint button helps if you are stuck.</div>';G.busy=false;keep();turn()},keep:()=>{G.warn=null;G.msg='';keep();engineMove()}}}
const lost=()=>{G.st='The engine could not start here. You can still move pieces for both sides, or reload the page to try again.';G.msg='';G.busy=false;if(G.c.turn()!==G.me&&!G.c.isGameOver())G.me=G.c.turn();drawGame()};
function turn(){const c=G.c;G.hint=0;if(c.isGameOver()){G.busy=false;drawGame();return}
  if(c.turn()!==G.me){engineMove();return}
  G.busy=false;drawGame();const my=tok,f=c.fen();G.pre=Engine.search(f,{depth:11,lines:3,ms:1500});
  G.pre.then(r=>{if(my===tok&&G.c.fen()===f&&r[0]){G.ev=clamp(r[0].score)*(G.me==='w'?1:-1);$('bar').firstElementChild.style.width=(50+50*(2/(1+Math.exp(-G.ev/250))-1))+'%'}}).catch(()=>{if(my===tok)lost()})}
async function userMove(f,t,p){const my=tok,before=G.c.fen(),pre=G.pre;const m=tryMove(G.c,f,t,p);if(!m){G.msg=`<div class="say no"><b>That move is not allowed</b>${esc(illegal(G.c,f,t))}</div>`;drawGame();return}
  G.busy=true;G.msg='';G.hint=0;keep();drawGame();board.slide(m.from,m.to);
  if(G.c.isGameOver()){G.busy=false;drawGame();return}
  if(opt('coach')&&pre){G.st='Looking at your move…';drawGame();
    try{const a=await pre,b=await Engine.search(G.c.fen(),{depth:10,ms:1200});if(my!==tok)return;
      const best=clamp(a[0].score),now=clamp(-b[0].score);
      const reply=moves(load(G.c.fen())).find(x=>uci(x)===b[0].uci),missed=moves(load(before)).find(x=>uci(x)===a[0].uci),plain=b[0].score<9000&&!reply.captured&&!missed.captured;
      if(best-now>=(plain?350:200)&&best>-900&&uci(m)!==a[0].uci){const d=load(G.c.fen()),r=d.move(unpack(b[0].uci)),w=moves(load(before)).find(x=>uci(x)===a[0].uci),them=SIDE[op(G.me)];
        const why=b[0].score>9000?(d.isCheckmate()?`${them} can play ${r.san}, and that is mate.`:`${them} can force mate, starting with ${r.san}.`):r.captured&&best>=now+VAL[r.captured]*60?`${them} can play ${r.san} and take your ${NAMES[r.captured]}.`:w.san.endsWith('#')?'You could have given mate.':w.captured?`You could have won a ${NAMES[w.captured]} instead.`:`${them} gets a strong reply with ${r.san}.`;
        const good=a.filter(x=>best-clamp(x.score)<50).map(x=>x.uci);
        const dupe=Object.values(S.mine).some(x=>x.fen===before&&!x.gone);
        if(!dupe)Store.addMine({id:'g'+Date.now().toString(36),type:'move',kind:'own',from:'game',fen:before,a:good,ask:`From your own game. ${SIDE[G.me]} to move. Find a good move.`,hint:`Look at your ${NAMES[w.piece]} on ${w.from}.`,why:`${w.san} was the better move. In the game you played ${m.san}. ${why}`});
        G.ev=now*(G.me==='w'?1:-1);G.warn=1;G.st='';G.msg=`<div class="say no"><b>Wait, look at ${esc(m.san)} again</b>${esc(why)} ${dupe?'':'I saved this position for Review.'}</div>`;drawGame();return}
    }catch(e){if(my===tok)return lost();return}}
  engineMove()}
async function engineMove(){const my=tok,c=G.c;G.busy=true;if(c.isGameOver()){G.busy=false;drawGame();return}G.st='The engine is thinking…';G.msg='';drawGame();
  const[,rnd,skill,depth]=LEVELS[Store.pref('lvl')??1],t0=Date.now();let u;
  try{if(Math.random()<rnd){await Engine.load();const ms=moves(c);u=uci(ms.find(m=>m.san.endsWith('#'))&&Math.random()<.5?ms.find(m=>m.san.endsWith('#')):pick(ms))}else u=(await Engine.search(c.fen(),{depth,skill,ms:2500}))[0].uci}catch{if(my===tok)lost();return}
  await new Promise(r=>setTimeout(r,Math.max(0,450-(Date.now()-t0))));if(my!==tok)return;
  const m=c.move(unpack(u));keep();G.st='';
  if(!c.isGameOver()){const rk=opt('danger')?risks(c,G.me):[];G.msg=c.isCheck()?`<div class="say"><b>${esc(m.san)}, check</b>Capture, block or move the king.</div>`:`<div class="say"><b>The engine played ${esc(m.san)}</b>${rk.length?`Your ${rk.slice(0,2).map(p=>`${NAMES[p.type]} on ${p.square}`).join(' and your ')} may be in danger.`:'What has changed? Look at what that piece attacks now.'}</div>`}
  if(view==='play'){turn();board.slide(m.from,m.to)}}
function undo(){tok++;G.warn=null;G.c.undo();if(G.c.turn()!==G.me)G.c.undo();G.msg='';G.st='';keep();G.busy=false;if(G.c.turn()!==G.me)drawGame();else turn()}
async function hint(){const my=tok,f=G.c.fen();let a;try{a=await G.pre}catch{return lost()}if(my!==tok||G.c.fen()!==f||!a||!a[0])return;const m=moves(G.c).find(x=>uci(x)===a[0].uci);
  if(!G.hint){G.hint=1;G.msg=`<div class="say"><b>Look at your ${NAMES[m.piece]} on ${m.from}</b>${m.captured?'Something can be taken.':m.san.includes('+')||m.san.includes('#')?'Can it give check?':'It has a good square to go to.'}</div>`;drawGame({marks:[m.from]})}
  else{G.msg=`<div class="say"><b>${esc(m.san)}</b>${esc(describe(m))}</div>`;drawGame({arrows:[m.from+m.to]})}}
function describe(m){const c=load(G.c.fen()),was=risks(c,G.me).some(p=>p.square===m.from);c.move(m.san);if(c.isCheckmate())return'It is mate.';
  if(m.captured){const b=c.isAttacked(m.to,c.turn());return b?`It takes a ${NAMES[m.captured]}. The engine likes the trade.`:`It wins a ${NAMES[m.captured]}, and nobody can take back.`}
  if(/[kq]/.test(m.flags))return'Castling brings the king to safety and the rook into play.';if(was)return`It brings your ${NAMES[m.piece]} out of danger.`;
  const hit=c.board().flat().find(p=>p&&p.color===c.turn()&&p.type!=='k'&&c.attackers(p.square,G.me).includes(m.to)&&(VAL[p.type]>VAL[m.piece]||!c.attackers(p.square,p.color).length));
  if(c.isCheck())return'It gives check.';if(hit)return`It attacks the ${NAMES[hit.type]} on ${hit.square}.`;if('nb'.includes(m.piece)&&'18'.includes(m.from[1]))return`It brings the ${NAMES[m.piece]} into the game.`;if(m.piece==='p'&&'cdef'.includes(m.to[0]))return'It takes space in the middle and opens lines.';return'It is the engine’s first choice here.'}
function renderPlayLow(){low.innerHTML=`<div><h2>What do you want to play?</h2><div class="cols">${STARTS.map((s,i)=>`<div><h3>${s[0]}</h3><p class="small">${['All the pieces, against the engine.','Only pawns. The first one to promote usually wins.','Push the king to the edge, one line at a time.','Use queen and king together. Beware of stalemate.','Harder. King opposite king, then the rook checks.'][i]}</p><div class="row" style="margin-top:10px"><button type="button" class="btn" data-low="start:${i}w">Play as White</button>${i<2?`<button type="button" class="btn" data-low="start:${i}b">Play as Black</button>`:''}</div></div>`).join('')}</div></div>`}
lowActs.start=v=>{const s=STARTS[+v[0]];startGame({fen:s[1],me:v[1],name:s[0]});$('board').scrollIntoView({block:'nearest'})};

/* ---------- your own book beside the board ---------- */
let B={pos:{},turn:'w',tool:'move',rec:false,msg:''},PDF=null,title='',pg=1,zoom=1;
const toFen=()=>{let o=[];for(let r=8;r>0;r--){let s='',e=0;for(const f of FILES){const k=B.pos[f+r];if(!k)e++;else{if(e)s+=e;e=0;s+=k[0]==='w'?k[1].toUpperCase():k[1]}}o.push(s+(e||''))}
  const p=B.pos,has=(a,b)=>p[a]===b;let c='';if(has('e1','wk')){if(has('h1','wr'))c+='K';if(has('a1','wr'))c+='Q'}if(has('e8','bk')){if(has('h8','br'))c+='k';if(has('a8','br'))c+='q'}return`${o.join('/')} ${B.turn} ${c||'-'} - 0 1`};
const fromFen=f=>{const p={};load(f).board().flat().forEach(x=>{if(x)p[x.square]=x.color+x.type});B.pos=p;B.turn=f.split(' ')[1]};
function legalPos(){const f=toFen();try{const c=new Chess(f);if(c.isAttacked(kingAt(c,op(B.turn)),B.turn))return'The side that is not to move is in check. Is it the other side’s turn?';if(c.isGameOver())return'The game is already over in this position.';return''}catch(e){const m=String(e.message);return/king/i.test(m)?'Each side needs exactly one king.':/pawn/i.test(m)?'A pawn cannot stand on the first or last rank.':'This position cannot occur. Check the pieces.'}}
function book(){tok++;$('bar').hidden=true;$('pal').hidden=false;const s=Store.pref('setup');if(s&&!Object.keys(B.pos).length)try{fromFen(s)}catch{}drawSetup();drawBook();renderBookLow()}
// the diagrams this person opened from a book
const mini=f=>{let h='';load(f).board().forEach((r,y)=>r.forEach((p,x)=>{if((x+y)%2)h+=`<rect x="${x*40}" y="${y*40}" width="40" height="40"/>`;if(p)h+=`<use href="#${p.color+p.type}" x="${x*40}" y="${y*40}" width="40" height="40"/>`}));return`<svg viewBox="0 0 320 320" aria-hidden="true">${h}</svg>`};
const when=t=>{const d=Store.day(new Date(t));return d===Store.day()?'today':d===Store.plus(-1)?'yesterday':new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short'})};
const fixed=()=>{if(B.cur)Store.restudy(B.cur,{f:toFen()});if(B.cur)renderBookLow()};
lowActs.study=id=>{const x=S.studied[id];if(!x)return;picking++;B.old=null;B.rec=false;B.check=[];B.no=0;B.tool='move';fromFen(x.f);B.cur=id;
  if(PDF&&x.b===title&&x.p!==pg&&x.p<=PDF.numPages)turnTo(x.p);else outline();B.msg=`This position is from page ${x.p}${x.b?' of '+x.b:''}. ${SIDE[B.turn]} is to move.`;drawSetup();drawMsg();$('board').scrollIntoView({block:'nearest'})};
lowActs.unstudy=id=>{Store.restudy(id,{gone:1});if(B.cur===id)B.cur=null;renderBookLow()};
lowActs.allstudy=()=>{B.all=!B.all;renderBookLow()};
function renderBookLow(){const it=Object.entries(S.studied).filter(([,x])=>!x.gone).sort((a,b)=>b[1].t-a[1].t);
  low.innerHTML=(it.length?`<div><h2>Recently studied</h2><p class="small" style="margin-top:6px">Every diagram you tap is kept here, up to the newest 100. It is part of your own progress.</p><ul class="studied">${it.slice(0,B.all?100:12).map(([i,x])=>`<li><button type="button" data-low="study:${i}" aria-label="Open the position from page ${x.p}, ${when(x.t)}">${mini(x.f)}</button><span title="${esc(x.b)}">Page ${x.p}, ${when(x.t)}</span><button type="button" class="link" data-low="unstudy:${i}" aria-label="Remove the position from page ${x.p}">Remove</button></li>`).join('')}</ul>${it.length>12?`<button type="button" class="btn" data-low="allstudy:">${B.all?'Show fewer':`Show all ${it.length}`}</button>`:''}</div>`:'')+
   '<div><h2>Work through your own book here</h2><div class="cols"><div><h3>1. Open the PDF</h3><p>It stays on this device and is not uploaded. The app remembers the file and the page in this browser.</p></div><div><h3>2. Set up a diagram</h3><p>Tap a diagram on the page. The app reads it and puts the position on the board. Compare the two, and correct a piece with the buttons under the board.</p></div><div><h3>3. Play it or keep it</h3><p>Try it against the engine, or save it with your answer. Saved positions join your Review.</p></div></div></div>'}
function drawSetup(){Store.pref('setup',toFen());
  if(B.rec){B.check=[];board.set({fen:toFen(),flip:B.turn==='b',movable:B.turn,dots:s=>moves(load(toFen()),s).map(m=>m.to),legal:(f,t)=>moves(load(toFen()),f).some(m=>m.to===t),onMove:record})}
  else if(B.tool==='move')board.set({fen:toFen(),marks:B.check||[],movable:'any',free:true,onMove:(f,t)=>{B.cur=null;B.pos[t]=B.pos[f];delete B.pos[f];drawSetup()},onOff:s=>{delete B.pos[s];drawSetup();fixed()}});
  else board.set({fen:toFen(),marks:B.check||[],onTap:s=>{if(B.tool==='x'||B.pos[s]===B.tool)delete B.pos[s];else B.pos[s]=B.tool;drawSetup();fixed()}});
  const T=(t,h,l,c='')=>`<button type="button" data-t="${t}" class="${c}" aria-label="${l}" aria-pressed="${B.tool===t}">${h}</button>`;
  $('pal').innerHTML=B.rec?'':['w','b'].map(c=>[...'kqrbnp'].map(p=>T(c+p,pieceSvg(c+p),(c==='w'?'white ':'black ')+NAMES[p])).join('')).join('')+T('move','Move','move pieces','t')+T('x','Erase','erase','t')+`<button type="button" class="t" data-c="empty">Clear</button><button type="button" class="t" data-c="start">Starting position</button>`;$('pal').hidden=B.rec;
  under(`${SIDE[B.turn]} to move`,B.rec?'':'<button type="button" id="side">Change side to move</button>');if($('side'))$('side').onclick=()=>{B.turn=op(B.turn);B.msg='';drawSetup();drawMsg();fixed()}}
$('pal').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.t)B.tool=b.dataset.t;if(b.dataset.c){B.check=[];B.cur=null}if(b.dataset.c==='empty')B.pos={};if(b.dataset.c==='start')fromFen(STARTS[0][1]);B.msg='';drawSetup();drawMsg()});
function drawMsg(){const r=$('bmsg');if(!r)return;r.innerHTML=(B.msg?`<div class="say ${B.no?'no':''}">${esc(B.msg)}</div>`:'')+`<div class="row" style="margin-top:10px">${B.rec?btn('cancel','Cancel'):btn('bplay','Play it','go')+btn('bsave','Save for review')+(B.old?btn('bundo','Undo'):'')}</div>`}
function drawBook(){const ico=(act,sign,name,x='')=>btn(act,`<span aria-hidden="true">${sign}</span>`,'ico',`aria-label="${name}" title="${name}" ${x}`);
  frame(`<div id="tools"><div class="row"><label class="btn" for="file">${PDF?'<span class="xs">Open </span><span class="xl">another </span>PDF':'Open your PDF'}</label><input type="file" id="file" accept="application/pdf,.pdf" style="position:absolute;opacity:0;width:1px;height:1px">
   ${PDF?`${ico('prev','←','Previous page',pg<2?'disabled':'')}<input type="text" inputmode="numeric" id="pgn" aria-label="Page" value="${pg}"><span class="small">of ${PDF.numPages}</span>${ico('nextp','→','Next page',pg>=PDF.numPages?'disabled':'')}${ico('zout','−','Smaller')}${ico('zin','+','Larger')}`:''}</div></div>
   ${PDF?'<div id="pdf"><div id="pg"><canvas id="cv"></canvas><svg id="sel" aria-hidden="true"></svg></div></div>':`<div id="pst"><h2>Your book beside the board</h2><p style="margin-top:12px">Open a chess book from this device and tap a diagram. The position appears on the board, and you can practise it.</p></div>`}<div id="bmsg" class="push" aria-live="polite"></div>`);
  drawMsg();$('file').onchange=e=>{const f=e.target.files[0];if(f)openPdf(f,1,true)};
  if($('cv'))$('cv').onclick=e=>readAt(e.offsetX/$('cv').clientWidth,e.offsetY/$('cv').clientHeight);
  if($('pgn'))$('pgn').onchange=e=>turnTo(+e.target.value||pg);
  acts={prev:()=>turnTo(pg-1),nextp:()=>turnTo(pg+1),zin:()=>{zoom=Math.min(4,zoom*1.3);page()},zout:()=>{zoom=Math.max(.6,zoom/1.3);page()},
    bundo:()=>{if(B.cur&&B.fresh)lowActs.unstudy(B.cur);B.cur=null;B.pos=B.old.pos;B.turn=B.old.turn;B.old=null;B.check=[];B.msg='';B.no=0;outline();drawSetup();drawMsg()},
    bplay:()=>{const p=legalPos();if(p){B.msg=p;B.no=1;return drawMsg()}startGame({fen:toFen(),me:B.turn,name:'From your book'});location.hash='play'},
    bsave:()=>{const p=legalPos();if(p){B.msg=p;B.no=1;return drawMsg()}B.rec=true;B.no=0;B.msg='Now play the answer on the board.';drawSetup();drawMsg()},cancel:()=>{B.rec=false;B.msg='';drawSetup();drawMsg()}};
  if(PDF)page();else restorePdf()}
function record(f,t,p){const fen=toFen(),c=load(fen),m=tryMove(c,f,t,p);if(!m){B.no=1;B.msg=illegal(load(fen),f,t);drawSetup();return drawMsg()}
  Store.addMine({id:'b'+Date.now().toString(36),type:'move',kind:'own',from:'book',fen,a:[uci(m)],ask:`From your book. ${SIDE[B.turn]} to move. Find the move.`,hint:`Look at the ${NAMES[m.piece]} on ${m.from}.`,why:`The answer you saved is ${m.san}.`});
  B.rec=false;B.no=0;B.msg=`Saved with the answer ${m.san}. It comes back in Review tomorrow.`;drawSetup();drawMsg()}
function idb(mode,fn){return new Promise((ok,no)=>{const r=indexedDB.open('chess-book',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onerror=()=>no(r.error);r.onsuccess=()=>{const t=r.result.transaction('f',mode),q=fn(t.objectStore('f'));t.oncomplete=()=>{r.result.close();ok(q.result)};t.onerror=()=>{r.result.close();no(t.error)}}})}
let tried=false;async function restorePdf(){if(tried)return;tried=true;try{const f=await idb('readonly',s=>s.get('pdf'+Store.who));if(f&&!PDF)openPdf(f,Store.pref('page')||1,false)}catch{}}
async function openPdf(f,n,save){const st=t=>{if(view==='book'){if($('pst'))$('pst').innerHTML=`<p>${esc(t)}</p>`;else{B.msg=t;drawMsg()}}};st('Opening the book…');
  try{if(!window.pdfjsLib){await new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/pdf.js';s.onload=ok;s.onerror=()=>no(Error('reader'));document.head.append(s)});
      const w=await(await fetch('vendor/pdf.worker.js')).text();pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([w],{type:'text/javascript'}))}
    const doc=await pdfjsLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise;if(PDF)PDF.destroy();PDF=doc;title=String(f.name||'').replace(/\.pdf$/i,'').slice(0,60);pg=Math.min(Math.max(1,n),doc.numPages);zoom=1;B.msg='';Store.pref('page',pg);
    if(save)idb('readwrite',s=>s.put(f,'pdf'+Store.who)).catch(()=>{});if(view==='book')drawBook()}
  catch(e){console.warn(e);st('That file could not be opened as a PDF. Try another file.')}}
function turnTo(n){picking++;B.msg='';B.no=0;pg=Math.min(Math.max(1,Math.round(n)),PDF.numPages);Store.pref('page',pg);drawBook()}
let job=0,rt=null;async function page(){const my=++job,p=await PDF.getPage(pg);if(my!==job||!$('cv'))return;if(rt){rt.cancel();try{await rt.promise}catch{}}if(my!==job||!$('cv'))return;const cv=$('cv'),w=$('pdf').clientWidth-2,v0=p.getViewport({scale:1}),v=p.getViewport({scale:w/v0.width*zoom}),d=Math.min(devicePixelRatio||1,2);
  cv.width=v.width*d;cv.height=v.height*d;cv.style.width=v.width+'px';cv.style.height=v.height+'px';$('pg').style.width=v.width+'px';rt=p.render({canvasContext:cv.getContext('2d'),viewport:v,transform:[d,0,0,d,0,0]});try{await rt.promise}catch(e){if(e.name!=='RenderingCancelledException')console.warn(e)}}

// tap a diagram: read it from a sharp copy of the page, so the result does not depend on the zoom
let copy=null,net=null,picking=0;
function outline(q){const s=$('sel');if(s)s.innerHTML=q&&copy?`<polygon points="${q.map(p=>p.map(v=>v.toFixed(1)).join()).join(' ')}"/>`:''; if(s&&copy)s.setAttribute('viewBox',`0 0 ${copy.g.w} ${copy.g.h}`)}
async function readAt(x,y){const my=++picking,doc=PDF,n=pg,here=()=>my===picking&&view==='book'&&PDF===doc&&pg===n;B.rec=false;B.no=0;B.msg='Reading the diagram…';outline();drawSetup();drawMsg();
  try{if(!net){const r=await fetch('reader.json');if(!r.ok)throw Error('reader');net=Reader.unpack(await r.json())}
    if(!copy||copy.doc!==doc||copy.n!==n){const p=await doc.getPage(n),v0=p.getViewport({scale:1}),v=p.getViewport({scale:1100/Math.min(v0.width,v0.height)}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;const t=c.getContext('2d',{willReadFrequently:true});await p.render({canvasContext:t,viewport:v}).promise;copy={doc,n,g:Reader.grey(t.getImageData(0,0,c.width,c.height).data,c.width,c.height)}}
    if(!here())return;await new Promise(r=>setTimeout(r,20));const g=copy.g,d=Reader.read(g,net,x*g.w,y*g.h);
    if(!d){B.no=1;B.msg='There is no diagram that I can read at this point. Tap in the middle of a diagram.';return drawMsg()}
    B.old={pos:B.pos,turn:B.turn};B.pos={};for(const q of d.squares)if(q.p!=='.')B.pos[q.s]=(q.p<'a'?'w':'b')+q.p.toLowerCase();B.turn=d.turn;B.tool='move';
    const read=toFen(),s=Store.study(read,{b:title,p:n}),kept=S.studied[s.id].f;B.cur=s.id;B.fresh=s.isNew;renderBookLow();if(kept!==read){fromFen(kept);B.check=[];B.msg='You corrected this diagram before, so the board shows your version.';outline(d.q);drawSetup();return drawMsg()}
    B.check=d.squares.filter(q=>q.sure<.8).map(q=>q.s);const k=B.check;
    B.msg=(d.turn==='b'?'Black is to move, because of the black dot beside the diagram.':'The position is on the board. White is to move.')+(k.length?` Please check ${k.length>6?'the marked squares':k.join(', ')}. I am not sure about ${k.length>1?'them':'it'}.`:' Compare it with the book.');outline(d.q);drawSetup();drawMsg()}
  catch(e){console.warn(e);if(here()){B.no=1;B.msg='The diagram could not be read. You can still set up the position by hand.';drawMsg()}}}

/* ---------- progress ---------- */
function progress(){tok++;$('bar').hidden=$('pal').hidden=true;renderProgress()}
function renderProgress(){
  const known=Object.keys(S.cards).filter(all),solid=known.filter(i=>S.cards[i].ivl>=21).length,days=Object.values(S.log),sum=k=>days.reduce((a,d)=>[a[0]+(d[k]?d[k][0]:0),a[1]+(d[k]?d[k][1]:0)],[0,0]);
  const weak=known.filter(i=>S.cards[i].lapses).sort((a,b)=>strength(a)-strength(b)||S.cards[b].lapses-S.cards[a].lapses)[0];
  const w=weak&&all(weak);if(w)board.set({fen:w.fen,flip:w.fen.split(' ')[1]==='b',stars:w.stars,last:w.last});else board.set({fen:STARTS[0][1]});under(w?'Your most stubborn position':'');
  const c=[['s','Sure'],['u','Fairly sure'],['g','Guessing']].map(([k,n])=>[n,...sum(k)]),any=c.some(x=>x[1]);
  let st=0;for(let i=S.log[Store.day()]?0:1;S.log[Store.plus(-i)];i++)st++;
  frame(`<h2>${known.length?`${known.length} positions in your memory plan`:'Your progress starts with lesson one'}</h2><div class="row" style="gap:28px"><div><p class="big">${solid}</p><p class="small">solid for 3 weeks or more</p></div><div><p class="big">${dueIds().length}</p><p class="small">due today</p></div><div><p class="big">${st}</p><p class="small">days in a row</p></div></div>
   <h3>Can you trust your feeling?</h3>${any?`<div>${c.map(([n,t,o])=>`<div class="br"><span>${n}</span><div><i style="width:${t?o/t*100:0}%"></i></div><span>${t?`${o} of ${t}`:'none yet'}</span></div>`).join('')}</div><p class="small">How often you were right, by how sure you said you were.</p>`:'<p>In Review you say how sure you are before you see the answer. This shows how often that feeling was right.</p>'}
   ${w?`<div class="row push">${btn('try','Try this position','go')}</div>`:known.length?'':`<div class="row push">${btn('learn','Go to the lesson','go')}</div>`}`);
  acts={try:()=>{begin([weak],true);location.hash='review'},learn:()=>location.hash='learn'};
  const fc=[...Array(7)].map((_,i)=>[i?new Date(Store.plus(i)+'T12:00').toLocaleDateString(undefined,{weekday:'long'}):'Today',known.filter(k=>i?S.cards[k].due===Store.plus(i):S.cards[k].due<=Store.day()).length]),mx=Math.max(1,...fc.map(x=>x[1])),mine=Object.values(S.mine).filter(x=>!x.gone);
  low.innerHTML=`<div class="cols"><div><h2>How well each lesson sticks</h2>${steps().map(n=>`<h3>Step ${n}</h3>`+L.filter(l=>l.step===n).map(l=>{const q=l.items.filter(x=>x.type!=='read'),m=q.reduce((a,x)=>a+strength(x.id),0)/q.length;return`<div class="br"><span>${esc(l.title)}</span><div><i style="width:${m*100}%"></i></div><span>${Math.round(m*100)}%</span></div>`}).join('')).join('')}</div>
   <div><h2>Coming up for review</h2>${fc.map(([d,n])=>`<div class="br"><span>${d}</span><div><i style="width:${n/mx*100}%"></i></div><span>${n}</span></div>`).join('')}
   <h2 style="margin-top:36px">Your own positions</h2>${mine.length?mine.slice(-12).reverse().map(x=>`<div class="row" style="justify-content:space-between;border-top:1.5px solid var(--line);padding:8px 0"><span style="flex:1">${x.from==='book'?'From your book':'From a game'}<br><span class="small">${esc(x.why)}</span></span><button type="button" class="btn" data-low="drop:${esc(x.id)}">Remove</button></div>`).join(''):'<p>Mistakes from your games and positions from your book will show up here.</p>'}</div></div>`}

/* ---------- start ---------- */
const views={learn,review,play,book,progress};
function show(){const v=location.hash.slice(1);const n=views[v]?v:'learn';if(n==='progress'||n==='learn'||n!==view)tok++;view=n;document.querySelectorAll('nav a').forEach(a=>a.toggleAttribute('aria-current',a.hash==='#'+n));document.body.dataset.view=n;views[n]()}
function status(){$('sync').textContent=Store.state==='account'?'Your progress is saved to your account.':Store.state==='error'?'Saving to your account failed just now. Your progress is still kept in this browser.':'Your progress is saved in this browser.'}
fetch('lessons.json').then(r=>r.json()).then(d=>{L=d.lessons;L.forEach(l=>l.items.forEach(q=>{if(q.type!=='read')EX[q.id]=q}));Store.onsync=()=>{status();badge();if(view==='progress'||(view==='review'&&!(R&&R.i<R.q.length)))show();if(view==='learn')renderPath();if(view==='book')renderBookLow()};Store.load();status();badge();addEventListener('hashchange',show);show()})
 .catch(e=>{console.error(e);frame('<h2>The lessons did not load</h2><p>Reload the page to try again.</p>')});
}
