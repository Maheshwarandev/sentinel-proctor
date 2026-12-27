import React,{lazy,Suspense} from 'react';
import {Routes,Route,Navigate} from 'react-router-dom';

const Integrations=lazy(()=>import('./IntegrationsPage'));
const Dashboard=lazy(()=>import('./AdminIntelligenceBoard').then(m=>({default:m.AdminIntelligenceBoard})));
const Archive=lazy(()=>import('./DailyArchivePage').then(m=>({default:m.DailyArchivePage})));
const Typing=lazy(()=>import('./AdminModule1Page').then(m=>({default:m.AdminModule1Page})));
const English=lazy(()=>import('./AdminModule2Page').then(m=>({default:m.AdminModule2Page})));
const Writing=lazy(()=>import('./AdminModule3Page').then(m=>({default:m.AdminModule3Page})));
const Workstation=lazy(()=>import('./AdminModule4Page').then(m=>({default:m.AdminModule4Page})));

export const AdminGate=()=>(
  <Suspense fallback={<p className="p-5" role="status">Loading workspace…</p>}>
    <Routes>
      <Route path="/" element={<Dashboard/>}/>
      <Route path="/admin" element={<Dashboard/>}/>
      <Route path="/admin/submissions" element={<Dashboard/>}/>
      <Route path="/admin/integrations" element={<Integrations/>}/>
      <Route path="/admin/archive" element={<Archive/>}/>
      <Route path="/admin/module-1" element={<Typing/>}/>
      <Route path="/admin/module-2" element={<English/>}/>
      <Route path="/admin/module-3" element={<Writing/>}/>
      <Route path="/admin/module-4" element={<Workstation/>}/>
      <Route path="*" element={<Navigate to="/admin" replace/>}/>
    </Routes>
  </Suspense>
);
