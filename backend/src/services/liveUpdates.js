import {Server} from 'socket.io';
import {auth} from '../middlewares/auth.js';
import {ENV} from '../config/env.js';

let io;
const room=id=>'changes:'+id;
// Broadcast invalidations only. Every read still goes through the authenticated HTTP API.
export function notifyChange(id,kind='state'){
  if(id)io?.to(room(id)).emit('changed',kind);
}
export function liveUpdates(server){
  io=new Server(server,{path:'/api/events',serveClient:false,transports:['websocket'],
    allowRequest(req,done){
      const origins=[ENV.CLIENT_URL,process.env.RENDER_EXTERNAL_URL,process.env.PUBLIC_URL].filter(Boolean);
      done(null,origins.includes(req.headers.origin));
    }
  });
  io.use((socket,next)=>{
    const request=socket.request;
    request.get=name=>request.headers[name.toLowerCase()];
    request.originalUrl='/api/events';
    const denied={status:()=>({json:()=>next(new Error('Sign in again.'))})};
    auth(request,denied,()=>{
      const {user,sessionExp}=request;
      const id=socket.handshake.auth.candidateId;
      if(typeof id!=='string'||!/^[a-f0-9]{24}$/.test(id)||user.id!==socket.handshake.auth.accountId||
        (user.role!=='admin'&&id!==user.id))return next(new Error('Account mismatch.'));
      socket.data={id,sessionExp};
      next();
    });
  });
  io.on('connection',socket=>{
    socket.join(room(socket.data.id));
    const expiry=setTimeout(()=>socket.disconnect(true),Math.max(0,socket.data.sessionExp*1000-Date.now()));
    socket.on('disconnect',()=>clearTimeout(expiry));
  });
}
