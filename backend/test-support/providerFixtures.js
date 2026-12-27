// Preloaded only by review.cjs --test-providers. No network requests pass through this module.
import assert from 'node:assert/strict';
if(process.env.RBC_REVIEW!=='1'||process.env.RBC_SIMULATED_PROVIDERS!=='1')throw Error('Local provider tests only.');
let sequence=0;
globalThis.fetch=async (address,options)=>{
  const url=new URL(address);
  const body=JSON.parse(options.body);
  assert.equal(options.method,'POST');
  assert.equal(options.redirect,'error');
  if(url.origin==='https://generativelanguage.googleapis.com'){
    assert.equal(options.headers['x-goog-api-key'],'local-test-gemini');
    assert.equal(url.search,'');
    assert.match(url.pathname,/^\/v1beta\/models\/gemini-flash-lite-latest:generateContent$/);
    const schema=body.generationConfig.responseSchema;
    const prompt=body.contents[0].parts[0].text;
    assert.doesNotMatch(prompt,/rbc.invalid|test-telegram|Anu|Bala/);
    sequence++;
    let value;
    if(schema.properties?.ready)value={ready:true};
    else if(schema.type==='ARRAY'){
      const size=Number(prompt.match(/exactly (\d+)/)[1]);
      value=Array.from({length:size},(_,i)=>({
        text:'Sample '+sequence+' question '+(i+1)+' · Which protocol is used for secure web pages?',
        options:['HTTPS','FTP','POP','SMTP'],correctAnswerIndex:0,category:'CS-Fundamentals',explanation:'HTTPS is the secure web protocol.'
      }));
    }else if(schema.properties?.points){
      value={title:'Sample topic '+sequence+' · Web basics',category:'Computing',description:'Practice writing.',
        points:Array.from({length:10},(_,i)=>'A sample sentence for point '+(i+1)+'.')};
    }else{
      value={title:'Sample scenario',scenario:'The laptop lost power before a file was saved.',badge:'Memory',emoji:'💡',
        diagnosticQuestion:'Where was the unsaved edit?',options:['On paper','In RAM','In the printer','In the mouse'],
        correctIndex:1,explanation:'Unsaved edits can be lost from memory.',collegeLifeRule:'Save your work.'};
    }
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(value)}]}}]});
  }
  assert.equal(url.origin,'https://api.telegram.org');
  assert.ok(url.pathname.startsWith('/bot111111:local-test-telegram-token/'));
  const method=url.pathname.split('/').pop();
  if(method==='getMe')return Response.json({ok:true,result:{is_bot:true,username:'rbc_test_bot'}});
  assert.equal(body.chat_id,'-123456789');
  if(method==='getChat')return Response.json({ok:true,result:{id:-123456789}});
  assert.equal(method,'sendMessage');
  assert.match(body.text,/Developer skills/);
  assert.doesNotMatch(body.text,/rbc.invalid|api_key|base64|writing example|local-test/i);
  assert.equal(body.parse_mode,undefined);
  return Response.json({ok:true,result:{message_id:++sequence}});
};
