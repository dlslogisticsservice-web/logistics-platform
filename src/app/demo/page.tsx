'use client';

import React, { useEffect, useState } from 'react';
import { Truck, Loader2 } from 'lucide-react';

export default function DemoRedirector() {
  const [status, setStatus] = useState('Initializing Sandbox Environment...');

  useEffect(() => {
     const startDemo = async () => {
         try {
            setStatus('Provisioning Database Isolated Tenant...');
            const res = await fetch('/api/auth/demo', { method: 'POST' });
            const data = await res.json();
            
            if (data.success) {
               setStatus('Authenticating Secure Sandbox...');
               setTimeout(() => {
                  window.location.href = data.redirect;
               }, 1000);
            } else {
               setStatus('Demo generation failed. Try again later.');
            }
         } catch(err) {
            setStatus('Network error establishing demo sandbox.');
         }
     };

     startDemo();
   }, []);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
       <div className="text-center relative">
          <div className="absolute top-1/2 left-1/2 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 animate-pulse"></div>
          <div className="w-24 h-24 bg-white/10 backdrop-blur-xl border border-white/20 rounded-3xl mx-auto flex items-center justify-center mb-8 relative z-10 shadow-2xl">
              <Truck size={40} className="text-white drop-shadow-md" />
          </div>
          <h1 className="text-2xl font-black text-white tracking-widest uppercase mb-4 shadow-black drop-shadow-lg relative z-10">
             Dynamic Logistics
          </h1>
          <p className="text-indigo-400 font-bold flex items-center justify-center gap-2 relative z-10">
             <Loader2 className="animate-spin" size={18} /> {status}
          </p>
       </div>
    </div>
  );
}
