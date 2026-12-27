import {test,expect} from '@playwright/test';
import {createRequire} from 'node:module';
const sharp=createRequire(new URL('../../backend/package.json',import.meta.url))('sharp');

const button=(page,name)=>page.getByRole('button',{name,exact:typeof name==='string'}).first();
const api=async (page,route,body,id)=>{
  const response=await page.request.fetch('/api/'+route,{method:body?'POST':'GET',
    headers:id?{'X-Candidate-Id':id}:{},data:body??undefined});
  expect(response.status(),route+' '+response.status()).toBe(200);
  return response.json();
};
const state=async(page,id)=>(await api(page,'sync/state',null,id)).data;
const nav=async(page,name)=>{
  const menu=page.locator('button[aria-controls=supervisor-navigation]');
  if(await menu.getAttribute('aria-expanded')==='false')await menu.click();
  await button(page,name).click();
};
async function fit(page,label){
  await page.waitForTimeout(350);
  const [view,width]=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
  expect.soft(width,label+' horizontal scroll').toBeLessThanOrEqual(view+1);
}
const run = async ({browser,baseURL,viewport,isMobile},scenario)=>{
  const contexts=[],errors=[];
  const login=async name=>{
    const ctx=await browser.newContext({baseURL,viewport,isMobile,hasTouch:isMobile,timezoneId:'Asia/Kolkata'});
    contexts.push(ctx);
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort());
    const page=await ctx.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror',e=>{errors.push(e.message);console.log('Browser error',e.message.slice(0,100))});
    page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('auth/me'))console.log('HTTP',r.status(),new URL(r.url()).pathname)});
    page.on('dialog',d=>d.accept());
    await page.goto(name==='Supervisor'?'/':'/test',{waitUntil:'domcontentloaded',timeout:45000});
    await button(page,name).click();
    await expect(page.locator('summary').first()).toBeAttached();
    return page;
  };
  try{
    const admin=await login('Supervisor');
    const {users}=await api(admin,'sync/candidates');
    const id=users.find(p=>p.name==='Anu')._id;
    const update=(route,body)=>api(admin,'sync/'+route,body,id);
    await update('reset-all',{});
    await update('settings',{module2QuestionLimit:3,module2WindowEnabled:false,module4Override:true,module1WordTarget:50,resetDays:true});
    await button(admin,/Anu/).click();
    const candidate=await login('Anu');
    await expect(button(candidate,/OPEN FULLSCREEN WRITING/i)).toBeVisible();
    await scenario({admin,id,update,candidate,login,baseURL});
    expect(errors).toEqual([]);
  }finally{await Promise.all(contexts.map(c=>c.close()));}
};
test('navigation, candidate separation, typing, revision, review and archive',async ({browser,baseURL,viewport,isMobile})=>run({browser,baseURL,viewport,isMobile},async({admin,id,update,candidate,login,baseURL})=>{
  const bala=await login('Bala');
  expect((await state(bala)).module2QuestionLimit).toBe(50);
  expect((await state(candidate)).module2QuestionLimit).toBe(3);
  expect((await api(candidate,'network-info')).localCandidateUrl).toBe(baseURL+'/test');
  await fit(candidate,'candidate');
  await fit(admin,'dashboard');
  for(const i of [2,3,4,1]){
    await nav(admin,new RegExp('Module '+i+':'));
    await expect(admin).toHaveURL(new RegExp('/admin/module-'+i));
    await fit(admin,'module '+i);
  }
  for(const attempt of [1,2]){
    await button(candidate,/OPEN FULLSCREEN WRITING/i).click();
    await candidate.locator('textarea').first().fill(('writing example '+attempt+' ').repeat(21));
    await button(candidate,/^FINISH$/i).click();
    await expect.poll(async()=>(await state(admin,id)).tasks[0].status).toBe('SUBMITTED');
    if(attempt===1){
      await update('task-verdict',{taskId:'mod-1-keyboard',verdict:'REJECTED',auditorNotes:'Revise'});
      await expect.poll(async()=>(await state(candidate)).tasks[0].status).toBe('REDO');
      await candidate.reload();
    }
  }
  await button(admin,/approve/i).last().click();
  await expect.poll(async()=>(await state(candidate)).tasks[0].status).toBe('VERIFIED');
  await nav(admin,/^Archive/);
  await fit(admin,'archive');
  await expect(button(admin,/Keyboard \(\d+\)/)).toBeVisible();
  await admin.getByPlaceholder(/Search by date/).fill('writing example 2');
  await expect(admin.getByText(/writing example 2/i).first()).toBeVisible();
  const download=admin.waitForEvent('download');
  await admin.getByTitle('Download complete archive as JSON report').click();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);
  await update('reset-task',{taskId:'mod-1-keyboard'});
  expect((await state(candidate)).tasks[0].status).toBe('PENDING');
  expect((await state(bala)).tasks[0].status).toBe('PENDING');
  await bala.locator('summary').first().click();
  await button(bala,'Sign out').click();
  await expect(button(bala,'Sign in')).toBeVisible();
}));

