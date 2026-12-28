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
  if(it.m===undefined)it.m=q0.type!=='line'&&canMirror(q0)&&Math.random()<.5;const q=it.m?mirror(q0):q0,left=R.q.length-R.i;
  const host={generic:true,ask:!it.retry&&Store.pref('conf')!==false,where:`<div class="where"><span>${R.extra?'Mixed practice':'Review'}</span><span>${left} left</span></div><div class="prog" aria-hidden="true">${R.q.map((x,i)=>`<i class="${i===R.i?'c':x.r===0?'w':x.r?'d':''}"></i>`).join('')}</div>`,
    grade:r=>{it.r=r.ok?1:0;let c=S.cards[it.id];if(!it.retry){R.n++;if(r.ok)R.ok++;Store.count(r.ok,r.sure);if(!R.extra||!r.ok||c.due<=Store.day())c=Store.grade(it.id,r.g)}
      const again=!r.ok&&(it.retry||0)<2;if(again)R.q.splice(Math.min(R.q.length,R.i+4),0,{id:it.id,retry:(it.retry||0)+1});badge();
      return(it.m?'This was the mirror image of the position you learned. ':'')+(again?'You will see it again in a moment.':!r.ok?'Leave it for today. It comes back tomorrow.':R.extra?'':`Next time in ${c.ivl} ${c.ivl===1?'day':'days'}.`)},
    end:()=>{R.i++;if(R.i>=R.q.length)R.done=1;if(view==='review')review()}};
  if(q.type!=='line')return exercise(q,host);
  if(O&&O.host&&O.host.it===it)return drawLine();const w=host.where,{o}=LINE[it.id];startLine(it.id,'test',{...host,it,where:()=>`${w}<p><b>${esc(o.name)}: ${esc(LINE[it.id].l.name)}</b>, you are ${SIDE[o.side]}</p>`})}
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
const mini=f=>{let h='';load(f).board().forEach((r,y)=>r.forEach((p,x)=>{if((x+y)%2)h+=`<rect x="${x*40}" y="${y*40}" width="40" height="40"/>`;if(p)h+=`<use class="p${p.color}" href="#${p.color+p.type}" x="${x*40}" y="${y*40}" width="40" height="40"/>`}));return`<svg viewBox="0 0 320 320" aria-hidden="true">${h}</svg>`};
const when=t=>{const d=Store.day(new Date(t));return d===Store.day()?'today':d===Store.plus(-1)?'yesterday':new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short'})};
const fixed=()=>{if(B.cur)Store.restudy(B.cur,{f:toFen()});if(B.cur)renderBookLow()};
lowActs.study=async id=>{const x=S.studied[id];if(!x)return;const k=x.b!==title&&shelf().find(b=>b.name===x.b);if(k)await openBook(k.id,x.p);if(view!=='book')return;picking++;B.old=null;B.ask=false;B.rec=false;B.check=[];B.no=0;B.tool='move';fromFen(x.f);B.cur=id;
  if(PDF&&x.b===title&&x.p!==pg&&x.p<=PDF.numPages)turnTo(x.p);else outline();B.msg=`This position is from page ${x.p}${x.b?' of '+x.b:''}. ${SIDE[B.turn]} is to move.`;drawSetup();drawMsg();$('board').scrollIntoView({block:'nearest'})};
lowActs.unstudy=id=>{Store.restudy(id,{gone:1});if(B.cur===id)B.cur=null;renderBookLow()};
lowActs.allstudy=()=>{B.all=!B.all;renderBookLow()};
function renderBookLow(){const it=Object.entries(S.studied).filter(([,x])=>!x.gone).sort((a,b)=>b[1].t-a[1].t);
  const bk=shelf().sort((a,b)=>b.t-a.t);
  low.innerHTML=(bk.length?`<div><h2>Your books</h2><p class="small" style="margin-top:6px">Books stay in this browser on this device. They are not uploaded.</p>${Drive.set?`<button type="button" class="btn" style="margin-top:10px" data-low="drive:">Open from Drive</button>`:''}<ul class="books">${bk.map(b=>`<li><span><strong>${esc(b.name)}</strong><span class="small">Page ${b.p} of ${b.n}, ${mb(b.size)}</span></span>${b.id===bookId?'<span class="small">Open now</span>':`<button type="button" class="btn" data-low="book:${esc(b.id)}" aria-label="Open ${esc(b.name)}">Open</button>`}<button type="button" class="link" data-low="dropbook:${esc(b.id)}" aria-label="Remove ${esc(b.name)} from the shelf">Remove</button></li>`).join('')}</ul></div>`:'')+(it.length?`<div><h2>Recently studied</h2><p class="small" style="margin-top:6px">Every diagram you tap is kept here, up to the newest 100. It is part of your own progress.</p><ul class="studied">${it.slice(0,B.all?100:12).map(([i,x])=>`<li><button type="button" data-low="study:${i}" aria-label="Open the position from page ${x.p}, ${when(x.t)}">${mini(x.f)}</button><span title="${esc(x.b)}">Page ${x.p}, ${when(x.t)}</span><button type="button" class="link" data-low="unstudy:${i}" aria-label="Remove the position from page ${x.p}">Remove</button></li>`).join('')}</ul>${it.length>12?`<button type="button" class="btn" data-low="allstudy:">${B.all?'Show fewer':`Show all ${it.length}`}</button>`:''}</div>`:'')+
   '<div><h2>Work through your own book here</h2><div class="cols"><div><h3>1. Open the PDF</h3><p>It stays on this device and is not uploaded. The app keeps the book and your page in this browser, so you can have several books at hand.</p></div><div><h3>2. Set up a diagram</h3><p>Tap a diagram on the page. The app reads it and puts the position on the board. Compare the two, and correct a piece with the buttons under the board.</p></div><div><h3>3. Play it or keep it</h3><p>Try it against the engine, or save it with your answer. Saved positions join your Review.</p></div></div></div>'}
function drawSetup(){Store.pref('setup',toFen());
  if(B.rec){B.check=[];board.set({fen:toFen(),flip:B.turn==='b',movable:B.turn,dots:s=>moves(load(toFen()),s).map(m=>m.to),legal:(f,t)=>moves(load(toFen()),f).some(m=>m.to===t),onMove:record})}
  else if(B.tool==='move')board.set({fen:toFen(),marks:B.check||[],movable:'any',free:true,onMove:(f,t)=>{B.cur=null;B.pos[t]=B.pos[f];delete B.pos[f];drawSetup()},onOff:s=>{delete B.pos[s];drawSetup();fixed()}});
  else board.set({fen:toFen(),marks:B.check||[],onTap:s=>{if(B.tool==='x'||B.pos[s]===B.tool)delete B.pos[s];else B.pos[s]=B.tool;drawSetup();fixed()}});
  const T=(t,h,l,c='')=>`<button type="button" data-t="${t}" class="${c}" aria-label="${l}" aria-pressed="${B.tool===t}">${h}</button>`;
  $('pal').innerHTML=B.rec?'':['w','b'].map(c=>[...'kqrbnp'].map(p=>T(c+p,pieceSvg(c+p),(c==='w'?'white ':'black ')+NAMES[p])).join('')).join('')+T('move','Move','move pieces','t')+T('x','Erase','erase','t')+`<button type="button" class="t" data-c="empty">Clear</button><button type="button" class="t" data-c="start">Starting position</button>`;$('pal').hidden=B.rec;
  under(B.ask?'Who is to move?':`${SIDE[B.turn]} to move`,B.rec?'':'<button type="button" id="side">Change side to move</button>');if($('side'))$('side').onclick=()=>{B.ask=false;B.turn=op(B.turn);B.msg='';drawSetup();drawMsg();fixed()}}
$('pal').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.t)B.tool=b.dataset.t;if(b.dataset.c){B.check=[];B.cur=null;B.ask=false}if(b.dataset.c==='empty')B.pos={};if(b.dataset.c==='start')fromFen(STARTS[0][1]);B.msg='';drawSetup();drawMsg()});
function answerSide(t){B.ask=false;B.turn=t;B.msg=`${SIDE[t]} is to move. Compare the board with the book.`;drawSetup();drawMsg();fixed()}
function drawMsg(){const r=$('bmsg');if(!r)return;r.innerHTML=(B.ask?`<div class="say"><b>Who is to move?</b>${esc(B.msg)}</div><div class="row" style="margin-top:10px">${btn('askw','White','go')}${btn('askb','Black','go')}</div>`:B.msg?`<div class="say ${B.no?'no':''}">${esc(B.msg)}</div>`:'')+`<div class="row" style="margin-top:10px">${B.rec?btn('cancel','Cancel'):btn('bplay','Play it','go')+btn('bsave','Save for review')+(B.old?btn('bundo','Undo'):'')}</div>`}
function drawBook(){const ico=(act,sign,name,x='')=>btn(act,`<span aria-hidden="true">${sign}</span>`,'ico',`aria-label="${name}" title="${name}" ${x}`);
  frame(`<div id="tools"><div class="row"><label class="btn" for="file">${PDF?'<span class="xs">Open </span><span class="xl">another </span>PDF':'Open your PDF'}</label><input type="file" id="file" accept="application/pdf,.pdf" style="position:absolute;opacity:0;width:1px;height:1px">
   ${Drive.set?btn('drive',PDF?'Drive':'Open from Drive',PDF?'dr':'','aria-label="Open a PDF from Google Drive"'):''}${PDF?`${ico('prev','←','Previous page',pg<2?'disabled':'')}<input type="text" inputmode="numeric" id="pgn" aria-label="Page" value="${pg}"><span class="small of">of ${PDF.numPages}</span>${ico('nextp','→','Next page',pg>=PDF.numPages?'disabled':'')}${ico('zout','−','Smaller')}${ico('zin','+','Larger')}${ico('scroll','⇕','Scroll through all pages',`aria-pressed="${rolling()}"`)}${ico('pdark','◐','Dark page',`aria-pressed="${!!Store.pref('pdfdark')}"`)}`:''}</div></div>
   ${PDF?'<div id="pdf" tabindex="0" role="group" aria-label="Book">'+pagesHtml()+'</div>':`<div id="pst"><h2>Your book beside the board</h2><p style="margin-top:12px">Open a chess book from this device and tap a diagram. The position appears on the board, and you can practise it.</p></div>`}<div id="bmsg" class="push" aria-live="polite"></div>`);
  drawMsg();$('file').onchange=e=>{const f=e.target.files[0];if(f)addBook(f)};if(Drive.set)Drive.load().catch(()=>{});
  if($('pdf')){const box=$('pdf');box.onclick=e=>{const p=e.target.closest('.pg');if(!p||!p.firstChild)return;const r=p.getBoundingClientRect();readAt(+p.dataset.n,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)};box.onscroll=scrolled;if(shapes.has(0))box.style.setProperty('--r',shapes.get(0));for(const[n,r]of shapes)if(n&&pgEl(n))pgEl(n).style.setProperty('--r',r);if(spot.n!==pg)spot={n:pg,f:0}}
  if($('pgn'))$('pgn').onchange=e=>turnTo(+e.target.value||pg);
  acts={prev:()=>turnTo(pg-1),nextp:()=>turnTo(pg+1),zin:()=>{zoom=Math.min(4,zoom*1.3);page()},zout:()=>{zoom=Math.max(.6,zoom/1.3);page()},
    scroll:()=>{Store.pref('scroll',!rolling());spot={n:pg,f:0};drawBook();drawMark()},
    pdark:b=>{const on=!Store.pref('pdfdark');Store.pref('pdfdark',on);b.setAttribute('aria-pressed',on);dim()},drive:fromDrive,askw:()=>answerSide('w'),askb:()=>answerSide('b'),
    bundo:()=>{B.ask=false;if(B.cur&&B.fresh)lowActs.unstudy(B.cur);B.cur=null;B.pos=B.old.pos;B.turn=B.old.turn;B.old=null;B.check=[];B.msg='';B.no=0;outline();drawSetup();drawMsg()},
    bplay:()=>{if(B.ask)return drawMsg(1);const p=legalPos();if(p){B.msg=p;B.no=1;return drawMsg()}startGame({fen:toFen(),me:B.turn,name:'From your book'});location.hash='play'},
    bsave:()=>{if(B.ask)return drawMsg(1);const p=legalPos();if(p){B.msg=p;B.no=1;return drawMsg()}B.rec=true;B.no=0;B.msg='Now play the answer on the board.';drawSetup();drawMsg()},cancel:()=>{B.rec=false;B.msg='';drawSetup();drawMsg()}};
  if(PDF){page();watch.disconnect();watch.observe($('pdf'))}else restorePdf()}
