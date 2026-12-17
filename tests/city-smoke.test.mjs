import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function bootFootball(){
  const store=new Map();
  const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v))};
  const window={};
  vm.runInNewContext(readFileSync(new URL('../football.js',import.meta.url),'utf8'),{window,localStorage,Date,Math,JSON});
  return window.FTTRFootball;
}

test('football league has four clubs and a 12-fixture double round robin',()=>{
  const football=bootFootball(),state=football.getState();
  assert.equal(state.fixtures.length,12);
  assert.equal(new Set(state.players.map(p=>p.clubId)).size,4);
  for(const clubId of ['northside-fc','northside-athletic','eastbank-united','eastbank-rovers']){
    assert.equal(state.players.filter(p=>p.clubId===clubId).length,12);
  }
});

test('matchday simulation persists two results and a valid table',()=>{
  const football=bootFootball();
  const result=football.handle('football-next');
  assert.equal(result.rerender,true);
  const state=football.getState();
  assert.equal(state.matchday,1);
  assert.equal(state.fixtures.filter(f=>f.season===1&&f.matchday===1&&f.played).length,2);
  const table=football.render('league');
  assert.match(table,/LEAGUE TABLE/);
  assert.match(table,/SIMULATE MATCHDAY 2/);
});

test('new season advances and creates a fresh six-matchday schedule',()=>{
  const football=bootFootball();
  football.handle('football-next');
  const result=football.handle('football-season');
  const state=football.getState();
  assert.equal(state.season,2);
  assert.equal(state.matchday,0);
  assert.equal(state.fixtures.filter(f=>f.season===2).length,12);
  assert.equal(result.rerender,true);
});

test('City–Game bridge checks both trusted origin and iframe source',()=>{
  const bridge=readFileSync(new URL('../city-store-embed.js',import.meta.url),'utf8');
  assert.match(bridge,/event\.origin===gameOrigin/);
  assert.match(bridge,/event\.source===frame\?\.contentWindow/);
  assert.match(bridge,/ftr:'city-profile'/);
});
