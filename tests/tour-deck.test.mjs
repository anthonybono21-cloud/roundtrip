import test from 'node:test';
import assert from 'node:assert/strict';
import {createTourDeck} from '../tour-deck.js';

const cams = ['Italy','Japan','Japan','Czech Republic','Czechia','Curaçao','Curacao'].map(
  (country,i) => ({country,tags:i===1?['beach']:['palm beach']}));
function setup(eligible=()=>true,planner) {
  return createTourDeck({cams,eligible,planner,random:()=>.9});
}
test('a mix alternates even with unequal camera counts and shuffles within a country',()=>{
  const d = setup();
  assert.equal(d.countries.size,4);
  d.configure({kind:'countries',names:['Italy','Japan','Italy']});
  assert.deepEqual(Array.from({length:4},()=>d.draw()),[cams[0],cams[1],cams[0],cams[2]]);
  d.clear();
  assert.equal(d.draw(),null);
});
test('unavailable countries are skipped and re-enter when the schedule opens',()=>{
  const d=setup((c,t)=>t>=2 || t===1 && c.country==='Japan');
  d.configure({kind:'countries',names:['Italy','Japan']});
  assert.equal(d.draw(0),null);
  assert.equal(d.draw(1),cams[1]);
  assert.equal(d.draw(2),cams[0]);
  assert.equal(d.available(cams[0],0),false);
});
test('tag tours are exact and sunset gaps never draw from another tour',()=>{
  const d=setup(()=>true,{plan:(date,gold)=>({now:gold?[{cam:cams[2]}]:[]})});
  d.configure({kind:'theme',tag:'beach'});
  assert.equal(d.draw(),cams[1]);
  assert.equal(d.available(cams[0]),false);
  d.configure({kind:'sunset'});
  assert.equal(d.draw(),null);
  assert.equal(d.available(cams[1]),false);
  d.configure({kind:'sunset',golden:true});
  assert.equal(d.draw(),cams[2]);
});