test('quiz, live video, server grade and single submission',async ({browser,baseURL,viewport,isMobile})=>run({browser,baseURL,viewport,isMobile},async({admin,id,candidate})=>{
  await nav(admin,/Module 2:/);
  await candidate.addInitScript(()=>{
    // Deterministic synthetic stream. No permission prompts or physical devices.
    navigator.mediaDevices.getUserMedia=async constraints=>{
      if(constraints.audio!==false) throw Error('Unexpected microphone request');
      const canvas=document.createElement('canvas');
      canvas.width=320;canvas.height=200;
      const context=canvas.getContext('2d');
      const stream=canvas.captureStream(12);
      window.testStream=stream;
      const timer=setInterval(()=>{
        if(!stream.active){clearInterval(timer);return;}
        context.fillStyle='#346fff';
        context.fillRect(0,0,320,200);
        context.fillStyle='white';
        context.fillText('Sample '+Date.now(),20,80);
      },100);
      return stream;
    };
  });
  const request=candidate.waitForResponse(r=>r.url().includes('/api/quiz/session?'));
  await candidate.goto('/quiz');
  const session=await (await request).json();
  expect(session.questions).toHaveLength(3);
  await fit(candidate,'quiz');
  await button(candidate,'Share camera').click();
  await button(admin,'Watch live').click();
  await expect(admin.getByText('Live video',{exact:true})).toBeVisible({timeout:25000});
  await expect.poll(()=>admin.locator('video').first().evaluate(v=>v.videoWidth)).toBeGreaterThan(0);
  await admin.getByPlaceholder('Live feedback').fill('Review your answer');
  await button(admin,'Send').click();
  await expect(candidate.getByText('Review your answer',{exact:false})).toBeVisible();
  await button(candidate,'Dismiss').click();
  await button(admin,'Stop watching').click();
  await expect.poll(async()=>(await api(candidate,'quiz/webrtc/status')).hasAnswer).toBeFalsy();
  await button(admin,'Watch live').click();
  await expect(admin.getByText('Live video',{exact:true})).toBeVisible({timeout:22000});
  await button(candidate,'Stop sharing').click();
  await expect.poll(()=>candidate.evaluate(()=>window.testStream.active)).toBe(false);
  await expect(admin.getByText(/Waiting for the candidate to share/)).toBeVisible();
  const result=candidate.waitForResponse(r=>r.url().endsWith('/api/quiz/grade'),{timeout:50000});
  for(const q of session.questions){
    expect(q.correctAnswerIndex).toBeUndefined();
    await candidate.getByText(q.options[0],{exact:true}).last().click();
    await button(candidate,/^check$/i).click();
    await button(candidate,/^(continue|finish)$/i).click();
  }
  const {grade}=await (await result).json();
  await expect(candidate.getByText(grade.percentage+'%',{exact:true})).toBeVisible();
  await expect(candidate.getByText('+'+grade.xpEarned,{exact:true})).toBeVisible();
  await button(candidate,/continue/i).click();
  await expect(candidate).toHaveURL(/\/test/);
  const saved=await state(admin,id);
  expect(saved.tasks[1].percentage).toBe(grade.percentage);
  await button(admin,'Approve assessment').click();
  await expect.poll(async()=>(await state(candidate)).tasks[1].status).toBe('VERIFIED');
  expect(saved.notifications.filter(n=>n.taskId==='mod-2-duolingo')).toHaveLength(1);
}));

