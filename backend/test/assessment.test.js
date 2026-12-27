import {test} from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {changeSettings,defaults,windowOpen} from '../src/services/assessmentSettings.js';
import {inspectPhoto} from '../src/controllers/writingController.js';
import {dealAssessment,checkQuizAnswer,gradeQuizSession} from '../src/controllers/quizController.js';

test('settings are per candidate, bounded and support midnight and overnight windows',()=>{
  const first=defaults(),second=defaults();
  const hours=changeSettings(first,{module2QuestionLimit:3,module2WindowEnabled:true,module2WindowStartHour:23,module2WindowEndHour:2});
  assert.equal(second.module2QuestionLimit,50);
  assert.equal(hours.module2QuestionLimit,3);
  for(const hour of [0,1,2,18,22,23])assert.equal(windowOpen(hours,new Date(2026,0,1,hour)),[0,1,23].includes(hour));
  assert.equal(windowOpen(changeSettings(hours,{module2WindowStartHour:0}),new Date(2026,0,1,1)),true);
  for(const input of [{module2QuestionLimit:101},{module2QuestionLimit:0},{module2WindowEndHour:23},{module4Override:'yes'}])
    assert.throws(()=>changeSettings(hours,input));
});
test('image dimensions, missing camera metadata, and duplicate detection use actual input bytes',async()=>{
  const file={buffer:await sharp({create:{width:1,height:1,channels:3,background:'blue'}}).png().toBuffer(),
    mimetype:'image/png',originalname:'tiny.png'};
  const page=await inspectPhoto(file);
  assert.equal(page.size,file.buffer.length);
  assert.equal(page.exifData.resolution,'1 × 1');
  assert.ok(!page.exifData.deviceModel);
  assert.equal(page.sha256,(await inspectPhoto(file)).sha256);
  await assert.rejects(()=>inspectPhoto({...file,buffer:Buffer.from('invalid')}));
  await assert.rejects(()=>inspectPhoto({...file,mimetype:'image/jpeg'}));
});
for(const [practice,choice,percent,xp] of [[false,0,0,0],[true,1,100,0],[false,1,100,30]]){
  test('grading '+percent+'% with practice='+practice+' awards '+xp+' XP',async()=>{
    const res={status(n){assert.equal(n,200);return this},json(value){this.data=value;return this}};
    const req={user:{id:'candidate'},body:{}};
    dealAssessment(req,res,{questions:[{text:'Choose one',options:['A','B'],correctAnswerIndex:1}],practice});
    const {sessionId,questions}=res.data;
    req.body={sessionId,questionId:questions[0].id,selectedOptionIndex:choice};
    await checkQuizAnswer(req,res);
    await gradeQuizSession(req,res);
    assert.equal(res.data.grade.percentage,percent);
    assert.equal(res.data.grade.xpEarned,xp);
  });
}
