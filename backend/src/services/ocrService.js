/**
 * OCR and Content Inspection Service
 * Analyzes text and file payloads for required regulatory declarations,
 * suspicious copy-pasted prompts (e.g. "As an AI...", "Here is the response"),
 * and keyword validation.
 */

const SUSPICIOUS_AI_PATTERNS = [
  /as an ai language model/i,
  /certainly, here is/i,
  /in conclusion, it is important to remember/i,
  /i cannot provide legal or financial advice/i,
  /prompt:/i,
  /chatgpt/i
];

export const inspectContent = (text = '', expectedKeywords = []) => {
  const detectedSuspiciousPatterns = [];
  
  for (const pattern of SUSPICIOUS_AI_PATTERNS) {
    if (pattern.test(text)) {
      detectedSuspiciousPatterns.push(pattern.source);
    }
  }

  const normalized = text.toLowerCase();
  const matchedKeywords = expectedKeywords.filter(k => 
    normalized.includes(k.toLowerCase())
  );

  const missingKeywords = expectedKeywords.filter(k => 
    !normalized.includes(k.toLowerCase())
  );

  const keywordCoveragePct = expectedKeywords.length > 0 
    ? Math.round((matchedKeywords.length / expectedKeywords.length) * 100) 
    : 100;

  return {
    wordCount: text.trim().split(/\s+/).filter(Boolean).length,
    characterCount: text.length,
    matchedKeywords,
    missingKeywords,
    keywordCoveragePct,
    hasSuspiciousAIPatterns: detectedSuspiciousPatterns.length > 0,
    detectedSuspiciousPatterns
  };
};

import { createWorker } from 'tesseract.js';
import english from '@tesseract.js-data/eng';
import sharp from 'sharp';

// One local English OCR worker at a time. No external language downloads or file transfers.
let pending = Promise.resolve();
let count = 0;
async function recognize(buffer) {
  const bitmap = await sharp(buffer,{limitInputPixels:25000000})
    .rotate().resize({width:1800,height:2300,fit:'inside',withoutEnlargement:true})
    .greyscale().normalize().png().toBuffer();
  const worker = await createWorker('eng',1,{langPath:english.langPath,gzip:true,cacheMethod:'none'});
  let timer;
  try {
    const {data} = await Promise.race([
      worker.recognize(bitmap),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('OCR timeout')),30000);})
    ]);
    const text=data.text.trim().slice(0,4000);
    return {extractedText:text,confidence:text ? data.confidence / 100 : 0,isTextBased:false};
  } finally {
    clearTimeout(timer);
    await worker.terminate();
  }
}

async function readPDF(buffer) {
  const pdf=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const {createCanvas}=await import('@napi-rs/canvas');
  const document=await pdf.getDocument({data:new Uint8Array(buffer),isEvalSupported:false,useSystemFonts:true}).promise;
  try {
    const pages=[];
    for(let n=1;n<=Math.min(document.numPages,5);n++) {
      const page=await document.getPage(n);
      const text=(await page.getTextContent()).items.map(i=>i.str).join(' ').trim();
      if(text) pages.push({extractedText:text,confidence:1,isTextBased:true});
      else {
        const bounds=page.getViewport({scale:1});
        const viewport=page.getViewport({scale:Math.min(2,1800/Math.max(bounds.width,bounds.height))});
        const canvas=createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height));
        await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
        pages.push(await recognize(canvas.toBuffer('image/png')));
      }
    }
    return {extractedText:pages.map(p=>p.extractedText).join('\n').slice(0,4000),
      confidence:Math.min(...pages.map(p=>p.confidence)),isTextBased:pages.every(p=>p.isTextBased),
      truncated:document.numPages>5};
  } finally {await document.destroy();}
}

export async function extractDocumentText(buffer, name, mime) {
  if (mime.startsWith('text/') || /\.(txt|md|csv)$/i.test(name))
    return {extractedText:buffer.toString('utf8').slice(0,4000),confidence:1,isTextBased:true};
  const unavailable={extractedText:'',confidence:0,isTextBased:false,reviewRequired:true};
  if (count>=10) return unavailable;
  count++;
  const next=pending.then(()=>mime==='application/pdf'?readPDF(buffer):recognize(buffer));
  pending=next.catch(()=>{});
  try {return await next;}
  catch {return unavailable;}
  finally {count--;}
}
