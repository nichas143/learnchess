// strongest moves by Stockfish 10, multipv; accept within 40cp of best
const fs=require('fs'),{spawn}=require('child_process');const need=JSON.parse(fs.readFileSync('need.json'));
global.postMessage=l=>on(l);let on;const {Worker}=require('worker_threads');
const w=new Worker(`const{parentPort}=require('worker_threads');global.postMessage=m=>parentPort.postMessage(m);const src=require('fs').readFileSync('${require('path').join(__dirname,'../app/vendor/stockfish.js')}','utf8');global.importScripts=()=>{};const P=process;global.process=undefined;global.self=global;global.location={href:""};parentPort.on('message',m=>global.onmessage({data:m}));(0,eval)(src);`,{eval:true});
let res;w.on('message',l=>res&&res(l));w.on('error',e=>{console.log(e);process.exit(1)});
const go=fen=>new Promise(r=>{const pv={};res=l=>{let m;if(m=/ multipv (\d+) score (cp|mate) (-?\d+).* pv (\S+)(.*)/.exec(l))pv[m[1]]={s:m[2]=='cp'?+m[3]:(m[3]>0?1e4-m[3]:-1e4-m[3]),m:m[4],l:m[5]};if(/^bestmove/.test(l))r(Object.values(pv))};w.postMessage('position fen '+fen);w.postMessage('go depth 14')});
(async()=>{w.postMessage('setoption name MultiPV value 5');const o={};for(const[id,f]of Object.entries(need)){const r=await go(f);o[f]=r.filter(x=>r[0].s-x.s<60).map(x=>x.m);console.log(id,r.map(x=>x.m+' '+x.s).join(' | '))}fs.writeFileSync('best.json',JSON.stringify(o));process.exit()})();
