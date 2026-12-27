export class ExamError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function text(value, maxLength, label) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength)
    throw new ExamError(`${label} must contain 1 to ${maxLength} characters.`);
  return value.trim();
}

function choice(value) {
  return Number.isInteger(value) && value >= 0 && value < 4;
}

export function validateQuestion(input = {}) {
  if (!Array.isArray(input.options) || input.options.length !== 4 || !choice(input.correctAnswerIndex))
    throw new ExamError('Enter four options and select the correct answer.');
  const options = input.options.map(option => text(option, 500, 'Option'));
  if (new Set(options.map(option => option.toLowerCase())).size !== 4)
    throw new ExamError('All four options must be different.');
  return {
    text: text(input.text, 1200, 'Question'),
    category: text(input.category || 'General', 80, 'Subject'),
    options,
    correctAnswerIndex: input.correctAnswerIndex,
    explanation: input.explanation ? text(input.explanation, 1000, 'Explanation') : ''
  };
}

function date(value) {
  if (typeof value !== 'string' || !/T.*(Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value)))
    throw new ExamError('Choose a valid date and time.');
  return new Date(value);
}

export function validateExam(input = {}, now = new Date()) {
  const title = text(input.title, 120, 'Title');
  const {questionIds, passMark} = input;
  if (!Array.isArray(questionIds) || !questionIds.length || questionIds.length > 50 ||
      !questionIds.every(id => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)) ||
      new Set(questionIds).size !== questionIds.length)
    throw new ExamError('Choose between 1 and 50 distinct questions.');
  if (!Number.isInteger(passMark) || passMark < 1 || passMark > 100)
    throw new ExamError('Pass mark must be a whole percentage between 1 and 100.');
  const opensAt = input.opensAt ? date(input.opensAt) : now;
  const closesAt = date(input.closesAt);
  if (closesAt <= opensAt || closesAt <= now)
    throw new ExamError('Closing time must be in the future and after opening time.');
  return {title, questionIds, passMark, opensAt, closesAt};
}

export function examStatus(exam, now = new Date()) {
  if (exam.result) return 'graded';
  if (exam.cancelledAt) return 'cancelled';
  if (now < exam.opensAt) return 'scheduled';
  return now >= exam.closesAt ? 'closed' : 'open';
}

export function gradeExam(exam, answers, now = new Date()) {
  if (examStatus(exam, now) !== 'open')
    throw new ExamError('This exam is no longer accepting responses.', 409);
  const total = exam.questions.length;
  if (!Array.isArray(answers) || answers.length !== total || !Array.from(answers).every(choice))
    throw new ExamError('Choose one answer for every question.');
  const score = exam.questions.reduce((sum, question, i) =>
    sum + Number(answers[i] === question.correctAnswerIndex), 0);
  const percent = Math.round(score * 1000 / total) / 10;
  return {score, total, percent, passed: score * 100 >= exam.passMark * total, submittedAt: now};
}

export function presentExam(exam, {staff = false, detail = false, now = new Date()} = {}) {
  const {title, passMark, opensAt, closesAt, count, result} = exam;
  const status = examStatus(exam, now);
  const view = {id: exam._id, title, passMark, opensAt, closesAt, count, status, result};
  if (!detail) return view;
  if (!staff && !['open','graded'].includes(status))
    throw new ExamError('This exam is unavailable.', 409);
  // Only staff can inspect answer keys. Candidates receive their own choices and score.
  view.questions = exam.questions.map(({text, category, options, correctAnswerIndex, explanation}, i) => ({
    text, category, options,
    ...(staff ? {correctAnswerIndex, explanation} : {}),
    ...(result ? {selected: exam.answers[i]} : {})
  }));
  return view;
}
