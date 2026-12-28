// Checks lessons/openings.src.js and writes app/openings.json.
// `node openings.js` checks the rules. `node openings.js check [part parts [opening]]` also lets Stockfish look at every move of the learner.
const fs=require('fs'),{Chess}=require('chess.js');
const src=require('./openings.src.js'),done={},ids=new Set();let errors=0;const bad=(...a)=>{errors++;console.log('ERROR',...a)};
const out=src.map(o=>({id:o.id,name:o.name,side:o.side,about:o.about,ideas:o.ideas,lines:o.lines.map(l=>{
  if(ids.has(l.id)||l.id.split('-')[0]!==o.id)bad('id',l.id);ids.add(l.id);
  const head=l.from?done[l.from[0]].slice(0,l.from[1]):[],c=new Chess();
  const moves=head.concat(l.moves.map(x=>{const[s,...w]=x.split(' | ');return[s,w.join(' | ')]}));
  for(const m of moves){try{const x=c.move(m[0]);if(x.san!==m[0])bad(l.id,m[0],'should be written',x.san)}catch{bad(l.id,'not allowed',m[0],c.fen())}if(!m[1])bad(l.id,'no explanation',m[0])}
  if((moves.length%2===1)!==(o.side==='w'))bad(l.id,'must end with a move of the learner');
  done[l.id]=moves;return{id:l.id,name:l.name,about:l.about,end:l.end,moves}})}));
const at=l=>l.moves.map(m=>m[0]).join(' ');const all=out.flatMap(o=>o.lines.map(at));if(new Set(all).size!==all.length)bad('two lines are the same');
console.log(out.length,'openings,',ids.size,'lines,',errors,'errors');if(errors)process.exit(1);
if(process.argv[2]!=='check')fs.writeFileSync(__dirname+'/../app/openings.json',JSON.stringify({openings:out}));
else(async()=>{const E=require('./tools/engine.js'),[k,n]=[+process.argv[3]||0,+process.argv[4]||1],seen=new Set();let i=0;
  for(const o of out)for(const l of o.lines){if(process.argv[5]&&!l.id.startsWith(process.argv[5]))continue;const c=new Chess();for(const[s]of l.moves){const me=c.turn()===o.side,f=c.fen();const m=c.move(s);if(seen.has(c.fen()))continue;seen.add(c.fen());if(i++%n!==k)continue;
    const after=async u=>{const d=new Chess(f);d.move(u);return -(await E.search(d.fen(),{depth:13,lines:1}))[0].score};
    const b=(await E.search(f,{depth:13,lines:1}))[0].uci;if(b===m.from+m.to+(m.promotion||''))continue;const loss=await after(b)-await after(s);
    if(loss>(me?45:60))console.log(l.id,me?'LEARNER':'other side',s,'loses',loss,'best',b)}
    if(k===0){const e=(await E.search(c.fen(),{depth:13,lines:1}))[0].score;console.log('  end',l.id,'for the learner',c.turn()===o.side?e:-e)}}
  process.exit()})();