test('handwriting pages, OCR, image review and duplicates',async ({browser,baseURL,viewport,isMobile})=>run({browser,baseURL,viewport,isMobile},async({admin,id,update,candidate,login})=>{
  const text=Buffer.from('<svg width="900" height="240" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="white"/><text x="40" y="155" font-family="Arial" font-size="64" fill="black">SENTINEL TEST PAGE</text></svg>');
  const files=[{name:'sample.png',mimeType:'image/png',buffer:await sharp(text).png().toBuffer()},
    {name:'pixel.png',mimeType:'image/png',buffer:await sharp({create:{width:1,height:1,channels:3,background:'blue'}}).png().toBuffer()}];
  const send=async()=>{
    await candidate.locator('input[type=file]').first().setInputFiles(files);
    await button(candidate,/Submit handwritten pages/i).click();
    await expect.poll(async()=>(await state(admin,id)).tasks[2].status,{timeout:30000}).toBe('SUBMITTED');
  };
  await send();
  const {images}= (await state(admin,id)).tasks[2];
  expect(images).toHaveLength(2);
  expect(images[1].exifData.deviceModel).toBeFalsy();
  expect(images[1].exifData.resolution).toMatch(/1\s*[×x]\s*1/);
  expect(images[0].ocr.extractedText).toContain('SENTINEL');
  const other=await login('Bala');
  expect((await other.request.get(images[0].dataUrl)).ok()).toBeFalsy();
  await nav(admin,/Module 3:/);
  await admin.getByText(/Page 1 · sample.png/).first().click();
  await expect(admin.getByText(/SENTINEL TEST PAGE/).first()).toBeVisible();
  await expect.poll(()=>admin.locator('img[src*="/api/sync/photo/"]').first().evaluate(el=>el.naturalWidth)).toBeGreaterThan(0);
  await update('task-verdict',{taskId:'mod-3-writing',verdict:'REJECTED',auditorNotes:'Resend'});
  await candidate.reload();
  await send();
  expect((await state(admin,id)).tasks[2].images.every(p=>p.duplicate)).toBeTruthy();
  await button(admin,/approve/i).click();
  await expect.poll(async()=>(await state(candidate)).tasks[2].status).toBe('VERIFIED');
}));

test('workstation keyboard, terminal, files, processes, Git, reset and review',async ({browser,baseURL,viewport,isMobile})=>run({browser,baseURL,viewport,isMobile},async({admin,id,candidate,update})=>{
  const progress=async(key)=> (await state(admin,id)).drillProgress?.['mod4_'+key];
  await update('reset-task',{taskId:'mod-4-techhardware'});
  await nav(admin,/Module 4:/);
  await button(candidate,/Launch OS Workstation/i).click();
  await expect(candidate.getByRole('heading',{name:'Developer Survival'})).toBeVisible();
  await fit(candidate,'developer skills');
  await button(candidate,/Keyboard Ninja/).click();
  if(isMobile){
    await button(candidate,'CTRL').click();
    await button(candidate,'C').click();
  }else await candidate.keyboard.press('Control+c');
  await expect.poll(()=>progress('t1Index')).toBe(1);
  await button(candidate,/All modules/).click();
  await button(candidate,/Terminal Rookie/).click();
  const terminal=candidate.locator('form input[type="text"]:visible').last();
  await terminal.fill('pwd');
  await terminal.press('Enter');
  await expect.poll(()=>progress('t2Index')).toBe(1);
  await candidate.reload();
  await button(candidate,/Launch OS Workstation/i).click();
  await button(candidate,/Terminal Rookie/).click();
  await expect(candidate.getByText(/Task 2 of/).first()).toBeVisible();
  await button(candidate,/All modules/).click();
  await button(candidate,/File Architect/).click();
  await candidate.getByText('notes.pdf.exe',{exact:true}).first().click();
  await button(candidate,/flag as malware/i).click();
  await expect.poll(()=>progress('t3Solved')).toEqual([1]);
  await button(candidate,/All modules/).click();
  await button(candidate,/Crash Doctor/).click();
  await candidate.getByRole('row').filter({hasText:'chrome_helper.exe'}).getByRole('button',{name:'End Task'}).click();
  await expect.poll(()=>progress('t4Day')).toBe(2);
  await button(candidate,/All modules/).click();
  await button(candidate,/Git Factory/).click();
  for(const cmd of ['git init','git add .','git commit -m "initial commit"','git push -u origin main']){
    await candidate.getByText(cmd,{exact:true}).first().click();
  }
  await expect.poll(()=>progress('t5Day')).toBe(2);
  await button(candidate,/All modules/).click();
  await button(candidate,/Submit workstation audit/i).click();
  await expect.poll(async()=>(await state(admin,id)).tasks[3].status).toBe('SUBMITTED');
  expect((await state(candidate)).tasks[3].masteryPercent).toBe(7);
  await button(admin,'Approve').click();
  await expect.poll(async()=>(await state(candidate)).tasks[3].status).toBe('VERIFIED');
  await button(admin,'Force Reset Track').click();
  await expect.poll(async()=>(await state(candidate)).tasks[3].status).toBe('PENDING');
  await button(admin,'Master Track').click();
  await expect.poll(()=>progress('t1Day')).toBe(7);
  await button(admin,'Reset Track').click();
  await expect.poll(()=>progress('t1Day')).toBe(1);
}));

