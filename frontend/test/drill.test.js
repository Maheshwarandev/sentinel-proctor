import {test} from 'node:test';
import assert from 'node:assert/strict';
import {track1_days, track2_days, track3_days, track4_days, track5_days} from '../src/data/devSurvivalData.js';

test('each developer track has six playable days with valid choices',()=>{
  for(const days of [track1_days,track2_days,track3_days,track4_days,track5_days])
    assert.deepEqual(days.map(day=>day.day),[1,2,3,4,5,6]);
  for(const {shortcuts} of track1_days)assert.ok(shortcuts.length && shortcuts.every(k=>k.targetKey && k.hint));
  for(const {challenges} of track2_days){
    assert.ok(challenges.length>0);
    for(const q of challenges)assert.ok(q.validRegex.test(q.expectedCommand),q.task);
  }
  for(const {files} of track3_days){
    assert.equal(new Set(files.map(f=>f.id)).size,files.length);
    assert.ok(files.length && files.every(f=>f.actionNeeded));
  }
  for(const {processes} of track4_days){
    assert.ok(processes.some(p=>p.isHung || /^kill process/i.test(p.recommendation)));
    assert.equal(new Set(processes.map(p=>p.pid)).size,processes.length);
  }
  for(const {steps} of track5_days)assert.ok(steps.length && steps.every((step,i)=>step.step===i+1 && step.action));
});
