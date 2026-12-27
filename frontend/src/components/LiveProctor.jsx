import React, {useEffect, useRef, useState} from 'react';
import {useForensics} from '../context/ForensicContext';

async function gather(peer, description) {
  await peer.setLocalDescription(description);
  if (peer.iceGatheringState !== 'complete') await new Promise(resolve => {
    const done = () => {
      clearTimeout(timer);
      peer.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    const check = () => { if (peer.iceGatheringState === 'complete') done(); };
    const timer = setTimeout(done, 2500);
    peer.addEventListener('icegatheringstatechange', check);
    check();
  });
  return peer.localDescription;
}

export function LiveProctor({viewer=false, question, total}) {
  const {candidateId, account} = useForensics();
  const [enabled,setEnabled] = useState(false);
  const [status,setStatus] = useState('');
  const [frame,setFrame] = useState(null);
  const video = useRef(null);
  const channel=useRef(null);
  const [message,setMessage]=useState('');
  const [canSend,setCanSend]=useState(false);
  const progress = useRef({});
  progress.current = {questionIndex:question,totalQuestions:total};

  useEffect(()=>{
    if(!enabled) return;
    let closed=false, peer, stream, callId, timer, answeredAt, failures=0;
    const headers={'X-Candidate-Id':candidateId,'Content-Type':'application/json'};
    if(account?.id) headers['X-Account-Id']=account.id;
    // Event logging is independent of the live connection. Never send media here.
    let sharing=false;
    const logCamera=event=>fetch('/api/learning/camera',{
      method:'POST',headers,body:JSON.stringify({event}),keepalive:true
    }).catch(()=>{});
    const signal=async (path,data,cleanup=false)=>{
      if(closed&&!cleanup) throw new Error('Closed');
      const response=await fetch('/api/quiz/'+path,{
        method:data?'POST':'GET',headers,body:JSON.stringify(data),keepalive:cleanup,
        cache:'no-store',signal:AbortSignal.timeout(9000)
      });
      if(!response.ok) throw new Error('Unable to connect');
      return response.status===204?{}:response.json();
    };
    function close(){
      if(closed) return;
      closed=true;
      if(sharing)logCamera('stopped');
      clearTimeout(timer);
      stream?.getTracks().forEach(track=>track.stop());
      channel.current?.close();
      peer?.close();
      if(callId) signal(viewer?'webrtc/reset':'live-stream-end',{callId},true).catch(()=>{});
    }
    const stop=(notice)=>{
      close();
      setStatus(notice);
      setEnabled(false);
    };
    const onExit=()=>stop('');
    const newPeer=()=>{
      peer?.close();
      peer=new RTCPeerConnection({iceServers:[]});
      setCanSend(false);
      setMessage('');
      if(viewer)peer.ondatachannel=event=>{
        const incoming=event.channel;
        if(closed || incoming.label!=='feedback')return;
        channel.current=incoming;
        setCanSend(incoming.readyState==='open');
        incoming.onopen=()=>{if(!closed && channel.current===incoming)setCanSend(true);};
        incoming.onclose=()=>{if(channel.current===incoming)setCanSend(false);};
      };
      answeredAt=0;
      setFrame(null);
    };
    async function publish(){
      newPeer();
      callId=crypto.randomUUID();
      const feedback=peer.createDataChannel('feedback');
      channel.current=feedback;
      feedback.onmessage=event=>{
        if(!closed && channel.current===feedback && typeof event.data==='string')setMessage(event.data.slice(0,180));
      };
      stream.getVideoTracks().forEach(t=>peer.addTrack(t,stream));
      const offer=await gather(peer,await peer.createOffer());
      await signal('webrtc/offer',{callId,offer});
    }
    async function watch(state){
      if(!state.offer){
        peer?.close(); peer=null; callId=null;
        setFrame(null);
        if(video.current)video.current.srcObject=null;
        setStatus('Waiting for the candidate to share');
        return;
      }
      if(state.callId!==callId||!peer){
        if(state.answer) {
          await signal('webrtc/reset',{callId:state.callId});
          return;
        }
        newPeer();
        callId=state.callId;
        peer.ontrack=event=>{
          if(!closed && video.current)video.current.srcObject=event.streams[0];
        };
        await peer.setRemoteDescription(state.offer);
        const answer=await gather(peer,await peer.createAnswer());
        await signal('webrtc/answer',{answer,callId});
        answeredAt=Date.now();
      }
      if(peer.connectionState==='connected'){
        setStatus('Live video');
        setFrame(null);
      } else if(answeredAt && Date.now()-answeredAt>5000){
        const latest=await signal('live-frame');
        setFrame(latest.data?.frame || null);
        setStatus(latest.active?'Live snapshots':'Connecting…');
      } else setStatus('Connecting…');
    }
    async function share(state){
      if(!state.offer) return publish();
      if(state.callId!==callId) return stop('Sharing ended in this tab');
      if(state.answer&&!peer.remoteDescription){
        await peer.setRemoteDescription(state.answer);
        answeredAt=Date.now();
      }
      if(peer.connectionState==='connected') setStatus('Sharing live');
      else if(answeredAt && Date.now()-answeredAt>5000 && video.current?.videoWidth){
        const canvas=document.createElement('canvas');
        canvas.width=320;
        canvas.height=Math.round(320*video.current.videoHeight/video.current.videoWidth);
        canvas.getContext('2d').drawImage(video.current,0,0,canvas.width,canvas.height);
        await signal('live-frame',{callId,frame:canvas.toDataURL('image/jpeg',0.55),...progress.current});
        setStatus('Sharing snapshots');
      } else setStatus('Camera on');
    }
    async function poll(){
      try{
        const state=await signal('webrtc/status'+(viewer?'':'?callId='+callId));
        if(closed)return;
        if(viewer) await watch(state);
        else await share(state);
        failures=0;
      } catch {
        if(closed)return;
        if(++failures>=3)return stop('Disconnected. Try again.');
        setStatus('Reconnecting…');
      }
      if(!closed)timer=setTimeout(poll,1200);
    }
    async function start(){
      try{
        if(!viewer){
          stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},facingMode:'user'},audio:false});
          if(closed){stream.getTracks().forEach(t=>t.stop());return;}
          stream.getVideoTracks()[0].onended=()=>{if(!closed)stop('Camera stopped. You can share again.');};
          video.current.srcObject=stream;
          await publish();
          if(!closed){
            sharing=true;
            logCamera('sharing');
          }
        }
        if(!closed)poll();
      }catch(error){
        console.warn('LiveProctor',error.name,error.message);
        if(!closed)stop('Camera unavailable. Check permissions or use HTTPS.');
      }
    }
    window.addEventListener('pagehide',onExit);
    start();
    return ()=>{window.removeEventListener('pagehide',onExit);close();};
  },[enabled,viewer,candidateId,account?.id]);

  return <div className={viewer?'rounded-xl border border-surface-border p-4':'relative'}>
    {viewer && <p className="mb-2 text-sm">Live assessment · The candidate chooses when to share video. Audio is off.</p>}
    <button type="button" className={'crm-control px-2 py-2 text-xs font-semibold text-accent-on '+(enabled?'crm-destructive':'crm-primary')}
      title={viewer?'View shared camera':'Share video with your supervisor during this quiz'}
      onClick={()=>{setStatus(enabled?'':'Connecting…');setFrame(null);setCanSend(false);setMessage('');setEnabled(!enabled);}}>
      {enabled?(viewer?'Stop watching':'Stop sharing'):(viewer?'Watch live':'Share camera')}
    </button>
    {(enabled||status) && <div className={viewer?'mt-3 max-w-sm':'absolute right-0 mt-1 z-30 rounded-xl shadow-card w-32 p-1 bg-surface-card text-content-primary'}>
      {enabled && <video hidden={!!frame} ref={video} playsInline autoPlay muted className="w-full rounded-lg" />}
      {frame && <img src={frame} alt="Live camera" className="w-full rounded-lg"/>}
      <p role="status" className="text-xs p-1">{status}</p>
      {viewer && enabled && canSend && <form className="mt-1 flex gap-2" onSubmit={event=>{
        event.preventDefault();
        const input=event.currentTarget.elements.message;
        if(input.value.trim() && channel.current?.readyState==='open'){
          channel.current.send(input.value.trim());
          input.value='';
          setMessage('Sent to candidate');
        }
      }}>
        <input className="rounded-lg min-w-0 flex-1 bg-surface-inset p-2 text-sm" placeholder="Live feedback" maxLength={180} name="message" required/>
        <button type="submit" className="crm-control crm-primary px-3 text-sm text-accent-on">Send</button>
      </form>}
      {enabled && message && <div role="alert" className={viewer?'text-xs mt-1':'fixed top-20 left-4 right-4 max-w-sm p-3 z-50 bg-surface-elevated rounded-xl shadow-card text-sm break-words'}>
        {!viewer && <strong className="block mb-1 text-accent">Supervisor feedback</strong>}
        {message}
        {!viewer && <button className="crm-control block mt-2 text-accent" type="button" onClick={()=>setMessage('')}>Dismiss</button>}
      </div>}
    </div>}
  </div>;
}