let seenW=0,wait=0;const watch=new ResizeObserver(e=>{const w=Math.round(e[0].contentRect.width);if(w===seenW||!$('pdf'))return;seenW=w;stay();clearTimeout(wait);wait=setTimeout(()=>{if(PDF)page()},150)});
new ResizeObserver(()=>panel.classList.toggle('wide',panel.clientWidth>1080)).observe(panel);
function record(f,t,p){const fen=toFen(),c=load(fen),m=tryMove(c,f,t,p);if(!m){B.no=1;B.msg=illegal(load(fen),f,t);drawSetup();return drawMsg()}
  Store.addMine({id:'b'+Date.now().toString(36),type:'move',kind:'own',from:'book',fen,a:[uci(m)],ask:`From your book. ${SIDE[B.turn]} to move. Find the move.`,hint:`Look at the ${NAMES[m.piece]} on ${m.from}.`,why:`The answer you saved is ${m.san}.`});
  B.rec=false;B.no=0;B.msg=`Saved with the answer ${m.san}. It comes back in Review tomorrow.`;drawSetup();drawMsg()}
function idb(mode,fn){return new Promise((ok,no)=>{const r=indexedDB.open('chess-book',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onerror=()=>no(r.error);r.onsuccess=()=>{const t=r.result.transaction('f',mode),q=(()=>{try{return fn(t.objectStore('f'))}catch(e){t.abort();r.result.close();no(e)}})();t.oncomplete=()=>{r.result.close();ok(q.result)};t.onabort=t.onerror=()=>{r.result.close();no(t.error||(q&&q.error)||Error('storage'))}}})}
// The shelf: every PDF that was opened stays in this browser, with its last page. Nothing is uploaded.
let tried=false,bookId=null;
const shelf=()=>Store.pref('shelf')||[],bookKey=id=>'book'+Store.who+':'+id;
const setBook=(id,o)=>{const l=shelf(),x=l.find(b=>b.id===id);if(x){Object.assign(x,o);Store.pref('shelf',l)}};
const nameOf=f=>String(f.name||'Book').replace(/\.pdf$/i,'').slice(0,60);
const mb=n=>n<1e6?'less than 1 MB':`${Math.round(n/1e6)} MB`;
async function restorePdf(){if(tried)return;tried=true;try{
    if(!shelf().length){const f=await idb('readonly',s=>s.get('pdf'+Store.who));if(f){await addBook(f,Store.pref('page')||1);if(shelf().length)idb('readwrite',s=>s.delete('pdf'+Store.who)).catch(()=>{});return}}
    const b=shelf().sort((a,b)=>b.t-a.t)[0];if(b&&!PDF)await openBook(b.id)}catch(e){console.warn(e)}}
async function addBook(f,n){const id=(nameOf(f)+'-'+f.size).replace(/[^\w-]+/g,'_'),old=shelf().find(b=>b.id===id);
  if(old)n=old.p;if(!await openPdf(f,n||1))return false;bookId=id;
  if(old)setBook(id,{t:Date.now()});
  else try{await idb('readwrite',s=>s.put(f,bookKey(id)));Store.pref('shelf',[...shelf(),{id,name:nameOf(f),size:f.size,p:pg,n:PDF.numPages,t:Date.now()}]);if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}
    catch(e){console.warn('shelf',e);if(bookId===id)bookId=null;B.no=1;B.msg=`You can use this book now, but this browser has no room to keep it (${mb(f.size)}). ${shelf().length?'Remove a book from the shelf, then open this one again.':'Free some space on this device, then open it again.'}`;if(view==='book')drawMsg()}
  if(view==='book')renderBookLow();return true}
const DSAY={load:'Google Drive could not be reached. Check your internet, then try again.',popup:'Your browser blocked the Google window. Allow pop-ups for this page, then try again.',closed:'The Google window was closed, so nothing was opened.',access:'Without your permission the app cannot open a file from Drive.',get:'Google did not hand over that file. Try again, or download it and open it from this device.'};
let fetching=false;async function fromDrive(){if(fetching)return;fetching=true;const show=(t,no)=>{B.ask=false;B.no=no?1:0;B.msg=t;if(view==='book')drawMsg()};
  try{const f=await Drive.pick(t=>show(t));if(f)await addBook(f)}catch(e){console.warn('drive',e);show(DSAY[e.message]||DSAY.get,1)}fetching=false}
async function openBook(id,n){const b=shelf().find(b=>b.id===id);if(!b)return false;let f;try{f=await idb('readonly',s=>s.get(bookKey(id)))}catch(e){console.warn(e)}
  if(!f){Store.pref('shelf',shelf().filter(x=>x.id!==id));B.no=1;B.msg=`This browser no longer has “${b.name}”. Open the file again.`;if(view==='book'){drawMsg();renderBookLow()}return false}
  if(!await openPdf(f,n||b.p))return false;bookId=id;title=b.name;setBook(id,{t:Date.now(),p:pg});if(view==='book')renderBookLow();return true}
lowActs.drive=()=>{fromDrive();$('panel').scrollIntoView({block:'nearest'})};
lowActs.book=async id=>{if(await openBook(id)&&view==='book')$('panel').scrollIntoView({block:'nearest'})};
lowActs.dropbook=async id=>{try{await idb('readwrite',s=>s.delete(bookKey(id)))}catch(e){console.warn(e);B.no=1;B.msg='The book could not be removed. Try again.';return drawMsg()}
  Store.pref('shelf',shelf().filter(b=>b.id!==id));if(bookId===id){bookId=null;if(PDF)PDF.destroy();PDF=null;title='';B.msg='';if(view==='book')drawBook()}if(view==='book')renderBookLow()};
let opening=0;async function openPdf(f,n){const my=++opening;const st=t=>{if(view==='book'){if($('pst'))$('pst').innerHTML=`<p>${esc(t)}</p>`;else{B.msg=t;drawMsg()}}};st('Opening the book…');
  try{if(!window.pdfjsLib){await new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/pdf.js';s.onload=ok;s.onerror=()=>no(Error('reader'));document.head.append(s)});
      const w=await(await fetch('vendor/pdf.worker.js')).text();pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([w],{type:'text/javascript'}))}
    const doc=await pdfjsLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise;if(my!==opening){doc.destroy();return false}if(PDF)PDF.destroy();PDF=doc;bookId=null;title=nameOf(f);pg=Math.min(Math.max(1,n),doc.numPages);zoom=1;shapes=new Map();mark=null;copies=[];spot={n:pg,f:0};B.msg='';B.no=0;if(view==='book')drawBook();return true}
  catch(e){console.warn(e);st('That file could not be opened as a PDF. Try another file.');return false}}
