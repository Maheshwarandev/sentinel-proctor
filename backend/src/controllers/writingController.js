import { windowOpen } from '../services/assessmentSettings.js';
import { createHash } from 'node:crypto';
import ExifParser from 'exif-parser';
import sharp from 'sharp';
import { User } from '../models/User.js';
import { extractDocumentText } from '../services/ocrService.js';
import { commitAssessment, readAssessment } from './syncController.js';

const photos=()=>User.db.collection('writing_photos');
const failure=(message,status=400)=>Object.assign(new Error(message),{status});
const bytesLabel=bytes=>bytes<1024?bytes+' B':bytes<1048576?(bytes/1024).toFixed(1)+' KB':(bytes/1048576).toFixed(2)+' MB';
const clean=value=>typeof value==='string'?value.trim().slice(0,100):'';

export async function inspectPhoto(file) {
  if(!file.buffer?.length)throw failure('Choose a nonempty photo.');
  const image=sharp(file.buffer,{limitInputPixels:25000000,failOn:'error'});
  const metadata=await image.metadata().catch(()=>null);
  if(!metadata || !['jpeg','png','webp'].includes(metadata.format) || metadata.pages>1 ||
    file.mimetype!=='image/'+metadata.format)throw failure('Upload a JPEG, PNG or WebP photo of up to 25 megapixels.');
  const preview=await image.rotate().resize({width:2000,height:2400,fit:'inside',withoutEnlargement:true})
    .jpeg({quality:88}).toBuffer().catch(()=>null);
  if(!preview)throw failure('This photo could not be decoded.');
  let tags={};
  if(metadata.format==='jpeg' && metadata.exif){
    try {tags=ExifParser.create(file.buffer).parse().tags || {};} catch { /* optional metadata */ }
  }
  const captured = Number.isFinite(tags.DateTimeOriginal) ? new Date(tags.DateTimeOriginal*1000) : null;
  const exifData={
    deviceMake:clean(tags.Make),deviceModel:clean(tags.Model),lens:clean(tags.LensModel),
    software:clean(tags.Software),resolution:metadata.width+' × '+metadata.height,
    dateTimeOriginal: captured && Number.isFinite(captured.getTime()) ? captured.toISOString() : null,
    hasExif:Boolean(metadata.exif)
  };
  const sha256=createHash('sha256').update(file.buffer).digest('hex');
  return {sha256,preview,exifData,fileName:file.originalname.slice(0,200),size:file.buffer.length};
}

export async function submitWriting(req,res) {
  const created=[];
  try {
    if(['SUBMITTED','VERIFIED'].includes(req.sync.tasks.find(task=>task.moduleId===3)?.status))
      throw failure('These pages are already submitted.',409);
    if (!req.files?.length)throw failure('Choose at least one photo.');
    const pages=[],seen=new Set();
    for (const file of req.files) {
      const page=await inspectPhoto(file);
      if(seen.has(page.sha256))throw failure('The same photo was selected twice.');
      seen.add(page.sha256);
      pages.push(page);
    }
    const images=[];
    for (const {preview,sha256,fileName,size,exifData} of pages) {
      const id=req.user.id+':'+sha256;
      const exists=await photos().findOne({_id:id},{projection:{ocr:1}});
      const ocr=exists?.ocr || await extractDocumentText(preview,fileName,'image/jpeg');
      const result=await photos().updateOne({_id:id},{$setOnInsert:{preview,ocr,receivedAt:new Date(),
        candidate:req.user.id,expiresAt:new Date(Date.now()+3600000)}},{upsert:true});
      if(result.upsertedCount)created.push(id);
      images.push({id:sha256,sha256,pageNumber:images.length+1,fileName,fileSize:bytesLabel(size),
        size,device:exifData.deviceModel||'Camera unknown',exifData,ocr,duplicate:!!exists,
        dataUrl:'/api/sync/photo/'+req.user.id+'/'+sha256});
    }
    // Read the current revision again after OCR so that a concurrent settings update is preserved.
    const current=await readAssessment(req.user.id);
    if(current) {
      if(req.sync.tasks[2].submittedAt!==current.tasks[2].submittedAt)throw failure('The submission changed. Reload and try again.',409);
      req.sync=current;
      req.previousVersion=current.version;
    }
    const first=images[0];
    const total=images.reduce((n,i)=>n+i.size,0);
    const repeated=images.filter(p=>p.duplicate).length;
    const hash={sha256:first.sha256,matchStatus:repeated ? repeated+' previously uploaded by this candidate' : 'No previous match for this candidate'};
    const task=await commitAssessment(req,3,{images,image:first.dataUrl,fileName:first.fileName,
      fileSize:bytesLabel(total),fileCount:images.length,exifData:first.exifData,
      writingTopic:clean(req.body.topic),writingCategory:clean(req.body.category),hash,
      ocrData:{text:images.map(i=>i.ocr.extractedText).join('\n'),confidencePct:Math.round(100*Math.min(...images.map(i=>i.ocr.confidence)))}
    },images.length+' page(s) · '+hash.matchStatus);
    await photos().updateMany({_id:{$in:images.map(i=>req.user.id+':'+i.sha256)}},{$unset:{expiresAt:''}});
    res.status(201).json({success:true,task,version:req.sync.version});
  } catch(err) {
    // Never delete an asset another concurrent submission may have adopted.
    if(created.length) await photos().deleteMany({_id:{$in:created},expiresAt:{$exists:true}}).catch(()=>{});
    res.status(err.status||500).json({message:err.status?err.message:'Unable to save the photos.'});
  }
}

export async function readPhoto(req,res) {
  const {owner,digest}=req.params;
  if(!/^[a-f0-9]{24}$/.test(owner)||!/^[a-f0-9]{64}$/.test(digest)||
    (req.user.role!=='admin'&&req.user.id!==owner))return res.sendStatus(404);
  try {
    const photo=await photos().findOne({_id:owner+':'+digest,expiresAt:{$exists:false}});
    if(!photo)return res.sendStatus(404);
    res.set({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}).type('image/jpeg').send(photo.preview.buffer);
  } catch {res.sendStatus(503);}
}
