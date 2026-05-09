'use client';

import React, { useState } from 'react';
import { Package, ArrowRight, Loader2, Building, User, Mail, Lock } from 'lucide-react';

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    organizationName: '',
    plan: 'FREE'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      
      if (data.success) {
        window.location.href = data.redirect;
      } else {
        setError(data.message);
        setLoading(false);
      }
    } catch (err) {
      setError("An unexpected error occurred.");
      setLoading(false);
    }
  };

  return (
    <div className="ds-page-bg flex flex-col md:flex-row">
      <div className="w-full md:w-1/2 p-8 md:p-16 flex items-center justify-center relative overflow-hidden bg-indigo-600 hidden md:flex">
         <div className="relative z-10 text-white max-w-lg">
            <h1 className="text-4xl font-black mb-6 leading-tight">Scale your logistics. Multi-tenant ready.</h1>
            <p className="text-indigo-100 text-lg">Join thousand of carriers who map routes and track COD financial flows globally.</p>
         </div>
      </div>

      <div className="w-full md:w-1/2 flex items-center justify-center p-4 py-12 overflow-y-auto">
        <div className="w-full max-w-md">
          <div className="text-center md:text-left mb-10">
            <h1 className="text-3xl font-black text-[var(--text)]">Create an account</h1>
            <p className="text-[var(--muted)] mt-2 font-medium">Start managing your fleet in minutes</p>
          </div>

          <form onSubmit={handleRegister} className="space-y-5">
            {error && <div className="p-4 rounded-xl text-sm font-bold border" style={{ background: "rgba(220,38,38,0.1)", borderColor: "rgba(220,38,38,0.2)", color: "var(--danger)" }}>{error}</div>}

            <div>
              <label className="block text-sm font-bold text-[var(--text)] mb-2">Company / Organization Name</label>
              <div className="relative">
                 <Building size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                 <input 
                   type="text" required 
                   className="w-full pl-12 pr-5 py-4 rounded-xl ds-input focus:ring-4 focus:ring-indigo-500/20" 
                   placeholder="Acme Logistics"
                   value={formData.organizationName}
                   onChange={e => setFormData({...formData, organizationName: e.target.value})}
                 />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--text)] mb-2">Your Full Name</label>
              <div className="relative">
                 <User size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                 <input 
                   type="text" required 
                   className="w-full pl-12 pr-5 py-4 rounded-xl ds-input focus:ring-4 focus:ring-indigo-500/20" 
                   value={formData.name}
                   onChange={e => setFormData({...formData, name: e.target.value})}
                 />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--text)] mb-2">Work Email</label>
              <div className="relative">
                 <Mail size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                 <input 
                   type="email" required 
                   className="w-full pl-12 pr-5 py-4 rounded-xl ds-input focus:ring-4 focus:ring-indigo-500/20" 
                   value={formData.email}
                   onChange={e => setFormData({...formData, email: e.target.value})}
                 />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--text)] mb-2">Secure Password</label>
              <div className="relative">
                 <Lock size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                 <input 
                   type="password" required 
                   className="w-full pl-12 pr-5 py-4 rounded-xl ds-input focus:ring-4 focus:ring-indigo-500/20" 
                   value={formData.password}
                   onChange={e => setFormData({...formData, password: e.target.value})}
                 />
              </div>
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="w-full mt-8 bg-[var(--text)] text-[var(--bg)] hover:scale-[1.02] disabled:opacity-50 font-bold py-4 rounded-xl transition-transform shadow-xl flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="animate-spin" size={20} /> : 'Create Organization'} {!loading && <ArrowRight size={20} />}
            </button>
          </form>

          <p className="text-center mt-8 font-medium" style={{ color: "var(--muted)" }}>
            Already have an account? <a href="/login" className="font-bold hover:underline" style={{ color: "var(--text)" }}>Log in</a>
          </p>
        </div>
      </div>
    </div>
  );
}