function turnTo(n){picking++;B.ask=false;B.msg='';B.no=0;pg=Math.min(Math.max(1,Math.round(n)),PDF.numPages);if(bookId)setBook(bookId,{p:pg});if(rolling()&&$('pdf')){outline();spot={n:pg,f:0};stay();navRow();want();drawMsg()}else{mark=null;spot={n:pg,f:0};drawBook()}renderBookLow()}

// The pages. In page view the box holds one page, in scroll view all of them. Only pages near the window are drawn, so a long book stays light.
const rolling=()=>!!Store.pref('scroll'),pgEl=n=>document.querySelector(`#pdf .pg[data-n="${n}"]`),pagesHtml=()=>(rolling()?Array.from({length:PDF.numPages},(_,i)=>i+1):[pg]).map(n=>`<div class="pg" data-n="${n}"></div>`).join('');
let spot={n:1,f:0},shapes=new Map(),mark=null,saving=0; // spot: the page at the top of the window, and how far down it
const stay=()=>{const e=pgEl(spot.n);if(e)$('pdf').scrollTop=e.offsetTop+spot.f*e.offsetHeight};
// the last page that starts above y
function pageAt(y){const l=$('pdf').children;let a=0,b=l.length-1;while(a<b){const m=(a+b+1)>>1;if(l[m].offsetTop<=y)a=m;else b=m-1}return l[a]}
function navRow(){const i=$('pgn');if(!i)return;if(document.activeElement!==i)i.value=pg;panel.querySelector('[data-act=prev]').disabled=pg<2;panel.querySelector('[data-act=nextp]').disabled=pg>=PDF.numPages}
function scrolled(){const box=$('pdf');if(!box||!PDF)return;const e=pageAt(box.scrollTop+1);spot={n:+e.dataset.n,f:(box.scrollTop-e.offsetTop)/(e.offsetHeight||1)};if(!rolling())return;
  const n=box.scrollTop+box.clientHeight>=box.scrollHeight-2?PDF.numPages:+pageAt(box.scrollTop+box.clientHeight*.4).dataset.n;if(n!==pg){pg=n;navRow();clearTimeout(saving);saving=setTimeout(()=>{if(bookId&&PDF){setBook(bookId,{p:pg});if(view==='book')renderBookLow()}},400)}want()}
