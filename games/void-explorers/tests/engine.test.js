const SE = require('../engine.js');
const assert = require('assert');
let seed = 1; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// setup
let g = SE.newGame(['A','B','C'], 1, rng);
assert.equal(g.path.length, 32); assert.equal(g.current, 1); assert.equal(g.oxygen, 25);
for (let l=1;l<=4;l++){ const vals=g.path.slice((l-1)*8,l*8).map(t=>t.minerals[0]); assert(vals.every(m=>m.level===l)); }
// jump over occupied: B moves 2 -> pos 1 ; C then 2 -> should skip pos1 -> pos 2
SE.roll(g,false,[1,1]); assert.equal(g.players[1].pos,1); SE.collect(g);
SE.roll(g,false,[1,1]); assert.equal(g.players[2].pos,2, 'jumped over B'); SE.pass(g);
// A: 1+1 => 0,(1 occupied skip),(2 occupied skip) => pos 0 then 3? steps2: 0, then 3
SE.roll(g,false,[1,1]); assert.equal(g.players[0].pos,3); SE.pass(g);
// B carrying 1: oxygen consumed
assert.equal(g.oxygen,24);
// B turn back: 3+3-1 = 5 back from pos 1 -> ship
SE.roll(g,true,[3,3]); assert(g.players[1].returned); assert.equal(g.current,2);
// end of path
g.players[2].pos=30; SE.roll(g,false,[3,3]); assert.equal(g.players[2].pos,31); SE.collect(g);
// A heavy: drop test - A on pos 3, move 0 then can't drop (mineral). 
g.players[0].carrying=[[{level:1,value:0}],[{level:1,value:0}]];
// oxygen drained by A's turn? current A: oxygen consumed already at startTurn (carrying was 0 then). 
SE.roll(g,false,[1,1]); assert.equal(g.players[0].pos,3,'2-2=0 steps'); assert(!SE.canDrop(g)); SE.pass(g);
// force oxygen out on C's turn
g.oxygen=1; // C's turn already started; simulate next
SE.roll(g,true,[1,1]); // C carrying 1 -> 1 step back to 30 (blank? no it's mineral) 
SE.pass(g);
// A's turn: consumed 2 => oxygen <=0 => final
assert(g.finalTurn); assert.equal(g.current,0);
SE.roll(g,true,[1,1]); SE.pass(g);
assert.equal(g.phase,'expeditionOver');
// B secured 1 tile; A lost 2, C lost 1 => 3 abandoned -> 1 stack of 3 at end. A closer (pos 3) than C.
assert.equal(g.players[1].secured.length,1);
assert(g.path.every(t=>t.type==='mineral'));
assert.equal(g.path.length, 32-2+1);
assert.equal(g.path[g.path.length-1].minerals.length,3);
assert.equal(g.nextStarter,1);
SE.nextExpedition(g); assert.equal(g.current,1); assert.equal(g.oxygen,25);
assert(g.players.every(p=>p.pos===-1&&!p.returned&&p.carrying.length===0));
// stack counts as 1 for load
g.players[1].carrying=[g.path.pop().minerals]; 
SE.roll(g,false,[2,2]); assert.equal(g.lastRoll.steps,3);
// can't turn back from ship
let g2=SE.newGame(['X','Y'],0,rng); assert.throws(()=>SE.roll(g2,true,[1,1]));
// random full games + tie-break
for (let k=0;k<2000;k++){ const n=2+k%5; const h=SE.newGame(Array.from({length:n},(_,i)=>'P'+i),0,rng); let guard=0;
 while(h.phase!=='gameOver'){ if(++guard>10000) throw 'loop';
  if(h.phase==='expeditionOver'){SE.nextExpedition(h);continue;}
  const p=h.players[h.current];
  if(h.phase==='decide') SE.roll(h, p.pos>=0 && (p.carrying.length>=2||h.oxygen<12) && rng()<0.7);
  else if(SE.canCollect(h)&&rng()<0.5) SE.collect(h); else if(SE.canDrop(h)&&rng()<0.3) SE.drop(h,0); else SE.pass(h);
 }
 const total=h.players.reduce((s,p)=>s+p.secured.length,0)+h.path.reduce((s,t)=>s+t.minerals.length,0);
 assert.equal(total,32,'mineral conservation');
 assert(h.path.every(t=>t.minerals.length<=3));
}
// tie-break
let g3=SE.newGame(['X','Y'],0,rng); g3.players[0].secured=[{level:4,value:12}]; g3.players[1].secured=[{level:3,value:8},{level:1,value:3},{level:1,value:1}];
g3.expedition=3; g3.finalTurn=true; SE.roll(g3,false,[1,1]); SE.pass(g3); assert.deepEqual(g3.result.winners,['X']);
let g4=SE.newGame(['X','Y'],0,rng); g4.players[0].secured=[{level:1,value:3}]; g4.players[1].secured=[{level:1,value:3}];
g4.expedition=3; g4.finalTurn=true; SE.roll(g4,false,[1,1]); SE.pass(g4); assert.equal(g4.result.winners.length,2);
console.log('all tests passed');

// --- Allan's clarifications ---
{
  // turn order next expedition: returned last-to-first, then stranded farthest-to-closest
  const h = SE.newGame(['A','B','C','D'], 0, rng);
  h.players[0].returned = true; h.players[2].returned = true; h.returnOrder = [2, 0];
  h.players[1].pos = 5; h.players[3].pos = 9;
  h.players[1].carrying = [[{level:2,value:7}],[{level:1,value:2}]];
  h.players[3].carrying = [[{level:3,value:9}],[{level:1,value:0}]];
  h.current = 1; h.finalTurn = true; h.phase = 'act'; SE.pass(h);
  assert.deepStrictEqual(h.nextOrder, [0, 2, 3, 1]);
  // abandoned stacked lowest-to-highest value: [0,2,7] then [9]
  const tail = h.path.slice(-2).map(t => t.minerals.map(m => m.value));
  assert.deepStrictEqual(tail, [[0,2,7],[9]]);
  SE.nextExpedition(h); assert.equal(h.current, 0);
  SE.roll(h,false,[1,1]); SE.pass(h); assert.equal(h.current, 2);
  SE.roll(h,false,[1,1]); SE.pass(h); assert.equal(h.current, 3);
  SE.roll(h,false,[1,1]); SE.pass(h); assert.equal(h.current, 1);
}
console.log('clarification tests passed');
