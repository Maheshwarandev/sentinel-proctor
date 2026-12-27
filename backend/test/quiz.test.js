import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dealAssessment,checkQuizAnswer,gradeQuizSession,liveRoom} from '../src/controllers/quizController.js';

async function invoke(handler, id, body, data){
  const res={code:200,status(n){this.code=n;return this},json(value){this.data=value;return this}};
  await handler({user:{id},body},res,data);
  return res;
}
const batch={source:'test',questions:[
  {text:'First',options:['A','B'],correctAnswerIndex:1,explanation:'First reason'},
  {text:'Second',options:['A','B'],correctAnswerIndex:0},
  {text:' second ',options:['A','B'],correctAnswerIndex:0}
]};

test('the quiz withholds answers and binds each attempt to one account',async()=>{
  const {data}=await invoke(dealAssessment,'one',{},batch);
  assert.equal(data.questions.length,2);
  const {sessionId,questions}=data;
  assert.ok(questions.every(q=>!('correctAnswerIndex' in q)&&!('explanation' in q)));
  const body={sessionId,questionId:questions[0].id,selectedOptionIndex:1};
  assert.equal((await invoke(checkQuizAnswer,'other',body)).code,403);
  assert.equal((await invoke(checkQuizAnswer,'one',body)).data.explanation,'First reason');
  assert.equal((await invoke(checkQuizAnswer,'one',body)).code,200);
  assert.equal((await invoke(checkQuizAnswer,'one',{...body,selectedOptionIndex:0})).code,409);
  assert.equal((await invoke(gradeQuizSession,'one',{sessionId})).code,409);
  await invoke(checkQuizAnswer,'one',{...body,questionId:questions[1].id});
  const response=await invoke(gradeQuizSession,'one',{sessionId,answers:[{...body,selectedOptionIndex:0}]});
  assert.equal(response.data.grade.score,1);
  assert.equal(response.data.grade.totalQuestions,2);
  assert.equal((await invoke(gradeQuizSession,'one',{sessionId})).code,403);
});

test('a supervisor must choose the correct candidate room',()=>{
  const first='a'.repeat(24),second='b'.repeat(24);
  const join=(id,role,selected)=>{
    const req={user:{id,role},query:{},get:()=>selected};
    liveRoom(req,{set(){},status(){return this},json(){}},()=>{});
    return req.live;
  };
  const a=join(first,'brother',second);
  assert.notEqual(a,join(second,'brother'));
  assert.equal(a,join(second,'admin',first));
  assert.equal(join(second,'admin'),undefined);
});