test('24/7 access, ungraded practice, supervision and account isolation',async ({browser,baseURL,viewport,isMobile})=>run({browser,baseURL,viewport,isMobile},async({admin,id,candidate,update})=>{
  await nav(admin,/Module 2:/);
  await expect(admin.getByText('Open 24/7')).toBeVisible();
  await candidate.goto('/quiz');
  await expect(button(candidate,'Share camera')).toBeVisible();
  await candidate.goto('/test');
  await button(candidate,/Open Daily Quest/i).click();
  await button(candidate,'Practice Any Day').click();
  await button(candidate,/Start Day 1 Quest/i).click();
  await expect(button(candidate,'Share camera')).toBeVisible();
  await candidate.getByTitle('Exit Practice').click();
  await expect(button(candidate,'Practice Any Day')).toBeVisible();
  expect((await state(candidate)).tasks[1].status).toBe('PENDING');
  expect((await candidate.request.get('/api/quiz/session')).status()).toBe(200);
  expect((await candidate.request.post('/api/sync/settings',{data:{module2QuestionLimit:8}})).status()).toBe(403);
  await api(candidate,'sync/breach',{breachData:{title:'Review exercise',severity:'TEST',timestamp:new Date().toISOString()}});
  expect((await state(admin,id)).isRedLockdown).toBe(true);
  await button(admin,/disarm/i).click();
  await expect.poll(async()=>(await state(candidate)).isRedLockdown).toBe(false);
  expect((await state(candidate)).isRedLockdown).toBe(false);
  await update('review',{action:'resetStrikes'});
  expect((await state(candidate)).strikes).toBe(0);
  await update('review',{action:'clearAlarms'});
  expect((await state(candidate)).alarmHistory).toHaveLength(0);
}));


test('supervisor search, candidate creation and password sign-in',async({browser,baseURL,viewport,isMobile})=>run({browser,baseURL,viewport,isMobile},async({admin,candidate})=>{
  const email='review-'+Date.now()+'@rbc.invalid';
  const password='Demo-'+crypto.randomUUID();
  const displayName='QA '+(isMobile?'mobile':'desktop');
  await button(admin,'Search supervisor pages').click();
  const search=admin.getByRole('searchbox',{name:'Find supervisor pages'});
  await search.fill('Handwriting');
  await expect(button(admin,/Module 1:/)).toHaveCount(0);
  await button(admin,/Module 3:/).click();
  await expect(admin).toHaveURL(/module-3/);
  await admin.locator('summary').first().click();
  await admin.getByPlaceholder('Name',{exact:true}).fill(displayName);
  await admin.getByPlaceholder('Email',{exact:true}).fill(email);
  await admin.getByPlaceholder('Password',{exact:true}).fill(password);
  await button(admin,'Create').click();
  await expect(admin.getByText('Account created.')).toBeVisible();
  const directory=await api(admin,'sync/candidates');
  const created=directory.users.find(c=>c.email===email);
  expect(created.name).toBe(displayName);
  await admin.locator('details select').first().selectOption(created._id);
  await expect(admin.locator('summary').first()).toContainText(displayName);
  await candidate.locator('summary').first().click();
  await button(candidate,'Sign out').click();
  await candidate.getByPlaceholder('Email',{exact:true}).fill(email);
  await candidate.getByPlaceholder('Password',{exact:true}).fill(password);
  await button(candidate,'Sign in').click();
  await expect(candidate.locator('summary').first()).toHaveText(displayName);
  expect((await state(candidate)).tasks.every(t=>t.status==='PENDING')).toBe(true);
  await candidate.reload();
  await expect(candidate.locator('summary').first()).toHaveText(displayName);
  await fit(candidate,'new account');
}));

