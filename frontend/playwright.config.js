import {defineConfig} from '@playwright/test';
import os from 'node:os';
import path from 'node:path';

export default defineConfig({
  testDir:'./e2e', timeout:120000, expect:{timeout:12000}, workers:1, reporter:'list',
  outputDir:path.join(os.tmpdir(),'rbc-checks-'+process.pid),
  use:{baseURL:process.env.RBC_SIMULATED_PROVIDERS==='1'?'http://127.0.0.1:5179':'http://127.0.0.1:5178', channel:'chrome', actionTimeout:12000,
    launchOptions:{args:['--use-fake-device-for-media-stream']}},
  projects:[
    {name:'desktop',use:{viewport:{width:1440,height:900}}},
    {name:'mobile',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}
  ]
});
