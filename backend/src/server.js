import express from 'express';
import cors from 'cors';
import os from 'os';
import {getIsConnected} from './config/db.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { ENV } from './config/env.js';
import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import submissionRoutes from './routes/submissionRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import quizRoutes from './routes/quizRoutes.js';
import syncRoutes from './routes/syncRoutes.js';
import {liveUpdates,notifyChange} from './services/liveUpdates.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import securityRoutes from './routes/securityRoutes.js';
import managementRoutes from './routes/managementRoutes.js';
import examRoutes from './routes/examRoutes.js';
import learningRoutes from './routes/learningRoutes.js';
import integrationRoutes from './routes/integrationRoutes.js';
import { initCronJobs, scheduleEnabled } from './services/cronService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = ENV.PORT;

// Initialize MongoDB connection
await connectDB();

// Initialize autonomous daily cron jobs (21:00 Daily Compliance Digest)
initCronJobs();

// Global Middleware
app.use(cors({
  origin: ENV.CLIENT_URL,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Candidate-Id', 'X-Account-Id']
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Request logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[Brother Gatekeeper] ${req.method} ${req.originalUrl} ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
  const ready = getIsConnected() && process.env.JWT_SECRET?.length>=32;
  res.status(ready?200:503).json({
    status: ready?'ACTIVE':'CONFIGURATION_REQUIRED',
    service: 'Brother Compliance SaaS Engine',
    timestamp: new Date().toISOString(),
    gatekeepers: {
      exifVerification: 'ONLINE',
      duplicateHashDetection: 'ONLINE',
      telemetrySurveillance: 'ONLINE',
      antiPasteShield: 'ONLINE',
      dailyDigestCron: ready && await scheduleEnabled().catch(()=>false) ? 'SCHEDULED' : 'DISABLED'
    }
  });
});

// Network LAN & Cloud Discovery endpoint for multi-laptop / multi-device testing
app.get('/api/network-info', (req, res) => {
  const nets = os.networkInterfaces();
  let lanIp = 'localhost';
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        lanIp = net.address;
        break;
      }
    }
    if (lanIp !== 'localhost') break;
  }

  const client=new URL(ENV.CLIENT_URL);
  const lanClient = new URL(client.origin);
  lanClient.hostname = lanIp;
  const serverPort = PORT;
  
  // Detect public deployment domain (Render, Railway, VPS, or Cloudflare Tunnel)
  const host = req.get('host');
  const isHttps = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https';
  const detectedUrl = `${isHttps ? 'https' : 'http'}://${host}`;
  const cloudUrl = process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL || process.env.TUNNEL_URL;
  const baseUrl = (cloudUrl || detectedUrl).replace(/\/+$/, '');
  // In development the React application is served by Vite, not Express.  A
  // link using the API port would otherwise land on an API 404 page instead of
  // the candidate application on another device in the same network.
  const isProduction = ENV.NODE_ENV === 'production';
  const candidateBaseUrl = (cloudUrl || isProduction) ? baseUrl : client.origin;
  const onlineTestUrl = `${candidateBaseUrl}/test`;
  const onlineHubUrl = `${candidateBaseUrl}/candidate`;

  res.status(200).json({
    success: true,
    lanIp,
    onlineCandidateUrl: onlineTestUrl,
    lanCandidateUrl: `${lanClient.origin}/test`,
    onlineHubUrl,
    localCandidateUrl: `${isProduction ? baseUrl : client.origin}/test`,
    localAdminUrl: `${isProduction ? baseUrl : client.origin}/`,
    serverLanUrl: `http://${lanIp}:${serverPort}`
  });
});

// API Routes
app.use('/api/auth', authRoutes);
import {auth,authorizeRoles} from './middlewares/auth.js';
app.use('/api/security',securityRoutes);
app.use('/api', auth);
app.use('/api',(req,res,next)=>{
  const kind=req.path.split('/')[1];
  if(req.method!=='GET' && ['workspace','exams','learning'].includes(kind)){
    res.on('finish',()=>{
      if(res.statusCode<300)notifyChange(req.candidateId,kind);
    });
  }
  next();
});
app.use('/api/workspace',workspaceRoutes);
app.use('/api/management',managementRoutes);
app.use('/api/exams',examRoutes);
app.use('/api/learning',learningRoutes);
app.use('/api/reports', authorizeRoles('admin'));
app.use(['/api/submissions','/api/tasks/submit'], (req,res,next)=>req.method==='GET'?authorizeRoles('admin')(req,res,next):next());
app.use('/api/tasks', taskRoutes);
app.use('/api/tasks/submit', submissionRoutes); // Direct match for prompt POST /api/tasks/submit
app.use('/api/submissions', submissionRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/sync', syncRoutes);
app.use('/api/integrations',integrationRoutes);

// Production Static Serving & SPA Fallback (Unified Deployment)
const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));
  
  // SPA Client-Side Routing Fallback (for /admin, /exercise/english, etc.)
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
}

// 404 handler for unmatched API routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} not found on Brother Compliance server.`
  });
});

// Global error handler
app.use((err, req, res, next) => {
  if(err.name==='MulterError')return res.status(err.code==='LIMIT_FILE_SIZE'?413:400)
    .json({message:'Choose up to five photos, no larger than 5 MB each.'});
  console.error('[Brother Server Error]:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Compliance Gatekeeper Exception'
  });
});

// Start listening
const server = app.listen(PORT, process.env.RBC_BIND || '0.0.0.0', () => {
  console.log(`
  ======================================================
  👁️  BROTHER COMPLIANCE SAAS - CORE ENGINE ONLINE  👁️
  ======================================================
  Port:        http://localhost:${PORT}
  Health:      http://localhost:${PORT}/api/health
  Gatekeepers: Active (EXIF, Hash, Cadence, Telemetry)
  ======================================================
  `);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ [Brother Server]: Port ${PORT} is already in use by another process.`);
    console.error(`To resolve: Kill the process using port ${PORT} or specify a different PORT in backend/.env\n`);
    process.exit(1);
  } else {
    console.error('[Brother Server Error]:', err);
  }
});

liveUpdates(server);
export default app;
