// Works out and checks every Step 2 answer (rules + Stockfish), and writes step2.json for build.js
const fs=require('fs'),{Chess}=require('chess.js'),E=require('./tools/engine.js'),L=require('./step2.src.js');
const op=c=>c==='w'?'b':'w',F='abcdefgh',V={p:1,n:3,b:3,r:5,q:9,k:99};let err=0;const bad=(...a)=>{err++;console.log('!!',...a)};
const full=f=>{const p=f.split(' ');return[p[0],p[1]||'w',p[2]||'-',p[3]||'-','0','1'].join(' ')};
const load=f=>{const c=new Chess();c.load(full(f),{skipValidation:true});return c},mv=c=>c.moves({verbose:true}),uci=m=>m.from+m.to+(m.promotion||'');
const turn=c=>{const p=c.fen().split(' ');p[1]=op(p[1]);p[3]='-';return load(p.join(' '))},pcs=(c,col)=>c.board().flat().filter(p=>p&&p.color===col),king=(c,col)=>(pcs(c,col).find(p=>p.type==='k')||{}).square;
const bare=s=>s.replace(/[+#]/g,''),san=(f,u)=>(mv(load(f)).find(m=>uci(m)===u)||{}).san,play=(f,u)=>{const c=load(f);c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});return c.fen()};
const clamp=x=>Math.max(-1500,Math.min(1500,x)),isMate=q=>/Mate in two/.test(q.ask);
const safe=(d,m)=>!mv(d).some(x=>x.to===m.to&&x.captured);
function goal(q,g){const c=load(q.fen),me=c.turn(),is=t=>mv(c).filter(m=>{const d=load(c.fen());d.move(m.san);return t(m,d)}).map(uci);
 if(g.uci)return g.uci;if(g.san)return is(m=>g.san.includes(m.san));if(g.at)return g.at;if(g.attack)return is((m,d)=>d.attackers(g.attack,me).includes(m.to)&&safe(d,m));
 if(g.threat)return is((m,d)=>!d.isCheck()&&safe(d,m)&&mv(turn(d)).some(x=>x.san.endsWith('#')));
 if(g.mobile){const n=m=>{const d=load(c.fen());d.move(m.san);return mv(turn(d)).filter(x=>x.from===m.to).length},l=mv(c).filter(m=>m.from===g.mobile),mx=Math.max(...l.map(n));return l.filter(m=>n(m)===mx).map(uci)}
 if(g.loose)return pcs(c,g.loose).filter(p=>p.type!=='k'&&!c.attackers(p.square,g.loose).length).map(p=>p.square);
 if(g.pinned)return pcs(c,g.pinned).filter(p=>{if(p.type==='k')return false;const d=load(c.fen());d.remove(p.square);return d.isAttacked(king(c,g.pinned),op(g.pinned))}).map(p=>p.square);
 if(g.safechecks)return is((m,d)=>m.from===g.safechecks&&d.isCheck()&&safe(d,m)).map(u=>u.slice(2));
 if(g.matesq)return[...new Set(mv(turn(c)).filter(m=>m.san.endsWith('#')).map(m=>m.to))];
 if(g.forks){const d0=[...F].flatMap(f=>[1,2,3,4,5,6,7,8].map(r=>f+r));return d0.filter(s=>{if(c.get(s))return false;const d=load(c.fen());d.put({type:'n',color:me},s);return g.forks.every(t=>d.attackers(t,me).includes(s))})}}
// same position with colours swapped, seen from Black's side
const fr=s=>s.replace(/([a-h])([1-8])/g,(_,f,r)=>f+(9-r)),fu=u=>fr(u);
function swap(q){const p=q.fen.split(' ');p[0]=p[0].split('/').reverse().join('/').replace(/[a-z]/gi,x=>x<'a'?x.toLowerCase():x.toUpperCase());p[1]='b';const w=t=>fr(t).replace(/White|Black|white|black/g,x=>({White:'Black',Black:'White',white:'black',black:'white'})[x]).replace(/seventh rank/g,'second rank');
 q.fen=p.join(' ');q.ask=w(q.ask);q.hint=w(q.hint);q.why=w(q.why);q.a=q.a.map(fu);if(q.next)q.next=Object.fromEntries(Object.entries(q.next).map(([k,[r,s]])=>[fu(k),[fu(r),s.map(fu)]]));if(!/You are/.test(q.ask))q.ask='You are Black. '+q.ask.replace(/^You are to move\. /,'');return q}
(async()=>{const[part,parts]=[+(process.argv[2]||0),+(process.argv[3]||1)],out=[];
 for(const[i,l]of L.entries()){if(i%parts!==part)continue;const items=[];
  for(const[j,q0]of l.items.entries()){const q={...q0},id=l.id+'-'+(j+1);q.id=id;q.fen=full(q.fen);
   if(q.type==='read'){items.push(q);continue}
   const c=load(q.fen);let show;if(q.type==='pick'&&q.options.includes('Mate')&&(c.isCheckmate()?'Mate':'')!==q.options[q.a])bad(id,'status');
   if(q.type==='pick')show=q.options[q.a];
   else if(q.type==='sq'){q.kind=Object.keys(q.goal)[0];q.a=goal(q,q.goal);show=q.a.join()}
   else{const k=q.key,g=typeof k==='object'?k:null;if(c.isAttacked(king(c,op(c.turn())),c.turn()))bad(id,'other side in check');
    const best=await E.search(q.fen,{depth:14,lines:4});
    if(g&&!g.mate2){q.a=goal(q,g);q.kind=Object.keys(g)[0];if(q.kind==='attack')q.target=g.attack;const top=clamp(best[0].score);const r=await Promise.resolve(best);const w=q.a.filter(u=>!r.some(x=>x.uci===u&&top-clamp(x.score)<120));if(w.length&&!g.san)console.log('  note',id,w.map(u=>san(q.fen,u)).join(),'not near the engine’s best',san(q.fen,best[0].uci),best[0].score)}
    else{q.kind=isMate(q)?'mate2':'best';q.a=best.filter(x=>isMate(q)?x.score>=9998:best[0].score-x.score<60&&x.score>-200).map(x=>x.uci);
     if(isMate(q)&&best[0].score!==9998)bad(id,'not mate in two',best[0].score);if(!g){const u=mv(c).find(m=>bare(m.san)===k);if(!u)bad(id,'key illegal',k);else if(!q.a.includes(uci(u)))bad(id,'key not best',k,best.map(x=>san(q.fen,x.uci)+' '+x.score).join(', '))}}
    show=q.a.map(u=>san(q.fen,u)).join();
    if(q.two){q.next={};for(const u of q.a){const f1=play(q.fen,u);const want=q.reply&&mv(load(f1)).find(m=>bare(m.san)===q.reply),r=want?{uci:uci(want)}:(await E.search(f1,{depth:13,lines:1}))[0];if(!r){bad(id,'ends after',u);continue}const f2=play(f1,r.uci),b=await E.search(f2,{depth:13,lines:4});
      const s=isMate(q)?mv(load(f2)).filter(m=>m.san.endsWith('#')).map(uci):(t=>{const k=t.filter(x=>/x|#/.test(san(f2,x.uci)));return(k.length?k:t).map(x=>x.uci)})(b.filter(x=>b[0].score-x.score<70));if(!s.length)bad(id,'no follow-up');q.next[u]=[r.uci,s];show+=` | ${san(q.fen,u)} ${san(f1,r.uci)} ${s.map(x=>san(f2,x)).join('/')} (${b[0].score})`}}
   }
   if(Array.isArray(q.a)&&!q.a.length)bad(id,'no answer');console.log(id.padEnd(11),show);
   delete q.goal;delete q.key;delete q.two;delete q.reply;if(q.black){delete q.black;swap(q)}items.push(q)}
  out.push({i,l:{id:l.id,step:2,title:l.title,about:l.about,keys:l.keys,items}})}
 const f=require('path').join(__dirname,'step2.json');let old=[];try{old=JSON.parse(fs.readFileSync(f))}catch{}const by=Object.fromEntries(old.map(l=>[l.id,l]));for(const x of out)by[x.l.id]=x.l;if(!err)fs.writeFileSync(parts>1?f+'.'+part:f,JSON.stringify(parts>1?out.map(x=>x.l):L.map(l=>by[l.id])));console.log(err,'errors');E.quit()})();
