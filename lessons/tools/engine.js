// Stockfish 10 in a Node worker. search(fen,{depth,lines}) -> [{uci,score,line}], best first
const {Worker}=require('worker_threads'),path=require('path');
const file=path.join(__dirname,'../../app/vendor/stockfish.js');
const w=new Worker(`const{parentPort,workerData}=require('worker_threads');global.postMessage=m=>parentPort.postMessage(m);const src=require('fs').readFileSync(workerData,'utf8');global.importScripts=()=>{};global.process=undefined;global.self=global;global.location={href:''};parentPort.on('message',m=>global.onmessage({data:m}));(0,eval)(src);`,{eval:true,workerData:file});
let on=null;w.on('message',l=>on&&on(String(l)));w.on('error',e=>{console.error(String(e).slice(0,300));process.exit(1)});
exports.search=(fen,{depth=12,lines=2}={})=>new Promise(r=>{const pv={};on=l=>{const m=/ multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)$/.exec(l);
  if(m){const n=+m[3],L=m[4].trim().split(' ');pv[m[1]]={uci:L[0],line:L,score:m[2]==='cp'?n:(n>0?10000-n:-10000-n)}}if(l.startsWith('bestmove'))r(Object.values(pv))};
  w.postMessage('setoption name Clear Hash');w.postMessage('setoption name MultiPV value '+lines);w.postMessage('position fen '+fen);w.postMessage('go depth '+depth)});
exports.quit=()=>w.terminate();