const near=(box,e,k)=>e.offsetTop<box.scrollTop+box.clientHeight*(1+k)&&e.offsetTop+e.offsetHeight>box.scrollTop-box.clientHeight*k;
const drawnPages=()=>[...document.querySelectorAll('#pdf .pg')].filter(e=>e.firstChild);
// draws the pages near the window one after another, the nearest first, and clears those far away
async function want(){const box=$('pdf');if(!box||!PDF)return;const doc=PDF;
  for(const e of drawnPages())if(!near(box,e,3)){e.innerHTML='';e.w=0}
  if(box.at&&!near(box,box.at,1.2)&&box.task)box.task.cancel();if(box.busy)return;box.busy=true;
  for(;;){if($('pdf')!==box||PDF!==doc)break;const mid=box.scrollTop+box.clientHeight/2,far=e=>Math.abs(e.offsetTop+e.offsetHeight/2-mid),l=[];
    for(let e=pageAt(box.scrollTop-box.clientHeight);e&&near(box,e,1);e=e.nextElementSibling)if(e.w!==e.clientWidth)l.push(e);if(!l.length)break;
    box.at=l.sort((a,b)=>far(a)-far(b))[0];await drawPage(box,box.at,doc)}
  box.busy=false}
async function drawPage(box,el,doc){const n=+el.dataset.n;try{const p=await doc.getPage(n);if(!el.isConnected)return;const v0=p.getViewport({scale:1}),r=v0.width/v0.height;
    if(!shapes.has(0)){shapes.set(0,r);box.style.setProperty('--r',r);stay()}
    if(Math.abs((shapes.get(n)||shapes.get(0))-r)>.002){shapes.set(n,r);el.style.setProperty('--r',r);if(n<=spot.n)stay()}
    const w=el.clientWidth,h=w/r,v=p.getViewport({scale:w/v0.width}),d=Math.min(devicePixelRatio||1,2,Math.sqrt((rolling()?6e6:16e6)/(w*h))),c=document.createElement('canvas');c.width=v.width*d;c.height=v.height*d;
    box.task=p.render({canvasContext:c.getContext('2d'),viewport:v,transform:[d,0,0,d,0,0]});try{await box.task.promise}finally{box.task=null}
    if(!el.isConnected)return;el.w=w;if(el.firstChild)el.firstChild.replaceWith(c);else{el.innerHTML='<svg class="dim" aria-hidden="true"></svg><svg class="sel" aria-hidden="true"></svg>';el.prepend(c);drawMark()}dim()}
  catch(e){if(e.name==='RenderingCancelledException')return;console.warn(e);el.w=el.clientWidth}}
function page(){const box=$('pdf');if(!box)return;box.style.setProperty('--zoom',zoom);stay();if(box.task)box.task.cancel();want()}

