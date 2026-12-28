// Works out and checks every answer of Step 2 and later (rules + Stockfish), and writes step<n>.json for build.js
// node steps.js <step> [part parts]   (parts can run side by side, then node steps.js <step> join)
const fs=require('fs'),{Chess}=require('chess.js'),E=require('./tools/engine.js'),STEP=+process.argv[2],L=require(`./step${STEP}.src.js`);let KPK;
const op=c=>c==='w'?'b':'w',F='abcdefgh',V={p:1,n:3,b:3,r:5,q:9,k:99};let err=0;const bad=(...a)=>{err++;console.log('!!',...a)};
const full=f=>{const p=f.split(' ');return[p[0],p[1]||'w',p[2]||'-',p[3]||'-','0','1'].join(' ')};
const load=f=>{const c=new Chess();c.load(full(f),{skipValidation:true});return c},mv=c=>c.moves({verbose:true}),uci=m=>m.from+m.to+(m.promotion||'');
const turn=c=>{const p=c.fen().split(' ');p[1]=op(p[1]);p[3]='-';return load(p.join(' '))},pcs=(c,col)=>c.board().flat().filter(p=>p&&p.color===col),king=(c,col)=>(pcs(c,col).find(p=>p.type==='k')||{}).square;
const bare=s=>s.replace(/[+#]/g,''),san=(f,u)=>(mv(load(f)).find(m=>uci(m)===u)||{}).san,play=(f,u)=>{const c=load(f);c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});return c.fen()};
const clamp=x=>Math.max(-1500,Math.min(1500,x)),NUM={two:2,three:3,four:4},mateIn=q=>NUM[(/Mate in (two|three|four)/.exec(q.ask)||[])[1]]||0,isMate=q=>mateIn(q)>0;
const safe=(d,m)=>!mv(d).some(x=>x.to===m.to&&x.captured);
const play1=(c,m)=>{const d=load(c.fen());d.move(m.san);return d};
// fewest moves for a piece to reach its stars, never stopping where it can be taken
function route(q){const c=load(q.fen),me=c.turn(),g=q.goal;q.piece=pcs(c,me).find(p=>p.type!=='p').square;q.stars=g.stars;q.safe=1;q.kind='stars';const full=(1<<g.stars.length)-1;let fr=[[c.fen(),q.piece,0]],seen=new Set();
 for(let n=1;n<12&&fr.length;n++){const nx=[];for(const[f,s,st]of fr){const d=load(f);for(const m of d.moves({verbose:true,square:s})){const e=load(f);e.move(m.san);if(e.isAttacked(m.to,op(me)))continue;const i=g.stars.indexOf(m.to),t=i<0?st:st|1<<i;if(t===full)return n;const p=e.fen().split(' ');p[1]=me;p[3]='-';const k=p[0]+t;if(!seen.has(k)){seen.add(k);nx.push([p.join(' '),m.to,t])}}}fr=nx}return 0}
function goal(q,g){const c=load(q.fen),me=c.turn(),is=t=>mv(c).filter(m=>{const d=load(c.fen());d.move(m.san);return t(m,d)}).map(uci);
 if(g.uci)return g.uci;if(g.mate)return is(m=>m.san.endsWith('#'));
 if(g.kpk){KPK=KPK||require('./kpk.js');const w=KPK.wins(c.fen()),a=is((m,d)=>KPK.wins(d.fen())===w);if(a.length===mv(c).length)bad(q.id,'every move works');return a}
 if(g.safeto)return mv(c).filter(m=>m.from===g.safeto&&safe(play1(c,m),m)).map(m=>m.to);if(g.san)return is(m=>g.san.includes(m.san));if(g.at)return g.at;if(g.attack)return is((m,d)=>d.attackers(g.attack,me).includes(m.to)&&safe(d,m));
 if(g.threat)return is((m,d)=>!d.isCheck()&&safe(d,m)&&mv(turn(d)).some(x=>x.san.endsWith('#')));
 if(g.mobile){const n=m=>{const d=load(c.fen());d.move(m.san);return mv(turn(d)).filter(x=>x.from===m.to).length},l=mv(c).filter(m=>m.from===g.mobile),mx=Math.max(...l.map(n));return l.filter(m=>n(m)===mx).map(uci)}
 if(g.loose)return pcs(c,g.loose).filter(p=>p.type!=='k'&&!c.attackers(p.square,g.loose).length).map(p=>p.square);
 if(g.pinned)return pcs(c,g.pinned).filter(p=>{if(p.type==='k')return false;const d=load(c.fen());d.remove(p.square);return d.isAttacked(king(c,g.pinned),op(g.pinned))}).map(p=>p.square);
 if(g.isolated||g.passed){const col=g.isolated||g.passed,mine=pcs(c,col).filter(p=>p.type==='p'),theirs=pcs(c,op(col)).filter(p=>p.type==='p');
  return mine.filter(p=>g.isolated?!mine.some(x=>Math.abs(F.indexOf(x.square[0])-F.indexOf(p.square[0]))===1):!theirs.some(x=>Math.abs(F.indexOf(x.square[0])-F.indexOf(p.square[0]))<2&&(col==='w'?x.square[1]>p.square[1]:x.square[1]<p.square[1]))).map(p=>p.square)}
 if(g.safechecks)return is((m,d)=>m.from===g.safechecks&&d.isCheck()&&safe(d,m)).map(u=>u.slice(2));
 if(g.matesq)return[...new Set(mv(turn(c)).filter(m=>m.san.endsWith('#')).map(m=>m.to))];
 if(g.forks){const d0=[...F].flatMap(f=>[1,2,3,4,5,6,7,8].map(r=>f+r));return d0.filter(s=>{if(c.get(s))return false;const d=load(c.fen());d.put({type:'n',color:me},s);return g.forks.every(t=>d.attackers(t,me).includes(s))})}}
// same position with colours swapped, seen from Black's side
const fr=s=>s.replace(/([a-h])([1-8])/g,(_,f,r)=>f+(9-r)),fu=u=>fr(u);
const swapNext=n=>Object.fromEntries(Object.entries(n).map(([k,[r,s,x]])=>[fu(k),[fu(r),s.map(fu),...(x?[swapNext(x)]:[])]]));
function swap(q){const p=q.fen.split(' ');p[0]=p[0].split('/').reverse().join('/').replace(/[a-z]/gi,x=>x<'a'?x.toLowerCase():x.toUpperCase());p[1]='b';const w=t=>fr(t).replace(/White|Black|white|black/g,x=>({White:'Black',Black:'White',white:'black',black:'white'})[x]).replace(/seventh rank/g,'second rank');
 q.fen=p.join(' ');q.ask=w(q.ask);q.hint=w(q.hint);q.why=w(q.why);q.a=q.a.map(fu);if(q.next)q.next=swapNext(q.next);if(!/You are/.test(q.ask))q.ask='You are Black. '+q.ask.replace(/^You are to move\. /,'');return q}
(async()=>{const[part,parts]=[+(process.argv[3]||0),+(process.argv[4]||1)],out=[],file=require('path').join(__dirname,`step${STEP}.json`);
 if(process.argv[3]==='join'){const a=[];for(const f of fs.readdirSync(__dirname).filter(f=>f.startsWith(`step${STEP}.json.`))){a.push(...JSON.parse(fs.readFileSync(f)));fs.unlinkSync(f)}fs.writeFileSync(file,JSON.stringify(L.map(l=>a.find(x=>x.id===l.id)||(()=>{throw Error('missing '+l.id)})())));E.quit();return}
 for(const[i,l]of L.entries()){if(i%parts!==part||(process.env.ONLY&&!process.env.ONLY.split(',').includes(l.id)))continue;const items=[];
  for(const[j,q0]of l.items.entries()){const q={...q0},id=l.id+'-'+(j+1);q.id=id;q.fen=full(q.fen);
   if(q.type==='read'){items.push(q);continue}
   const c=load(q.fen);let show;if(q.type==='pick'&&q.options.includes('Mate')&&(c.isCheckmate()?'Mate':'')!==q.options[q.a])bad(id,'status');
   if(q.type==='pick')show=q.options[q.a];
   else if(q.type==='route'){show=q.a=route(q);if(!q.a)bad(id,'no route')}
   else if(q.type==='sq'){q.kind=Object.keys(q.goal)[0];q.a=goal(q,q.goal);show=q.a.join()}
   else{const k=q.key,g=typeof k==='object'?k:null;if(c.isAttacked(king(c,op(c.turn())),c.turn()))bad(id,'other side in check');
    const best=await E.search(q.fen,{depth:14,lines:4});
    if(g&&!g.mate2&&!g.end){q.a=goal(q,g);q.kind=Object.keys(g)[0];if(q.kind==='attack')q.target=g.attack;const top=clamp(best[0].score);const r=await Promise.resolve(best);const w=q.a.filter(u=>!r.some(x=>x.uci===u&&top-clamp(x.score)<120));if(w.length&&!g.san&&!g.kpk&&!g.mate)console.log('  note',id,w.map(u=>san(q.fen,u)).join(),'not near the engine’s best',san(q.fen,best[0].uci),best[0].score)}
    else if(g&&g.end){ // endgames: deep search, accept moves that keep the result
     const e=await E.search(q.fen,{depth:20,lines:12}),t=clamp(e[0].score),c1=x=>clamp(x.score)>300?1:clamp(x.score)<-300?-1:0;q.kind='end';q.a=e.filter(x=>c1(x)===c1(e[0])).map(x=>x.uci);show='';if(q.a.length===mv(c).length)bad(id,'every move works');if(q.a.length>4)console.log('  note',id,'many moves work');console.log('  ',id,e.slice(0,6).map(x=>san(q.fen,x.uci)+' '+x.score).join(', '))}
    else{q.kind=isMate(q)?'mate2':'best';q.a=best.filter(x=>isMate(q)?x.score>=10000-mateIn(q):best[0].score-x.score<60&&x.score>-200).map(x=>x.uci);
     if(isMate(q)&&best[0].score!==10000-mateIn(q))bad(id,'not mate in that many',best[0].score);if(!g){const u=mv(c).find(m=>bare(m.san)===k);if(!u)bad(id,'key illegal',k);else if(q.strict)q.a=[uci(u)];else if(!q.a.includes(uci(u)))bad(id,'key not best',k,best.map(x=>san(q.fen,x.uci)+' '+x.score).join(', '))}}
    show=q.a.map(u=>san(q.fen,u)).join();
    if(q.two||q.deep){const all=q.deep||2,rep=[].concat(q.reply||[]);
     // every accepted move gets the opponent's best reply and the accepted moves after it
     const grow=async(f,u,left)=>{const f1=play(f,u);if(!mv(load(f1)).length){bad(id,'already over after',san(f,u));return}const name=rep[all-left-1],want=name&&mv(load(f1)).find(m=>bare(m.san)===name),r=want?{uci:uci(want)}:(await E.search(f1,{depth:13,lines:1}))[0];if(!r){bad(id,'ends after',san(f,u));return}
      const f2=play(f1,r.uci),b=await E.search(f2,{depth:13,lines:4}),last=left===1;
      let s=isMate(q)?last?mv(load(f2)).filter(m=>m.san.endsWith('#')).map(uci):b.filter(x=>x.score>=10000-left).map(x=>x.uci):b.filter(x=>b[0].score-x.score<70).map(x=>x.uci);
      if(last&&!isMate(q)){const k=s.filter(x=>/x|#/.test(san(f2,x)));if(k.length)s=k}
      if(!s.length)bad(id,'no follow-up');show+=` | ${san(f,u)} ${san(f1,r.uci)} ${s.map(x=>san(f2,x)).join('/')} (${b[0].score})`;
      if(last)return[r.uci,s];const more={};for(const x of s)if(!/#/.test(san(f2,x))){const y=await grow(f2,x,left-1);if(y)more[x]=y}return[r.uci,s,more]};
     q.next={};for(const u of q.a){const y=await grow(q.fen,u,all-1);if(y)q.next[u]=y}}
   }
   if(Array.isArray(q.a)&&!q.a.length)bad(id,'no answer');console.log(id.padEnd(11),show);
   delete q.goal;delete q.key;delete q.two;delete q.reply;delete q.strict;delete q.deep;if(q.black){delete q.black;swap(q)}items.push(q)}
  out.push({i,l:{id:l.id,step:STEP,...(l.part?{part:l.part}:{}),title:l.title,about:l.about,keys:l.keys,items}})}
 if(!err)fs.writeFileSync(parts>1?file+'.'+part:file,JSON.stringify(out.map(x=>x.l)));console.log(err,'errors');E.quit()})();
