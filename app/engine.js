// Stockfish in a worker. One search at a time, in order.
const Engine={
  w:null,ready:null,chain:Promise.resolve(),on:null,
  load(){return this.ready=this.ready||(async()=>{
    const r=await fetch('vendor/stockfish.js');if(!r.ok)throw Error('engine file missing');
    this.w=new Worker(URL.createObjectURL(new Blob([await r.text()],{type:'text/javascript'})));
    await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('engine did not start')),30000);this.w.onerror=e=>{clearTimeout(t);no(Error(e.message))};this.w.onmessage=e=>{if(e.data==='uciok'){clearTimeout(t);ok()}};this.w.postMessage('uci')});
    this.w.onmessage=e=>this.on&&this.on(String(e.data));
  })().catch(e=>{this.ready=null;throw e})},
  // resolves to [{uci,score,line}], best first; score in centipawns for the side to move, mates near 10000
  search(fen,{depth=10,lines=1,skill=20,ms=1500}={}){
    const job=async()=>{await this.load();return new Promise((ok,no)=>{const pv={};const t=setTimeout(()=>{this.on=null;no(Error('engine timed out'))},ms+15000);
      this.on=l=>{const m=/ multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)$/.exec(l);
        if(m){const n=+m[3],L=m[4].trim().split(' ');pv[m[1]]={uci:L[0],line:L,score:m[2]==='cp'?n:(n>0?10000-n:-10000-n)}}
        if(l.startsWith('bestmove')){clearTimeout(t);this.on=null;const b=l.split(' ')[1],a=Object.values(pv);ok(skill<20&&b&&b!=='(none)'?[a.find(x=>x.uci===b)||{uci:b,score:0,line:[b]}]:a)}};
      const p=s=>this.w.postMessage(s);p('setoption name MultiPV value '+lines);p('setoption name Skill Level value '+skill);p('position fen '+fen);p(`go depth ${depth} movetime ${ms}`)})};
    const r=this.chain.then(job,job);this.chain=r.catch(()=>{});return r},
};