test('provider workflow checks Gemini content tools, Telegram schedule, preview and one-time delivery',async({browser,baseURL,viewport,isMobile})=>{
  test.skip(process.env.RBC_SIMULATED_PROVIDERS!=='1','Run via npm run test:providers');
  await run({browser,baseURL,viewport,isMobile},async({admin})=>{
    const {users}=await api(admin,'sync/candidates');
    const targetName=isMobile?'Bala':'Anu';
    const otherName=isMobile?'Anu':'Bala';
    const targetId=users.find(p=>p.name===targetName)._id;
    const otherId=users.find(p=>p.name===otherName)._id;
    await nav(admin,'Integrations');
    await expect(admin).toHaveURL(/\/admin\/integrations/);
    await expect(admin.getByRole('note')).toContainText('Provider simulation');
    await fit(admin,'integrations');

    // Gemini verification and content tools
    await button(admin,'Check Gemini').click();
    await expect(admin.getByText('Gemini generation verified.')).toBeVisible();
    await button(admin,'Prepare six questions').click();
    await expect(admin.getByText('6 new Gemini questions prepared.')).toBeVisible();
    await button(admin,'View current topic').click();
    await expect(admin.getByText('Gemini writing topic loaded.')).toBeVisible();
    await button(admin,'Try a scenario').click();
    await expect(admin.getByText('Gemini scenario generated.')).toBeVisible();
    await expect(admin.getByText('Sample scenario')).toBeVisible();
    await expect(admin.getByText('In RAM')).toBeVisible();

    // Telegram verification and schedule guard across candidates
    await button(admin,'Check Telegram').click();
    await expect(admin.getByText('Bot and chat verified. No message sent.')).toBeVisible();
    await expect(admin.getByText(/rbc_test_bot/)).toBeVisible();

    // Duplicate delivery guard from the desktop pass is visible when running mobile
    if(isMobile){
      await expect(button(admin,'Sent today')).toBeDisabled();
      await admin.locator('summary').first().click();
      await admin.locator('details select').first().selectOption(targetId);
      await expect(admin.locator('summary').first()).toContainText(targetName);
      await expect(admin.getByTestId('digest')).toContainText(targetName);
    }

    await button(admin,'Enable daily digest').click();
    await expect(admin.getByText('Daily schedule saved.')).toBeVisible();
    await admin.locator('summary').first().click();
    await admin.locator('details select').first().selectOption(otherId);
    await expect(admin.getByText('This chat has a schedule for '+targetName+'. Pause it there before switching.')).toBeVisible();
    await expect(button(admin,'Enable daily digest')).toBeDisabled();

    await admin.locator('summary').first().click();
    await admin.locator('details select').first().selectOption(targetId);
    await button(admin,'Pause schedule').click();
    await expect(admin.getByText('Daily schedule paused.')).toBeVisible();

    // Confirmed single delivery
    await expect(admin.getByTestId('digest')).toContainText('Developer skills');
    await expect(button(admin,'Send digest now')).toBeDisabled();
    await admin.getByRole('checkbox',{name:/Send this preview to chat/}).check();
    await button(admin,'Send digest now').click();
    await expect(admin.getByText('Simulated delivery confirmed.')).toBeVisible();
    await expect(button(admin,'Sent today')).toBeDisabled();
    await fit(admin,'integrations-after');
  });
});

