// Assessment questions come from validated Gemini responses, saved items and local exercises.
import { Question } from '../models/Question.js';
import { getIsConnected } from '../config/db.js';
import {randomUUID} from 'node:crypto';
import {geminiJSON} from './geminiClient.js';

let aiPrefetchedQueue = [];

const MAX_RECENTLY_SERVED = 500;
const recentlyServedTexts = new Set();
const recentlyServedOrder = [];

/**
 * Normalizes question text for robust deduplication comparison
 */
export function normalizeQuestionText(text) {
  if (!text || typeof text !== 'string') return '';
  return text.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Records a question as served so consecutive sessions will NOT repeat it
 */
export function markAsRecentlyServed(text) {
  const norm = normalizeQuestionText(text);
  if (!norm) return;
  if (!recentlyServedTexts.has(norm)) {
    recentlyServedTexts.add(norm);
    recentlyServedOrder.push(norm);
    if (recentlyServedOrder.length > MAX_RECENTLY_SERVED) {
      const oldest = recentlyServedOrder.shift();
      recentlyServedTexts.delete(oldest);
    }
  }
}

/**
 * Checks if a question was recently served
 */
export function isRecentlyServed(text) {
  const norm = normalizeQuestionText(text);
  return norm ? recentlyServedTexts.has(norm) : false;
}

/**
 * Fisher-Yates array shuffler
 */
function shuffleArray(arr) {
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Shuffles options for a question and recalculates the correctAnswerIndex
 */
export function randomizeOptionPlacement(question) {
  if (!question || !Array.isArray(question.options) || question.options.length !== 4) {
    return question;
  }
  const originalCorrectOption = question.options[question.correctAnswerIndex ?? 0];
  const shuffledOptions = shuffleArray(question.options);
  const newIndex = shuffledOptions.indexOf(originalCorrectOption);

  return {
    ...question,
    options: shuffledOptions,
    correctAnswerIndex: newIndex >= 0 ? newIndex : 0
  };
}

const ENGLISH_TOPIC_POOLS = [
  "digital computer navigation, keyboard shortcuts, mouse navigation, desktop workspace, monitors, audio devices",
  "web browsing, bookmarks, hyperlinks, download vs upload, browser tabs, search engine queries, Wi-Fi connections",
  "workplace emails, polite subject lines, file attachments, reply all, out of office messages, greetings",
  "operating system basics, files, desktop folders, recycle bin, copy and paste, undo, saving documents, cloud drives",
  "cybersecurity fundamentals, strong passwords, 2-factor verification, phishing links, lock screen, antivirus",
  "office productivity, spreadsheets, word documents, presentation slides, printing, spellcheck, formatting text",
  "common workplace English, asking for help, reporting technical issues, scheduling a meeting, polite requests"
];

const CODING_TOPIC_POOLS = [
  "variables, let, const, data types (strings, numbers, booleans), storing values, variable naming",
  "conditional statements, if, else if, else, comparison operators (===, >, <), logical AND (&&), logical OR (||)",
  "loops, for loops, while loops, repeating code, loop counters, break statement, iteration",
  "functions, parameters, arguments, return values, calling functions, reusable logic",
  "arrays and lists, array index starting at 0, array length, adding items (.push), accessing elements",
  "web development basics, HTML tags (<div>, <p>, <a>, <button>, <input>), CSS styling (color, font-size, margin), JavaScript events (onclick)",
  "developer workflow, terminal commands, Git commits, code repositories, bugs, debugging, syntax errors, console.log"
];

export async function generateGeminiQuestions(count=6,{strict=false}={}){
  const n=Math.max(1,Math.min(20,count));
  const pick=pool=>pool[Math.floor(Math.random()*pool.length)];
  const prompt=[
    'Generate exactly '+n+' unique multiple choice questions as a JSON array.',
    'Create a balanced beginner-level mix of workplace English and software basics.',
    'English theme: '+pick(ENGLISH_TOPIC_POOLS)+'. Coding theme: '+pick(CODING_TOPIC_POOLS)+'.',
    'Use four different short options and exactly one correct answer per question.',
    'Return text, options, zero-based correctAnswerIndex (0 to 3), category and a one-sentence explanation.',
    'Use a concise topic label such as EN-Grammar or JS-Arrays. Keep questions self-contained.',
    'Variation '+randomUUID()
  ].join('\n');
  const result=await geminiJSON('quiz',prompt,Math.max(2048,350*n),{strict});
  if(!result)return [];
  const unique=new Map();
  for(const item of result.parsed){
    const text=normalizeQuestionText(item.text);
    if(text.length<5||unique.has(text))continue;
    unique.set(text,{id:randomUUID(),text:item.text.trim(),options:item.options.map(v=>v.trim()),
      correctAnswerIndex:item.correctAnswerIndex,category:item.category.trim(),difficulty:'beginner',
      explanation:item.explanation.trim(),source:'gemini-ai'});
    if(unique.size>=n)break;
  }
  return [...unique.values()];
}

async function saveQuestions(items){
  if(!items.length||!getIsConnected())return;
  try{
    await Question.bulkWrite(items.map(({id,...item})=>({updateOne:{
      filter:{text:item.text,source:'gemini-ai'},update:{$setOnInsert:{...item,formatVersion:2}},upsert:true
    }})),{ordered:false});
  }catch{console.warn('[Question bank] Could not persist generated questions.');}
}

export async function prepareGeminiBatch(count){
  const items=await generateGeminiQuestions(count,{strict:true});
  const seen=new Set(aiPrefetchedQueue.map(q=>normalizeQuestionText(q.text)));
  const fresh=items.filter(q=>!seen.has(normalizeQuestionText(q.text))&&!isRecentlyServed(q.text));
  if(!fresh.length)throw Object.assign(new Error('No new questions were returned.'),{code:'NO_NEW_QUESTIONS'});
  aiPrefetchedQueue=[...fresh,...aiPrefetchedQueue].slice(0,100);
  await saveQuestions(fresh);
  return fresh.length;
}

function generateRichEmergencyQuestions() {
  const templates = [
    // -------------------------------------------------------------
    // PILLAR 1: BASIC CODING QUESTIONS
    // -------------------------------------------------------------
    {
      text: "In JavaScript, which keyword is used to declare a variable that cannot be reassigned?",
      options: ["const", "var", "change", "let"],
      answer: 0,
      cat: "Coding",
      codeSnippet: "const maxScore = 100;\n// maxScore cannot be changed",
      exp: "'const' creates a constant variable whose reference cannot be reassigned."
    },
    {
      text: "In JavaScript, which keyword is used to declare a variable whose value can change later?",
      options: ["let", "fixed", "freeze", "locked"],
      answer: 0,
      cat: "Coding",
      codeSnippet: "let count = 0;\ncount = count + 1;",
      exp: "'let' allows you to reassign variables later in your program."
    },
    {
      text: "What will the following code output to the developer console?\nconsole.log(5 + 3);",
      options: ["8", "53", "Error", "undefined"],
      answer: 0,
      cat: "Coding",
      codeSnippet: "console.log(5 + 3);",
      exp: "The + operator adds the two numbers 5 and 3 to produce 8."
    },
    {
      text: "In programming, what data type represents text surrounded by quotation marks?",
      options: ["String", "Number", "Boolean", "Array"],
      answer: 0,
      cat: "Coding",
      codeSnippet: 'let studentName = "Alex";',
      exp: "Text surrounded by quotes (' or \") is called a String."
    },
    {
      text: "Which boolean value indicates that a condition is true?",
      options: ["true", "yes", "valid", "correct"],
      answer: 0,
      cat: "Coding",
      codeSnippet: "let isPassed = true;",
      exp: "In programming, Boolean values are strictly 'true' or 'false'."
    },
    {
      text: "What statement is used to execute a block of code only if a specific condition is met?",
      options: ["if", "repeat", "stop", "call"],
      answer: 0,
      cat: "Coding",
      codeSnippet: "if (score >= 70) {\n  console.log('Passed');\n}",
      exp: "The 'if' statement provides conditional branching."
    },
    {
      text: "What type of loop repeats code while a counter increments from 0 up to a limit?",
      options: ["for loop", "stop loop", "jump loop", "break loop"],
      answer: 0,
      cat: "Coding",
      codeSnippet: "for (let i = 0; i < 5; i++) {\n  console.log(i);\n}",
      exp: "A 'for loop' repeats code a specific number of times."
    },
    {
      text: "In JavaScript, what index number corresponds to the FIRST item in an array?",
      options: ["0", "1", "-1", "first"],
      answer: 0,
      cat: "Coding",
      codeSnippet: "let fruits = ['Apple', 'Banana'];\nconsole.log(fruits[0]); // Apple",
      exp: "Arrays are zero-indexed, so the first element is always at index 0."
    },
    {
      text: "Which method adds a new element to the very end of a JavaScript array?",
      options: [".push()", ".pop()", ".add()", ".insert()"],
      answer: 0,
      cat: "Coding",
      codeSnippet: "let list = [1, 2];\nlist.push(3); // [1, 2, 3]",
      exp: "The .push() method appends an item to the end of an array."
    },
    {
      text: "What keyword is used inside a function to return a calculated result back to the caller?",
      options: ["return", "output", "send", "give"],
      answer: 0,
      cat: "Coding",
      codeSnippet: "function add(a, b) {\n  return a + b;\n}",
      exp: "'return' passes the result of a function back to whoever called it."
    },

    // -------------------------------------------------------------
    // PILLAR 3: ENGLISH GRAMMAR QUESTIONS
    // -------------------------------------------------------------
    {
      text: "She _____ to the office every Monday morning.",
      options: ["goes", "go", "going", "gone"],
      answer: 0,
      cat: "Grammar",
      exp: "Third-person singular ('she') in simple present takes 'goes'."
    },
    {
      text: "Yesterday, I _____ an email to my team supervisor.",
      options: ["sent", "send", "sending", "sends"],
      answer: 0,
      cat: "Grammar",
      exp: "'Yesterday' requires the past tense form 'sent'."
    },
    {
      text: "We are _____ on a new software application today.",
      options: ["working", "work", "worked", "works"],
      answer: 0,
      cat: "Grammar",
      exp: "Present continuous uses 'are' + verb-ing ('working')."
    },
    {
      text: "The laptop is placed _____ the desk.",
      options: ["on", "at", "to", "into"],
      answer: 0,
      cat: "Grammar",
      exp: "We say something is 'on' a flat surface like a desk."
    },
    {
      text: "He does not _____ how to fix the network cable.",
      options: ["know", "knows", "knew", "knowing"],
      answer: 0,
      cat: "Grammar",
      exp: "After 'does not', use the base form of the verb ('know')."
    },
    {
      text: "There _____ many computers in the technology laboratory.",
      options: ["are", "is", "was", "be"],
      answer: 0,
      cat: "Grammar",
      exp: "'Many computers' is plural, so it takes 'are'."
    },
    {
      text: "Please attach _____ file to the message before sending.",
      options: ["the", "a", "an", "them"],
      answer: 0,
      cat: "Grammar",
      exp: "'The' is used when referring to a specific file."
    },
    {
      text: "I have _____ coding for three hours today.",
      options: ["been", "be", "being", "was"],
      answer: 0,
      cat: "Grammar",
      exp: "Present perfect continuous uses 'have been' + verb-ing."
    },
    {
      text: "If you have any questions, you can ask _____.",
      options: ["me", "I", "my", "mine"],
      answer: 0,
      cat: "Grammar",
      exp: "'Me' is the object pronoun following the verb 'ask'."
    },
    {
      text: "We need to finish our tasks _____ 5:00 PM today.",
      options: ["by", "on", "at", "in"],
      answer: 0,
      cat: "Grammar",
      exp: "'By' indicates completion no later than a specific time deadline."
    },

    // -------------------------------------------------------------
    // PILLAR 4: ENGLISH FLUENCY & SPOKEN DIALOGUE QUESTIONS
    // -------------------------------------------------------------
    {
      text: "Colleague asks: 'Could you help me with this task?' What is the most polite, professional response?",
      options: ["'Sure, I would be happy to help!'", "'No way, do it yourself.'", "'Why are you asking?'", "'Wait forever.'"],
      answer: 0,
      cat: "Fluency",
      isFluency: true,
      exp: "'Sure, I would be happy to help!' is polite, friendly, and professional."
    },
    {
      text: "Workplace Greeting: When joining a video meeting in the morning, what is the best greeting to say clearly?",
      options: ["'Good morning everyone, can everyone hear me clearly?'", "'Why is this call happening?'", "'Mute me now.'", "'I am leaving.'"],
      answer: 0,
      cat: "Fluency",
      isFluency: true,
      exp: "Greeting the team and checking audio clarity is standard professional communication."
    },
    {
      text: "Speaking Practice: When you did not hear what someone said on a call, how do you politely ask them to repeat?",
      options: ["'Could you please repeat that? I could not hear you clearly.'", "'Speak louder right now.'", "'What is your problem?'", "'Say it again fast.'"],
      answer: 0,
      cat: "Fluency",
      isFluency: true,
      exp: "'Could you please repeat that?' is polite, natural, and standard workplace English."
    },
    {
      text: "Read Aloud: Complete the sentence: 'I am practicing my English and coding skills _____ every single day.'",
      options: ["consistently and diligently", "never and badly", "slowly without caring", "yesterday only"],
      answer: 0,
      cat: "Fluency",
      isFluency: true,
      exp: "'Consistently and diligently' describes dedicated, daily professional improvement."
    },
    {
      text: "Meeting Dialogue: When someone finishes explaining their project idea, how do you express polite agreement?",
      options: ["'That makes complete sense, thank you for explaining.'", "'I was not listening.'", "'Whatever you want.'", "'This is boring.'"],
      answer: 0,
      cat: "Fluency",
      isFluency: true,
      exp: "'That makes complete sense, thank you for explaining' shows active listening and courtesy."
    },
    {
      text: "Technical Fluency: How do you describe a completed bug fix clearly to your supervisor?",
      options: ["'I identified the issue and successfully resolved it.'", "'It was broken and I touched it.'", "'I don't know what happened.'", "'Somebody broke it.'"],
      answer: 0,
      cat: "Fluency",
      isFluency: true,
      exp: "'I identified the issue and successfully resolved it' demonstrates confidence and clear technical communication."
    }
  ];

  return templates.map((t, idx) => randomizeOptionPlacement({
    id: `dyn-emergency-${Date.now()}-${idx}`,
    text: t.text,
    options: t.options,
    correctAnswerIndex: t.answer,
    category: t.cat,
    difficulty: "beginner",
    explanation: t.exp,
    imageUrl: t.imageUrl || null,
    codeSnippet: t.codeSnippet || null,
    isFluency: Boolean(t.isFluency),
    source: "local-bank"
  }));
}

// Keep a full session available during a provider outage, even at the maximum limit.
function extraPractice(){
  const items=[];
  const verbs=[['send','sent'],['write','wrote'],['read','read'],['leave','left'],['meet','met'],
    ['begin','began'],['find','found'],['run','ran'],['build','built'],['choose','chose'],
    ['show','showed'],['buy','bought'],['give','gave'],['make','made'],['plan','planned'],
    ['save','saved'],['open','opened'],['close','closed'],['review','reviewed'],['fix','fixed']];
  for(const [verb,past] of verbs){
    const third=verb.endsWith('s')?verb+'es':verb+'s';
    const ing=verb==='run'?'running':verb==='plan'?'planning':verb==='begin'?'beginning':verb.replace(/e$/,'')+'ing';
    const alternatives=[verb===past?'reads':verb,third===past||past===verb?'readed':third,ing];
    items.push({text:'Which form of “'+verb+'” is the simple past tense?',options:[past,...alternatives],correctAnswerIndex:0,
      category:'EN-Grammar',explanation:'The simple past form of “'+verb+'” is “'+past+'”.'});
  }
  for(let i=0;i<90;i++){
    const a=i+3,b=2+i%7;
    const operators=['+','*','-','%','**'];
    const op=operators[i%operators.length];
    const left=op==='**'?a%14+2:a;
    const right=op==='**'?2+Math.floor(i/70):b;
    const answer=op==='+'?left+right:op==='*'?left*right:op==='-'?left-right:op==='%'?left%right:left**right;
    const expression=left+' '+op+' '+right;
    items.push({text:'What does the JavaScript expression '+expression+' evaluate to?',
      options:[answer,answer+1,answer+2,answer+3].map(String),correctAnswerIndex:0,category:'JS-Operators',
      explanation:expression+' evaluates to '+answer+'.'});
  }
  return items.map(q=>({...q,source:'local-bank',difficulty:'beginner',id:randomUUID()}));
}

export async function getOrGenerateBatch(requestedCount=50){
  const count=Math.max(3,Math.min(100,parseInt(requestedCount,10)||50));
  const selected=[],seen=new Set();
  const add=(q,reuse=false)=>{
    const text=normalizeQuestionText(q?.text);
    if(selected.length>=count||!text||seen.has(text)||(!reuse&&isRecentlyServed(text)))return;
    if(!Array.isArray(q.options)||q.options.length!==4||!Number.isInteger(q.correctAnswerIndex)||
      q.correctAnswerIndex<0||q.correctAnswerIndex>3)return;
    seen.add(text);
    selected.push(randomizeOptionPlacement({...q,id:randomUUID()}));
  };
  while(aiPrefetchedQueue.length && selected.length<count)add(aiPrefetchedQueue.shift());
  if(selected.length<count && getIsConnected()){
    try{
      const saved=await Question.aggregate([{$match:{source:'gemini-ai',formatVersion:2}},{$sample:{size:count*2}}]);
      for(const q of saved)add({...q,source:'saved-gemini'});
    }catch{console.warn('[Question bank] Saved questions unavailable.');}
  }
  if(selected.length<count){
    const generated=await generateGeminiQuestions(count-selected.length);
    generated.forEach(q=>add(q));
    await saveQuestions(generated);
  }
  if(selected.length<count){
    const pool=[...shuffleArray(generateRichEmergencyQuestions()),...shuffleArray(extraPractice())];
    pool.forEach(q=>add(q));
    if(selected.length<count)pool.forEach(q=>add(q,true));
  }
  selected.forEach(q=>markAsRecentlyServed(q.text));
  const sources=new Set(selected.map(q=>q.source));
  const source=sources.size===1?selected[0].source:'mixed';
  return {questions:shuffleArray(selected),source,timestamp:Date.now()};
}
