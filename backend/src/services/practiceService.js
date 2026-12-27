// Practice is ungraded. Only aggregate measurements and exercise IDs are retained.
export const passages = [
  'A good plan makes a large task easier to start. Keep a short list, finish one item, and check your work before moving on.',
  'The library opens at eight each morning. Students can reserve a quiet room, borrow books, or ask a librarian for help with research.',
  'Before you submit a change, run the tests and read the output. A small mistake in a file name can cause a build to fail.'
];

const vocabulary = [
  ['brief','Please keep the introduction ___ so we have time for questions.', 'short', 'costly', 'silent', 'distant'],
  ['reliable','Our team needs a ___ backup that works every time.', 'dependable', 'temporary', 'difficult', 'random'],
  ['assist','Can you ___ me with this task?', 'help', 'copy', 'delay', 'prevent'],
  ['improve','A daily reading habit can ___ your vocabulary.', 'make better', 'give away', 'take apart', 'leave behind'],
  ['clarify','Please ___ the sentence that confused the class.', 'make clear', 'leave blank', 'remove', 'disrupt'],
  ['adapt','The team had to ___ to a new schedule.', 'adjust', 'protest', 'commit', 'return'],
  ['concise','The editor cut repeated words to make the report more ___.', 'clear and short', 'technical', 'complete', 'personal'],
  ['infer','Readers can ___ the ending from the clues.', 'deduce', 'announce', 'dismiss', 'quote'],
  ['ambiguous','An ___ instruction can be understood in more than one way.', 'open to interpretation', 'incorrect', 'precise', 'incomplete'],
  ['mitigate','We added safeguards to ___ the risk.', 'reduce the impact of', 'measure', 'invite', 'ignore'],
  ['corroborate','The logs ___ her account of the outage.', 'support with evidence', 'obscure', 'summarize', 'complicate'],
  ['pragmatic','We chose a ___ solution we could deliver on time.', 'practical', 'expensive', 'theoretical', 'traditional']
].map(([word,sentence,answer,...others],index)=>{
  const options=[...others];
  options.splice((index*3+1)%4,0,answer);
  return {word,sentence,answer,options,level:1+Math.floor(index/4)};
});

// Restrict exercises to an explicit set of valid tokens. Never execute user code.
const puzzles = [
  ['Keep a constant','___ maxRetries = 3;', ['const'], 'Declare a binding that cannot be reassigned.', 'const prevents reassignment of this binding.'],
  ['Check the boundary','const pass = score ___ 70;', ['>='], 'A score of exactly 70 must pass.', 'The inclusive comparison accepts 70 and higher.'],
  ['Normalize a search','const term = input.___().toLowerCase();', ['trim'], 'Remove whitespace at both ends before comparing.', 'trim removes spaces at the start and end.'],
  ['Filter results','const passed = scores.___(n => n >= 70);', ['filter'], 'Return only the matching array entries.', 'filter creates an array containing values that pass the test.'],
  ['Transform data','const doubled = numbers.___(n => n * 2);', ['map'], 'Produce one transformed value per input.', 'map returns a new array of transformed values.'],
  ['Read nested data','const city = user.address___city;', ['?.'], 'Return undefined if address is missing.', 'Optional chaining safely handles null or undefined.'],
  ['Preserve zero','const count = saved ___ 10;', ['??'], 'Use 10 only for null or undefined.', 'Nullish coalescing preserves zero and false.'],
  ['Await a response','async function read(url) { return (___ fetch(url)).json(); }', ['await'], 'Wait for the response before parsing it.', 'await unwraps the promise before json is called.']
].map(([title,code,answers,hint,why],id)=>({id,title,code,answers,hint,why}));

export function measureTyping(reference,value,seconds) {
  // Levenshtein distance counts substitutions, omissions and extra characters once.
  let row=Array.from({length:value.length+1},(_,i)=>i);
  for(let i=0;i<reference.length;i++){
    const next=[i+1];
    for(let j=0;j<value.length;j++)next.push(Math.min(
      row[j+1]+1,next[j]+1,row[j]+Number(value[j]!==reference[i])
    ));
    row=next;
  }
  const errors=row[value.length];
  const counts={};
  for(const key of value.toLowerCase())if(/[a-z]/.test(key))counts[key]=(counts[key]||0)+1;
  return {
    errors, counts,
    accuracy:Math.round(100*(1-errors/Math.max(reference.length,value.length))),
    wpm:Math.round(value.trim().split(/\s+/).filter(Boolean).length*60/seconds)
  };
}

export function nextWord(history=[]){
  const recent=history.slice(-5);
  const score=recent.filter(h=>h.correct).length;
  const level=score>=4?3:score>=2?2:1;
  const candidates=vocabulary.filter(item=>item.level===level);
  const ranked=candidates.map(item=>{
    const last=history.map(h=>h.word).lastIndexOf(item.word);
    const due=last<0?-1:last+(history[last].correct?6:2);
    return {...item,due};
  }).sort((a,b)=>a.due-b.due);
  const {answer,due,...question}=ranked[0];
  return question;
}

export function practiceState(record={}){
  const {typing=[],words=[],coding=[],annotations=[],camera=[]}=record;
  return {typing,words,coding,annotations,camera,passages,word:nextWord(words),
    puzzles:puzzles.map(({answers,why,...prompt})=>prompt)};
}

export function scorePractice(input,record={}){
  const {kind,index,value,seconds}=input;
  if(kind==='typing'&&Number.isInteger(index)&&passages[index]&&typeof value==='string'
    &&value.trim()&&value.length<=300&&Number.isFinite(seconds)&&seconds>=1&&seconds<=3600){
    return {kind,result:{index,...measureTyping(passages[index],value,seconds)}};
  }
  if(kind==='words'){
    const current=nextWord(record.words);
    if(input.word!==current.word||!current.options.includes(value))return null;
    const {answer}=vocabulary.find(v=>v.word===current.word);
    return {kind,result:{word:current.word,correct:answer===value,level:current.level,answer,
      example:current.sentence.replace('___',current.word)}};
  }
  if(kind==='coding'&&Number.isInteger(index)&&puzzles[index]&&typeof value==='string'&&value.trim()&&value.length<=40){
    const puzzle=puzzles[index];
    const correct=puzzle.answers.includes(value.trim());
    return {kind,result:{index,correct,detail:correct?puzzle.why:puzzle.hint}};
  }
  return null;
}
