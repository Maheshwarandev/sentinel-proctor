import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {User} from '../src/models/User.js';
import router from '../src/routes/examRoutes.js';
import {validateQuestion, validateExam, examStatus, gradeExam, presentExam} from '../src/services/exams.js';

const now = new Date('2031-04-16T11:00:00Z');
const opensAt = new Date('2031-04-16T10:00:00Z');
const closesAt = new Date('2031-04-16T12:00:00Z');
const item = {
  category:'Math', text:'Two plus two?', options:['2','3','4','5'],
  correctAnswerIndex:2, explanation:'Two pairs make four.'
};
const exam = {
  _id:randomUUID(), title:'April review', passMark:67, opensAt, closesAt, count:3,
  questions:[item, {...item,correctAnswerIndex:1}, {...item,correctAnswerIndex:0}]
};

test('bank validation enforces four distinct options and one valid key',()=>{
  assert.deepEqual(validateQuestion({...item, text:' Two plus two? ', authorId:'spoof'}),item);
  for(const invalid of [{options:[]}, {options:[' abc ','ABC','1','2']}, {correctAnswerIndex:4}, {text:34}])
    assert.throws(()=>validateQuestion({...item,...invalid}),{status:400});
});

test('assignments require distinct question IDs, an integer pass mark and an ordered time range',()=>{
  const input={title:'Exam', questionIds:[randomUUID()], passMark:70, closesAt:closesAt.toISOString()};
  assert.deepEqual(validateExam(input,now).opensAt,now);
  for(const invalid of [{questionIds:[]},{questionIds:[...input.questionIds,...input.questionIds]},
    {passMark:70.1}, {passMark:0}, {opensAt:'2026-01-01T09:00'}, {closesAt:now.toISOString()}])
    assert.throws(()=>validateExam({...input,...invalid},now),{status:400});
});

test('scheduled exam opens inclusively, closes exclusively, and cancellation takes precedence',()=>{
  assert.equal(examStatus(exam,new Date(+opensAt-1)),'scheduled');
  assert.equal(examStatus(exam,opensAt),'open');
  assert.equal(examStatus(exam,closesAt),'closed');
  assert.equal(examStatus({...exam,cancelledAt:now},now),'cancelled');
  assert.throws(()=>gradeExam(exam,[2,1,0],closesAt),{status:409});
  assert.throws(()=>presentExam(exam,{detail:true,now:closesAt}),{status:409});
  assert.throws(()=>gradeExam({...exam,cancelledAt:opensAt},[2,1,0],now),{status:409});
});

test('server grades exactly once without rounding up below-threshold scores',()=>{
  const result=gradeExam(exam,[2,1,1],now);
  assert.deepEqual(result,{score:2, total:3, percent:66.7, passed:false, submittedAt:now});
  assert.equal(gradeExam(exam,[2,1,0],now).passed,true);
  assert.equal(gradeExam(exam,[0,0,1],now).score,0);
  assert.throws(()=>gradeExam({...exam,result},[2,1,0],now),{status:409});
  for(const answers of [null, [], ['2',1,0], [0,1,4], [3,2], [0,1,2,3], Array(3)])
    assert.throws(()=>gradeExam(exam,answers,now),{status:400});
});

test('candidate views never reveal answer keys or model explanations',()=>{
  const answers=[2,1,1];
  const graded={...exam,answers,result:gradeExam(exam,answers,now)};
  for(const entry of [exam,graded]){
    const view=presentExam(entry,{detail:true,now});
    assert.equal(view.questions.length,3);
    assert.equal(view.questions[0].selected,entry.answers?.[0]);
    assert.ok(!JSON.stringify(view).match(/correctAnswerIndex|explanation|authorId/));
    assert.equal(presentExam(entry,{now}).questions,undefined);
  }
  assert.equal(presentExam(graded,{staff:true,detail:true,now}).questions[0].correctAnswerIndex,2);
});

function request(user,method,url,body,headers={}) {
  return new Promise(resolve=>{
    const req={user,method,url,body,get:key=>headers[key]};
    const res={
      status(n){ this.code=n; return this; }, set(){return this},
      json(data){resolve({code:this.code||200,...data});},
      sendStatus(code){resolve({code});}
    };
    router.handle(req,res,()=>resolve({code:404}));
  });
}

test('candidate isolation, author ownership, publication snapshots and concurrent submissions',async t=>{
  const user={id:'a'.repeat(24),role:'brother'};
  const author={id:'b'.repeat(24),role:'admin'};
  const headers={'X-Candidate-Id':user.id};
  const stores={};
  const matches=(row,query)=>Object.entries(query).every(([field,value])=>{
    if(value?.$in)return value.$in.includes(row[field]);
    if(value?.$lte)return row[field]<=value.$lte;
    if(value?.$gt)return row[field]>value.$gt;
    return value==null ? row[field]==null : row[field]===value;
  });
  t.mock.method(User,'exists',async ()=>true);
  t.mock.method(User.db,'collection',name=>{
    const rows=stores[name]??=[];
    return {
      insertOne:async row=>{rows.push(structuredClone(row));},
      find:filter=>({toArray:async()=>rows.filter(row=>matches(row,filter))}),
      findOne:async query=>structuredClone(rows.find(row=>matches(row,query))),
      updateOne:async(query,update)=>{
        const record=rows.find(row=>matches(row,query));
        if(record)Object.assign(record,update.$set);
        return {modifiedCount:Number(!!record),matchedCount:Number(!!record)};
      }
    };
  });

  assert.equal((await request(user,'GET','/bank')).code,403);
  assert.equal((await request(user,'GET','/',{}, {'X-Candidate-Id':author.id})).code,403);
  assert.equal((await request(author,'GET','/')).code,400);
  const saved=await request(author,'POST','/bank',item);
  const schedule={title:'Test', passMark:100, questionIds:[saved.id], closesAt:new Date(Date.now()+300000).toISOString()};
  assert.equal((await request({...author,id:'c'.repeat(24)},'POST','/',schedule,headers)).code,409);
  const assignment=await request(author,'POST','/',schedule,headers);
  assert.equal(assignment.code,200);
  const url='/'+assignment.exam.id;
  const changed=await request(author,'PUT','/bank/'+saved.id,{...item,correctAnswerIndex:3});
  assert.equal(changed.code,200);
  assert.equal((await request(user,'GET',url)).exam.questions[0].correctAnswerIndex,undefined);
  assert.equal((await request({...user,id:'e'.repeat(24)},'GET',url)).code,404);
  assert.equal((await request(author,'POST',url+'/submit',{answers:[2]},headers)).code,403);
  const submit=()=>request(user,'POST',url+'/submit',{answers:[2],score:0});
  const results=await Promise.all([submit(),submit()]);
  assert.deepEqual(results.map(result=>result.code).sort(),[200,409]);
  assert.equal(results.find(result=>result.code===200).result.score,1);
  assert.equal((await request(author,'POST',url+'/cancel',{},headers)).code,409);
});
