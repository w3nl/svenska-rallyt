// A model of the race-start rules (js/main.js, js/net.js): four players, one of them joining late and maybe
// starting before or right after connecting, random starts and random message delays. Every history must end with
// all racing players in the same race. Run: node tools/race-order-sim.js
// model: peers with the start rules, including newcomers who start before/after connecting, racers answering
const key=(id)=>{const m=/^(\d{1,9}):(\w+)$/.exec(id||'');return m?{e:+m[1],who:m[2]}:null}, after=(a,b)=>{const A=key(a),B=key(b);if(!A)return false;if(!B)return true;return A.e!==B.e?A.e>B.e:A.who>B.who};
function sim(seed){ let r=seed; const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
 const P={}; const names=['a','b','c','n']; names.forEach(n=>P[n]={n,race:'',top:'',epoch:0,racing:false,conn:new Set()});
 let q=[],t=0; const send=(from,to,msg)=>q.push({at:t+rnd()*5,from,to,msg});
 const see=(p,id)=>{const k=key(id);if(!k)return; if(k.e>p.epoch)p.epoch=k.e; if(after(id,p.top))p.top=id;};
 const begin=(p,id)=>{if(global.DEBUG)console.log(t.toFixed(1),p.n,'->',id);p.race=id;p.racing=true};
 const recv=(p,from,m)=>{ if(m.type==='start'){ see(p,m.id); if(m.id!==p.top||m.id===p.race){ if(p.racing&&m.id!==p.race) send(p.n,from,{type:'start',id:p.race}); return;} begin(p,m.id);} 
   if(m.type==='hello'){ see(p,m.r); p.helloFrom.add(from); if(m.rr&&p.racing&&after(m.r,p.race)) begin(p,m.r);} };
 names.forEach(n=>P[n].helloFrom=new Set());
 const connect=(x,y)=>{P[x].conn.add(y);P[y].conn.add(x); send(x,y,{type:'hello',r:P[x].race,rr:P[x].racing}); send(y,x,{type:'hello',r:P[y].race,rr:P[y].racing});};
 const canStart=(p)=>[...p.conn].every(o=>p.helloFrom.has(o));
 const start=(p)=>{ if(!canStart(p)) return; const id=(p.epoch+1)+':'+p.n; see(p,id); begin(p,id); for(const o of p.conn) send(p.n,o,{type:'start',id}); };
 connect('a','b'); connect('a','c'); connect('b','c');
 const flush=(until)=>{q.sort((x,y)=>x.at-y.at); while(q.length&&q[0].at<=until){const m=q.shift(); if(P[m.to].conn.has(m.from)) recv(P[m.to],m.from,m.msg);} };
 for(let k=0;k<8;k++){ const ev=rnd(); t+=rnd()*3;
   if(k===3){ if(rnd()<0.5) start(P.n); connect('n','a');connect('n','b');connect('n','c'); if(rnd()<0.5) start(P.n); }
   else start(P[names[Math.floor(rnd()*4)]]);
   flush(t); }
 flush(1e9);
 if(global.DEBUG) console.log(names.map(n=>n+':'+P[n].race+(P[n].racing?'':'(menu)')+' epoch'+P[n].epoch).join('  '), q.length); const racers=names.filter(n=>P[n].racing); return racers.every(n=>P[n].race===P[racers[0]].race); }
let ok=0, bad=[]; for(let s=1;s<=5000;s++) { if(sim(s)) ok++; else bad.push(s); }
console.log(`${ok} of 5000 random histories end with every racer in one race` + (bad.length ? `; failing seeds: ${bad.slice(0, 10)}` : ""));
if (bad.length) process.exit(1);