// a sharp copy of a page in its own colours, for reading, and all diagrams on it, found in the background
let copies=[];
async function getCopy(doc,n){const have=()=>copies.find(c=>c.doc===doc&&c.n===n);if(have())return have();const p=await doc.getPage(n),v0=p.getViewport({scale:1}),v=p.getViewport({scale:1100/Math.min(v0.width,v0.height)}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;const t=c.getContext('2d',{willReadFrequently:true});await p.render({canvasContext:t,viewport:v}).promise;
  if(have())return have();const o={doc,n,p,v,g:Reader.grey(t.getImageData(0,0,c.width,c.height).data,c.width,c.height),boards:[]};c.width=c.height=0;copies=[o,...copies.filter(c=>c.doc===doc)].slice(0,8);return o}
let worker=null,code=null;
function findBoards(c){return c.finding=c.finding||(async()=>{code=code||URL.createObjectURL(new Blob([await(await fetch('reader.js')).text()],{type:'text/javascript'}));if(worker)worker.stop();c.boards=[];
  await new Promise((ok,no)=>{const w=new Worker(code);worker={stop:()=>{w.terminate();worker=null;c.finding=null;ok()}};w.onerror=e=>no(Error(e.message));w.onmessage=e=>{if(e.data.done){w.terminate();worker=null;return ok()}c.boards.push(e.data);drawDim(c.n)};w.postMessage(c.g)})})().catch(e=>console.warn('diagrams',e))}
// dark page: a pale layer that turns the colours round, with holes so that the diagrams keep their own colours
let dims=0;async function dim(){const my=++dims,doc=PDF,box=$('pdf');if(!box)return;const on=!!Store.pref('pdfdark');box.classList.toggle('dark',on);const l=drawnPages().map(e=>+e.dataset.n);l.forEach(drawDim);if(!on||!doc)return;
  const seen=n=>{const e=pgEl(n);return e&&near(box,e,.2)};
  for(const n of l.sort((a,b)=>Math.abs(a-pg)-Math.abs(b-pg)))if(seen(n))try{const c=await getCopy(doc,n);if(my!==dims||PDF!==doc)return;drawDim(n);await findBoards(c);if(my!==dims||PDF!==doc)return}catch(e){console.warn(e)}}
function drawDim(n){const e=pgEl(n),d=e&&e.querySelector('.dim');if(!d)return;if(!Store.pref('pdfdark')){d.innerHTML='';return}
  const c=copies.find(c=>c.doc===PDF&&c.n===n),w=c?c.g.w:100,h=c?c.g.h:100;d.setAttribute('viewBox',`0 0 ${w} ${h}`);d.setAttribute('preserveAspectRatio','none');
  const hole=({q,dot})=>{const e=(q[1][0]-q[0][0])*.02,r=dot?e*7:e;return`M${q[0][0]-e} ${q[0][1]-e}L${q[1][0]+r} ${q[1][1]-e}L${q[2][0]+r} ${q[2][1]+e}L${q[3][0]-e} ${q[3][1]+e}Z`};
  d.innerHTML=`<path fill="#e9e3e0" fill-rule="evenodd" d="M0 0H${w}V${h}H0Z${c?c.boards.map(hole).join(''):''}"/>`}

// who is to move: look at the words around the diagram, and compare the moves with the pieces on the board
const MOVE='(?:O-O-O|O-O|0-0-0|0-0|(?:([^\\s\\w.,;()]|[KQRBNSTDL])\\s?)?([a-h]?[1-8]?)[x:]?([a-h][1-8])(?:=?[QRBN])?)(?:[+#!?]|e\\.p\\.)*';
const NUMBERED=new RegExp(`(\\d{1,3})\\s*(\\.\\s?\\.\\s?\\.|…|\\.\\s?…|\\.)\\s*(${MOVE})(?:\\s+(${MOVE})(?![\\w.]))?`,'g');
const FIG={'♔':'K','♕':'Q','♖':'R','♗':'B','♘':'N','♚':'K','♛':'Q','♜':'R','♝':'B','♞':'N','♙':'','♟':''};
async function wordsAround(c,q){const t=await c.p.getTextContent(),u=c.v.scale,w=c.g.w,top=Math.min(q[0][1],q[1][1]),bottom=Math.max(q[2][1],q[3][1]),h=bottom-top,mid=(q[0][0]+q[1][0])/2;
  let it=t.items.filter(i=>i.str&&i.str.trim()).map(i=>{const[x,y]=c.v.convertToViewportPoint(i.transform[4],i.transform[5]);return{s:i.str.replace(/[♔-♟]/g,f=>FIG[f]),x,y,x1:x+i.width*u}}).filter(i=>!(i.y>top-h*.02&&i.y<bottom+h*.03&&i.x1>q[0][0]-h*.12&&i.x<q[1][0]+h*.05));
  if(!it.length)return null;const cross=it.filter(i=>i.x<w*.47&&i.x1>w*.53).length;
  // two columns: keep the one with the diagram
  if(cross<3&&Math.abs(mid-w/2)>w*.12&&it.some(i=>i.x>w*.5&&i.x1-i.x>w*.2)&&it.some(i=>i.x1<w*.5&&i.x1-i.x>w*.2))it=it.filter(i=>((i.x+i.x1)/2<w/2)===(mid<w/2));
  const text=l=>{const rows=[];for(const i of l.sort((a,b)=>a.y-b.y)){const r=rows[rows.length-1];if(r&&Math.abs(r.y-i.y)<8)r.i.push(i);else rows.push({y:i.y,i:[i]})}return rows.map(r=>r.i.sort((a,b)=>a.x-b.x).reduce((s,i)=>s+(s&&i.x-r.e>2?' ':'')+(r.e=i.x1,i.s),''))};
  return{above:text(it.filter(i=>i.y<=top)),below:text(it.filter(i=>i.y>top))}}
function sideFromWords(t){const said=[...t.above.slice(-2).reverse(),...t.below.slice(0,2)].map(l=>/\b(white|black)\s+(?:is\s+)?to\s+(?:move|play)\b/i.exec(l)).find(Boolean);if(said)return{turn:said[1][0].toLowerCase(),why:`the book says “${said[0]}”`};
  const type=k=>!k?'p':/[KQRBN]/.test(k)?k.toLowerCase():null; // null: a letter or sign of another language or font
  const stands=(m,k,to,col)=>{if(/^[O0]-/.test(m)){const r=col==='w'?1:8,g=/^[O0]-[O0]-/.test(m)?'c':'g';return B.pos[g+r]===col+'k'}const p=B.pos[to],y=type(k);return!!p&&p[0]===col&&(y===null||p[1]===y||/=/.test(m))};
  let before=null,after=null;
  for(const m of[...t.above.slice(-12).join(' ').matchAll(NUMBERED)].reverse()){const black=m[2]!=='.',second=!black&&m[7],col=black||second?'b':'w',mv=second?m[7]:m[3];if(stands(mv,second?m[8]:m[4],second?m[10]:m[6],col)){before={turn:op(col),why:`the last move above the diagram is ${m[1]}${col==='b'?'…':'.'}${mv}`};break}}
  const n=[...t.below.slice(0,12).join(' ').matchAll(NUMBERED)][0];if(n){const col=n[2]==='.'?'w':'b',f=toFen().split(' ');f[1]=col;f[2]=f[2]==='-'?'-':f[2];try{const y=type(n[4]);if(moves(load(f.join(' '))).some(x=>/^[O0]-/.test(n[3])?x.san.replace(/[+#]/,'')===n[3].replace(/0/g,'O').replace(/[+#!?]/g,''):x.to===n[6]&&(y===null||x.piece===y)))after={turn:col,why:`the next move in the text is ${n[1]}${col==='b'?'…':'.'}${n[3]}`}}catch{}}
  return before&&after&&before.turn!==after.turn?null:before||after}
async function whoMoves(c,d,here){if(d.dot){if(bookId)setBook(bookId,{dots:1});return{turn:'b',why:'there is a black dot beside the diagram'}}
  let t=null;try{t=await wordsAround(c,d.q)}catch(e){console.warn(e)}const s=t&&sideFromWords(t);if(s)return s;
  const p=load(toFen()),inCheck=['w','b'].filter(x=>{const k=kingAt(p,x);return k&&p.isAttacked(k,op(x))});if(inCheck.length===1)return{turn:inCheck[0],why:'the king is in check'};
  const b=bookId&&shelf().find(b=>b.id===bookId);if(b&&b.dots)return{turn:'w',why:'there is no black dot beside the diagram'};
  if(t)return null;B.msg='Looking for who is to move…';drawMsg();await findBoards(c);if(!here())return null;
  if(c.boards.some(b=>b.dot)){if(bookId)setBook(bookId,{dots:1});return{turn:'w',why:'only other diagrams on this page have a black dot'}}return null}

// tap a diagram: read it from a sharp copy of the page, so the result does not depend on the zoom
let net=null,picking=0;
function outline(q,c){mark=q?{n:c.n,q,w:c.g.w,h:c.g.h}:null;drawMark()}
function drawMark(){document.querySelectorAll('#pdf .sel').forEach(s=>s.innerHTML='');const s=mark&&pgEl(mark.n)&&pgEl(mark.n).querySelector('.sel');if(!s)return;s.setAttribute('viewBox',`0 0 ${mark.w} ${mark.h}`);s.innerHTML=`<polygon points="${mark.q.map(p=>p.map(v=>v.toFixed(1)).join()).join(' ')}"/>`}
async function readAt(n,x,y){const my=++picking,doc=PDF,here=()=>my===picking&&view==='book'&&PDF===doc&&(rolling()||pg===n);B.rec=false;B.ask=false;B.no=0;B.msg='Reading the diagram…';outline();drawSetup();drawMsg();
  try{if(!net){const r=await fetch('reader.json');if(!r.ok)throw Error('reader');net=Reader.unpack(await r.json())}
    const cp=await getCopy(doc,n);
    if(!here())return;await new Promise(r=>setTimeout(r,20));const g=cp.g,d=Reader.read(g,net,x*g.w,y*g.h);
    if(!d){B.no=1;B.msg='There is no diagram that I can read at this point. Tap in the middle of a diagram.';return drawMsg()}
    B.old={pos:B.pos,turn:B.turn};B.pos={};for(const q of d.squares)if(q.p!=='.')B.pos[q.s]=(q.p<'a'?'w':'b')+q.p.toLowerCase();B.turn='w';B.tool='move';outline(d.q,cp);drawSetup();
    const who=await whoMoves(cp,d,here);if(!here())return;B.turn=who?who.turn:'w';B.ask=!who;
    const read=toFen(),s=Store.study(read,{b:title,p:n}),kept=S.studied[s.id].f;B.cur=s.id;B.fresh=s.isNew;renderBookLow();if(kept!==read){fromFen(kept);B.ask=false;B.check=[];B.msg='You corrected this diagram before, so the board shows your version.';outline(d.q,cp);drawSetup();return drawMsg()}
    B.check=d.squares.filter(q=>q.sure<.8).map(q=>q.s);const k=B.check;
    B.msg=(who?`${SIDE[who.turn]} is to move, because ${who.why}.`:'I could not see it in the book.')+(k.length?` Please check ${k.length>6?'the marked squares':k.join(', ')}. I am not sure about ${k.length>1?'them':'it'}.`:who?' Compare the board with the book.':'');outline(d.q,cp);drawSetup();drawMsg()}
  catch(e){console.warn(e);if(here()){B.no=1;B.msg='The diagram could not be read. You can still set up the position by hand.';drawMsg()}}}

// the divider between the board and the book: drag it, use the arrow keys, or double click to go back
{const bar=$('split'),main=document.querySelector('main'),lim=()=>[260,Math.max(260,Math.min(main.clientWidth-380,innerHeight-170))];
  const put=(w,keep)=>{const[a,b]=lim();w=Math.round(Math.max(a,Math.min(b,w)));main.style.setProperty('--bw',w+'px');bar.setAttribute('aria-valuenow',Math.round((w-a)/Math.max(1,b-a)*100));if(keep)Store.pref('split',w)};
  const back=()=>{const w=Store.pref('split');if(w)put(w)};
  bar.onpointerdown=e=>{if(e.button)return;e.preventDefault();bar.setPointerCapture(e.pointerId);const x=e.clientX,w=$('boardwrap').clientWidth;bar.onpointermove=e=>put(w+e.clientX-x);bar.onpointerup=bar.onpointercancel=()=>{bar.onpointermove=bar.onpointerup=bar.onpointercancel=null;put($('boardwrap').clientWidth,1)}};
  bar.onkeydown=e=>{const d={ArrowLeft:-30,ArrowRight:30}[e.key];if(d){e.preventDefault();put($('boardwrap').clientWidth+d,1)}};
  bar.ondblclick=()=>{Store.pref('split',null);main.style.removeProperty('--bw')};addEventListener('resize',back);back()}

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
  low.innerHTML=`<div class="cols"><div><h2>How well each lesson sticks</h2>${OP.length?'<h3>Openings</h3>'+OP.map(o=>{const m=o.lines.reduce((a,l)=>a+strength(l.id),0)/o.lines.length;return`<div class="br"><span>${esc(o.name)}</span><div><i style="width:${m*100}%"></i></div><span>${Math.round(m*100)}%</span></div>`}).join(''):''}${steps().map(n=>`<h3>Step ${n}</h3>`+L.filter(l=>l.step===n).map(l=>{const q=l.items.filter(x=>x.type!=='read'),m=q.reduce((a,x)=>a+strength(x.id),0)/q.length;return`<div class="br"><span>${esc(l.title)}</span><div><i style="width:${m*100}%"></i></div><span>${Math.round(m*100)}%</span></div>`}).join('')).join('')}</div>
   <div><h2>Coming up for review</h2>${fc.map(([d,n])=>`<div class="br"><span>${d}</span><div><i style="width:${n/mx*100}%"></i></div><span>${n}</span></div>`).join('')}
   <h2 style="margin-top:36px">Your own positions</h2>${mine.length?mine.slice(-12).reverse().map(x=>`<div class="row" style="justify-content:space-between;border-top:1.5px solid var(--line);padding:8px 0"><span style="flex:1">${x.from==='book'?'From your book':'From a game'}<br><span class="small">${esc(x.why)}</span></span><button type="button" class="btn" data-low="drop:${esc(x.id)}">Remove</button></div>`).join(''):'<p>Mistakes from your games and positions from your book will show up here.</p>'}</div></div>`}

/* ---------- openings ---------- */
let OP=[],O=null; // O: {op, line, mode: learn|test, i (half-moves played), miss, help, wrong, msg, host}
const LINE={},meWhite=o=>o.side==='w';
const lineAt=(l,n)=>{const c=new Chess();for(const[s]of l.moves.slice(0,n))c.move(s);return c};
const sanList=(ms,n)=>ms.slice(0,n).map(([s],i)=>i%2?s:`${i/2+1}. ${s}`).join(' ');
const lineState=l=>{const c=S.cards[l.id];return c?`Known: ${Math.round(strength(l.id)*100)}%`:(S.seen[l.id.split('-')[0]]||{})[l.id]?'Learned, not yet tested':l.about};
function openings(){$('bar').hidden=$('pal').hidden=true;if(O&&!O.host)return drawLine();
  tok++;O=null;const o=OP.find(x=>x.id===Store.pref('opening'))||OP[0];
  if(!o){frame('<h2>The openings did not load</h2><p>Reload the page to try again.</p>');low.innerHTML='';return}
  const l=o.lines[0],n=Math.min(l.moves.length,8),c=lineAt(l,n),h=c.history({verbose:true}).pop();board.set({fen:c.fen(),flip:!meWhite(o),last:[h.from,h.to]});under(esc(sanList(l.moves,n)));
  const nx=o.lines.find(l=>!S.cards[l.id])||o.lines[0];
  frame(`<div class="where"><span>For ${SIDE[o.side]}</span></div><h2>${esc(o.name)}</h2><ul>${o.ideas.map(k=>`<li>${esc(k)}</li>`).join('')}</ul><div>${o.lines.map(l=>`<button type="button" class="btn wide ln" data-act="line" data-id="${l.id}"><b>${esc(l.name)}</b><span class="small">${esc(lineState(l))}</span></button>`).join('')}</div><div class="row push">${btn('go',S.cards[nx.id]?'Go through it again':'Learn the next line','go')}</div>`);
  acts={line:b=>startLine(b.dataset.id,'learn'),go:()=>startLine(nx.id,'learn')};renderOpLow(o)}
function renderOpLow(cur){low.innerHTML=`<div><h2>Openings</h2>${['w','b'].map(s=>`<h3 class="part">You play ${SIDE[s]}</h3><ol class="path">${OP.filter(o=>o.side===s).map(o=>{const k=o.lines.filter(l=>S.cards[l.id]).length;return`<li><button type="button" data-low="opening:${o.id}" ${o===cur?'aria-current="true"':''}>${pieceSvg({italian:'wb',queens:'wq',carokann:'bb',qgd:'bn'}[o.id]||s+'p')}<span><strong>${esc(o.name)}</strong><span class="small">${k?`${k} of ${o.lines.length} lines tested`:esc(o.about)}</span></span></button></li>`}).join('')}</ol>`).join('')}<p class="small" style="margin-top:20px">Learn the idea of each move, not only the order. In a real game people leave the line sooner or later, and then the ideas help you.</p></div>`}
lowActs.opening=id=>{O=null;Store.pref('opening',id);openings();$('board').scrollIntoView({block:'nearest'})};
function startLine(id,mode,host){tok++;const{l,o}=LINE[id];if(!host)Store.pref('opening',o.id);O={op:o,line:l,mode,i:0,miss:0,help:0,tries:0,msg:'',host};drawLine()}
function drawLine(){const my=++tok,{op,line,mode,host}=O,ms=line.moves,c=lineAt(line,O.i),h=c.history({verbose:true}).pop(),test=mode==='test',mine=c.turn()===op.side,done=O.i>=ms.length;
  const base={fen:c.fen(),flip:!meWhite(op),last:h&&[h.from,h.to],check:checked(c)};
  const top=host?host.where():`<div class="where"><span>${esc(op.name)}: ${esc(line.name)}</span><span>${test?'From memory':'Learning'}</span></div><div class="prog" aria-hidden="true">${ms.map((_,i)=>i%2===(meWhite(op)?0:1)?`<i class="${i<O.i?'d':i===O.i?'c':''}"></i>`:'').join('')}</div>`;
  under(done?'End of the line':mine?'Your move':`${SIDE[op.side==='w'?'b':'w']} to move`);
  if(done){board.set(base);return endLine(top)}
  if(!mine){board.set(base);frame(`${top}<p class="moves">${esc(sanList(ms,O.i))||'No moves yet.'}</p><div aria-live="polite">${O.msg}</div>`);acts={};
    setTimeout(()=>{if(my!==tok)return;O.i++;if(!test)O.msg='';drawLine();const x=board.o.last;if(x)board.slide(x[0],x[1])},O.i?700:400);return}
  const x=c.move(ms[O.i][0]);c.undo();const prev=O.i?ms[O.i-1]:null,them=SIDE[op.side==='w'?'b':'w'];
  board.set({...base,movable:op.side,dots:s=>moves(c,s).map(m=>m.to),legal:(f,t)=>moves(c,f).some(m=>m.to===t),arrows:!test||O.shown?[x.from+x.to]:[],marks:test&&O.help===1?[x.from]:[],
    onMove:(f,t,p)=>{if(my!==tok)return;const d=load(c.fen()),m=tryMove(d,f,t,p);if(!m){O.msg=`<div class="say no"><b>That move is not allowed</b>${esc(illegal(c,f,t))}</div>`;return drawLine()}
      if(m.san===x.san)return right();
      if(!test){O.msg=`<div class="say no"><b>This line goes with ${esc(x.san)}</b>Follow the arrow. You can try other moves later against the engine.</div>`;return drawLine()}
      O.tries++;O.miss++;const alt=op.lines.some(l=>l!==line&&l.moves.length>O.i&&l.moves[O.i][0]===m.san&&l.moves.slice(0,O.i).every((z,i)=>z[0]===ms[i][0]));
      O.msg=`<div class="say no"><b>${alt?`${esc(m.san)} belongs to another line`:`Not ${esc(m.san)} here`}</b>${alt?'It is a good move too, but look for the one of this line.':'It may be playable, but this line goes another way. What is your plan here?'}</div>`;drawLine()}});
  const right=()=>{O.msg=test?`<div class="say ok"><b>${esc(x.san)}${O.tries||O.help?'':' is right'}</b>${esc(ms[O.i][1])}</div>`:'';O.i++;O.tries=0;O.help=0;O.shown=0;drawLine();board.slide(x.from,x.to)};
  frame(`${top}<p class="moves">${esc(sanList(ms,O.i))||'No moves yet.'}</p>${test?`<p class="ask">${prev?`${them} played ${esc(prev[0])}. What do you play?`:'Play the first move of the line.'}</p><div aria-live="polite">${O.msg}</div>`
     :`<div aria-live="polite">${prev?`<p><b>${them} plays ${esc(prev[0])}.</b> ${esc(prev[1])}</p>`:''}<p class="ask" style="margin-top:12px">You play ${esc(x.san)}</p><p>${esc(ms[O.i][1])}</p>${O.msg}</div>`}
     <div class="row push">${test?btn('hint',O.help?'Show the move':'Hint'):btn('do','Play it for me','go')+(O.i>1?btn('back','Back'):'')}${host?'':btn('stop','All lines')}</div>`);
  acts={do:right,back:()=>{O.i-=2;O.msg='';drawLine()},stop:()=>{O=null;openings()},
    hint:()=>{O.miss++;O.help++;if(O.help>1){O.shown=1;O.msg=`<div class="say"><b>${esc(x.san)}</b>${esc(ms[O.i][1])}</div>`}else O.msg=`<div class="say"><b>Hint</b>Look at your ${NAMES[x.piece]} on ${x.from}.</div>`;drawLine()}}}
function endLine(top){const{op,line,mode,miss,host}=O,test=mode==='test',ok=!miss,id=op.id,fen=lineAt(line,line.moves.length).fen();let note='';
  if(!O.graded){O.graded=1;if(!test)Store.lesson(id,{[line.id]:1});else if(host)O.note=host.grade({ok,g:ok?2:0});
    else{const c=S.cards[line.id];if(!c||!ok||c.due<=Store.day())Store.grade(line.id,ok?2:0);Store.count(ok);badge();O.note=ok?`It comes back in Review ${S.cards[line.id].due===Store.plus(1)?'tomorrow':'on '+new Date(S.cards[line.id].due+'T12:00').toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})}.`:'It comes back in Review tomorrow. Try it once more now if you like.'}
    if(!host)renderOpLow(op)}
  note=O.note||'';const nx=op.lines[op.lines.indexOf(line)+1];
  frame(`${top}<h2>${test?ok?'You know this line':'Almost there':'That is the whole line'}</h2><p class="moves">${esc(sanList(line.moves,line.moves.length))}</p><p><b>What now?</b> ${esc(line.end)}</p>${test?`<p>${ok?'Every move right, without help.':`You needed help or another try ${miss} ${miss===1?'time':'times'}.`} ${esc(note)}</p>`:'<p>Now play it without the arrows. That is what makes it stay.</p>'}
    <div class="row push">${host?btn('next','Next','go','id="next"'):test?(ok?(nx?btn('nextl','Next line','go'):btn('stop','All lines','go')):btn('again','Try again','go')):btn('again','Play it from memory','go')}${btn('playon','Play on against the engine')}${host||(test&&ok&&!nx)?'':btn('stop','All lines')}</div>`);
  acts={next:()=>{O=null;host.end()},again:()=>startLine(line.id,'test'),nextl:()=>startLine(nx.id,'learn'),stop:()=>{O=null;openings()},playon:()=>{const h=O.host;O=null;if(h)h.end();startGame({fen,me:op.side,name:`${op.name}: ${line.name}`});location.hash='play'}}}

/* ---------- start ---------- */
const darkBoard=on=>{document.documentElement.dataset.board=on?'dark':'light';$('bdark').textContent=on?'Light board':'Dark board'};
darkBoard(!!Store.pref('boarddark'));$('bdark').onclick=()=>{const on=!Store.pref('boarddark');Store.pref('boarddark',on);darkBoard(on)};
const views={learn,openings,review,play,book,progress};
function show(){const v=location.hash.slice(1);const n=views[v]?v:'learn';if(n==='progress'||n==='learn'||n!==view)tok++;view=n;document.querySelectorAll('nav a').forEach(a=>a.toggleAttribute('aria-current',a.hash==='#'+n));document.body.dataset.view=n;views[n]()}
function status(){$('sync').textContent=Store.state==='account'?'Your progress is saved to your account.':Store.state==='error'?'Saving to your account failed just now. Your progress is still kept in this browser.':'Your progress is saved in this browser.'}
Promise.all(['lessons.json','openings.json'].map(f=>fetch(f).then(r=>r.json()).catch(e=>{if(f==='lessons.json')throw e;console.warn(e);return{openings:[]}}))).then(([d,o])=>{L=d.lessons;OP=o.openings;for(const o of OP)for(const l of o.lines){LINE[l.id]={o,l};EX[l.id]={type:'line',id:l.id,fen:lineAt(l,l.moves.length-1).fen()}}L.forEach(l=>l.items.forEach(q=>{if(q.type!=='read')EX[q.id]=q}));Store.onsync=()=>{status();badge();if(view==='progress'||(view==='review'&&!(R&&R.i<R.q.length)))show();if(view==='learn')renderPath();if(view==='book')renderBookLow();if(view==='openings'&&!O)openings()};Store.load();status();badge();addEventListener('hashchange',show);show()})
 .catch(e=>{console.error(e);frame('<h2>The lessons did not load</h2><p>Reload the page to try again.</p>')});
}
