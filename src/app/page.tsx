'use client';

import React, { useEffect, useState } from 'react';
import { Package, Truck, Activity, Building2, MapPin, CheckCircle2, ChevronRight, Globe, Shield, Wallet } from 'lucide-react';

type HeroSlide = {
   stage: string;
   title: string;
   description: string;
   image: string;
   alt: string;
};

const HERO_SLIDES: HeroSlide[] = [
   {
      stage: 'Pickup',
      title: 'Barcode Pickup Verification',
      description: 'Couriers scan packages at source with handheld devices for instant pickup confirmation.',
      image: 'https://images.pexels.com/photos/4246120/pexels-photo-4246120.jpeg?auto=compress&cs=tinysrgb&w=1800',
      alt: 'Middle Eastern courier intake operation with parcel barcode scanning at pickup point',
   },
   {
      stage: 'Warehouse',
      title: 'High-Volume Sorting Operations',
      description: 'Warehouse teams process parcels with conveyor-based sorting and synchronized inventory flow.',
      image: 'https://images.pexels.com/photos/34002079/pexels-photo-34002079.jpeg?auto=compress&cs=tinysrgb&w=2200',
      alt: 'Busy fulfillment floor with logistics teams moving packages through warehouse sorting lanes',
   },
   {
      stage: 'Dispatch',
      title: 'Dispatch Control & Fleet Allocation',
      description: 'Dispatch supervisors orchestrate routes and load plans across live fleet operations.',
      image: 'https://images.pexels.com/photos/4481256/pexels-photo-4481256.jpeg?auto=compress&cs=tinysrgb&w=2200',
      alt: 'Logistics supervisors coordinating dispatch plans on tablet beside active warehouse operations',
   },
   {
      stage: 'Delivery',
      title: 'Last-Mile Customer Handoff',
      description: 'Drivers complete verified doorstep delivery with real-time proof and customer confirmation.',
      image: 'https://images.pexels.com/photos/6169140/pexels-photo-6169140.jpeg?auto=compress&cs=tinysrgb&w=2200',
      alt: 'Last-mile delivery execution with driver unloading parcels from van for customer handoff',
   },
];


// Helper components (must be defined before SaaSMarketingHome to avoid hoisting issues)
function FeatureCard({ icon, title, desc, color, bg }: any) {
   return (
      <div className="bg-slate-800/20 border border-slate-700/50 p-8 rounded-3xl hover:bg-slate-800/40 transition-colors">
         <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 ${bg} ${color}`}>
            {icon}
         </div>
         <h3 className="text-xl font-bold mb-3">{title}</h3>
         <p className="text-[var(--muted)] leading-relaxed font-medium">{desc}</p>
      </div>
   )
}

function PricingCard({ plan, price, features, highlighted = false }: any) {
   return (
      <div className={`p-8 rounded-3xl border relative ${highlighted ? 'bg-indigo-600/10 border-indigo-500 backdrop-blur-md shadow-2xl shadow-indigo-600/20' : 'bg-slate-900 border-slate-800'}`}>
         {highlighted && <div className="absolute top-0 right-8 -translate-y-1/2 bg-indigo-500 text-white text-xs font-black px-3 py-1 rounded-full uppercase tracking-widest">Most Popular</div>}
         <h3 className="text-xl font-bold text-slate-400 mb-2">{plan}</h3>
         <div className="text-4xl font-black text-white mb-8">{price}</div>
         <ul className="space-y-4 mb-8">
            {features.map((f: string) => (
               <li key={f} className="flex items-center gap-3 font-medium text-slate-300">
                  <CheckCircle2 size={18} className={highlighted ? 'text-indigo-400' : 'text-slate-500'} /> {f}
               </li>
            ))}
         </ul>
         <button className={`w-full py-4 rounded-xl font-bold transition-transform hover:scale-105 active:scale-95 ${highlighted ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-white hover:bg-slate-700'}`}>
            Select Plan
         </button>
      </div>
   )
}

function LifecycleStage({ icon, title, description, stage, stepColor, iconColor }: any) {
   return (
      <div className={`relative p-6 rounded-2xl border transition-all hover:shadow-lg ${stepColor}`}>
         {/* Stage number */}
         <div className="absolute -top-4 left-6 w-8 h-8 rounded-full bg-slate-950 border border-white/10 flex items-center justify-center font-black text-sm text-indigo-400">
            {stage}
         </div>

         {/* Content */}
         <div className="pt-4">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-4 ${stepColor.replace('/20', '/10').replace('border', 'bg')}`}>
               <div className={iconColor}>{icon}</div>
            </div>
            <h4 className="font-bold text-lg text-white mb-2">{title}</h4>
            <p className="text-slate-300 text-sm leading-relaxed">{description}</p>
         </div>
      </div>
   )
}

export default function SaaSMarketingHome() {
   const [currentYear, setCurrentYear] = useState<number | null>(null);
   const [activeSlide, setActiveSlide] = useState(0);
   const [failedSlides, setFailedSlides] = useState<Record<number, boolean>>({});

   useEffect(() => {
      setCurrentYear(new Date().getFullYear());
   }, []);

   useEffect(() => {
      const timer = window.setInterval(() => {
         setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
      }, 5200);

      return () => window.clearInterval(timer);
   }, []);

   const currentSlide = HERO_SLIDES[activeSlide];

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-white overflow-hidden">
      
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 bg-slate-950/80 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
           <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-600/30">
                <Truck className="text-white" size={24} />
              </div>
              <span className="font-black text-xl tracking-tight hidden sm:block">
                 DYNAMIC <span className="text-indigo-400">LOGISTICS</span>
              </span>
           </div>
           <div className="hidden md:flex items-center gap-8 text-sm font-bold text-slate-300">
              <a href="#features" className="hover:text-white transition-colors">Features</a>
              <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
              <a href="/track" className="hover:text-white transition-colors">Track Public Order</a>
           </div>
           <div className="flex items-center gap-4">
              <a href="/login" className="text-sm font-bold hover:text-indigo-400 transition-colors">Sign In</a>
              <a href="/register" className="bg-white hover:bg-slate-200 text-slate-900 text-sm font-black px-5 py-2.5 rounded-lg transition-transform hover:scale-105 active:scale-95 shadow-xl shadow-white/10">
                 Start Free Trial
              </a>
           </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-40 pb-20 md:pt-52 md:pb-32 px-6">
        <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-indigo-600/20 rounded-full blur-[120px] -translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
        <div className="absolute bottom-1/4 right-1/4 w-[600px] h-[600px] bg-emerald-600/10 rounded-full blur-[120px] translate-x-1/3 translate-y-1/3 pointer-events-none"></div>

        <div className="max-w-5xl mx-auto text-center relative z-10">
           <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 px-4 py-2 rounded-full font-bold text-sm mb-8">
              <Globe size={16} /> Enterprise Grade Scaling Worldwide
           </div>
           <h1 className="text-5xl md:text-7xl font-black tracking-tight leading-[1.1] mb-8 bg-clip-text text-transparent bg-gradient-to-br from-white via-white to-slate-400">
              The OS for Modern <br/> Delivery Operations
           </h1>
           <p className="text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed mb-12">
             DYNAMIC LOGISTICS SERVICE is the ultimate multi-tenant platform. Launch your own scalable delivery empire with real-time GPS tracking, warehouse controls, and automated COD wallets.
           </p>

           <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
             <a href="/register" className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-500 text-white font-black px-8 py-4 rounded-xl shadow-[0_0_40px_-10px_rgba(79,70,229,0.5)] transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-2">
                Start Free Trial <ChevronRight size={20} />
             </a>
             <a href="/track" className="w-full sm:w-auto bg-white/5 hover:bg-white/10 border border-white/10 text-white font-black px-8 py-4 rounded-xl backdrop-blur-md transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-2">
                Track Public Order
             </a>
           </div>
        </div>

        {/* Premium Logistics Lifecycle Showcase */}
      <div className="max-w-7xl mx-auto mt-24 relative z-10">
           {/* Workflow visualization with three key stages */}
           <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
              {/* PICKUP STAGE */}
              <LifecycleStage
                 icon={<Package size={32} />}
                 title="Pickup & QR Scanning"
                 description="Couriers collect orders with instant QR verification and digital proof-of-collection"
                 stage={1}
                 stepColor="bg-blue-500/20 border-blue-500/50"
                 iconColor="text-blue-400"
              />

              {/* WAREHOUSE STAGE */}
              <LifecycleStage
                 icon={<Building2 size={32} />}
                 title="Warehouse & Sorting"
                 description="Real-time inventory management with automated sorting and fulfillment workflows"
                 stage={2}
                 stepColor="bg-indigo-500/20 border-indigo-500/50"
                 iconColor="text-indigo-400"
              />

              {/* DISPATCH STAGE */}
              <LifecycleStage
                 icon={<Truck size={32} />}
                 title="Dispatch Control"
                 description="Control tower orchestration with route balancing and fleet assignment"
                 stage={3}
                 stepColor="bg-violet-500/20 border-violet-500/50"
                 iconColor="text-violet-400"
              />

              {/* DELIVERY STAGE */}
              <LifecycleStage
                 icon={<Activity size={32} />}
                 title="Customer Delivery"
                 description="Proof-of-delivery confirmation at handoff with real-time lifecycle closure"
                 stage={4}
                 stepColor="bg-sky-500/20 border-sky-500/50"
                 iconColor="text-sky-400"
              />
           </div>

           {/* Main showcase carousel with premium imagery */}
           <div className="rounded-3xl border border-white/10 bg-slate-900/50 backdrop-blur-2xl p-2 md:p-4 shadow-[0_0_100px_-20px_rgba(79,70,229,0.5)] relative overflow-hidden group">
             <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent z-20 pointer-events-none rounded-3xl"></div>
             
             {/* Cinematic logistics media stage */}
             <div className="relative w-full h-[420px] md:h-[840px] overflow-hidden rounded-2xl bg-slate-900">
                {HERO_SLIDES.map((slide, index) => {
                   const isActive = index === activeSlide;
                   const isFailed = !!failedSlides[index];

                   return (
                      <div
                         key={slide.title}
                         className={`absolute inset-0 transition-opacity duration-900 ease-out ${isActive ? 'opacity-100' : 'opacity-0'}`}
                         aria-hidden={!isActive}
                      >
                         {isFailed ? (
                            <div className="h-full w-full bg-[radial-gradient(circle_at_20%_15%,rgba(59,130,246,0.35),transparent_40%),radial-gradient(circle_at_80%_25%,rgba(99,102,241,0.28),transparent_35%),linear-gradient(160deg,#020617,#0f172a,#0b1d42)]" />
                         ) : (
                            <img
                               alt={slide.alt}
                               src={slide.image}
                               className={`h-full w-full object-cover transition-transform duration-[5200ms] ease-linear ${isActive ? 'scale-[1.04]' : 'scale-100'} group-hover:scale-[1.06]`}
                               loading={index === 0 ? 'eager' : 'lazy'}
                               fetchPriority={index === 0 ? 'high' : 'auto'}
                               decoding="async"
                               onError={() => setFailedSlides((prev) => ({ ...prev, [index]: true }))}
                            />
                         )}
                      </div>
                   );
                })}

                <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(255,255,255,0.05)_1px,transparent_1px)] [background-size:3px_3px] opacity-[0.04] z-10" />

                {/* Overlay content */}
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(3,7,18,0.06)_10%,rgba(2,6,23,0.55)_55%,rgba(2,6,23,0.9)_100%)] z-10"></div>
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_12%,rgba(56,189,248,0.14),transparent_38%),radial-gradient(circle_at_15%_85%,rgba(99,102,241,0.18),transparent_42%)] z-10"></div>

                {/* Stage indicators */}
                <div className="absolute bottom-0 left-0 right-0 z-20 p-6 md:p-10">
                   <div className="flex items-center gap-3 mb-4 flex-wrap">
                      <span className="inline-flex items-center rounded-full border border-blue-400/40 bg-blue-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-200">
                        {currentSlide.stage}
                      </span>
                      <div className="flex gap-2">
                         {HERO_SLIDES.map((_, index) => (
                            <button
                               key={`hero-dot-${index}`}
                               type="button"
                               onClick={() => setActiveSlide(index)}
                               aria-label={`Show lifecycle stage ${index + 1}`}
                               className={`h-2.5 w-2.5 rounded-full transition-all ${index === activeSlide ? 'bg-indigo-400 w-6' : 'bg-slate-500/80 hover:bg-slate-300/80'}`}
                            />
                         ))}
                      </div>
                   </div>
                   <h3 className="text-2xl md:text-3xl font-black text-white mb-2">{currentSlide.title}</h3>
                   <p className="text-slate-300 text-sm md:text-base max-w-2xl">{currentSlide.description}</p>
                </div>

                {/* Live indicator badge */}
                <div className="absolute top-6 right-6 z-30 flex items-center gap-2 bg-slate-900/90 backdrop-blur border border-indigo-500/50 rounded-full px-3 py-2">
                   <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                   <span className="text-xs font-bold text-emerald-300">LIVE OPERATIONS</span>
                </div>
             </div>

             {/* Bottom action overlay */}
             <div className="absolute bottom-10 left-10 z-30 flex items-center gap-4 animate-in fade-in slide-in-from-bottom-8 duration-1000 delay-500">
                <div className="w-12 h-12 rounded-full bg-indigo-600/90 backdrop-blur border border-indigo-400 flex items-center justify-center animate-pulse">
                   <Activity size={24} className="text-white" />
                </div>
                <div>
                   <p className="text-white font-bold tracking-widest text-sm drop-shadow-md">LIVE DISPATCH ENGINE</p>
                   <p className="text-indigo-200 text-xs">Processing 4,000+ routes/sec</p>
                </div>
             </div>
           </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-24 px-6 bg-slate-900/50 border-y border-white/5 relative">
         <div className="max-w-7xl mx-auto">
            <div className="text-center mb-20">
               <h2 className="text-3xl md:text-5xl font-black mb-6">Everything you need to <span className="text-emerald-400">Scale</span></h2>
               <p className="text-[var(--muted)] text-lg max-w-2xl mx-auto">From single route merchants to massive multi-branch global networks.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
               <FeatureCard 
                  icon={<MapPin size={32} />} 
                  title="Live Socket.io Tracking" 
                  desc="Watch your entire fleet move in real-time. Native push coordinates directly from driver mobile PWAs."
                  color="text-indigo-400" bg="bg-indigo-500/10"
               />
               <FeatureCard 
                  icon={<Building2 size={32} />} 
                  title="Multi-Branch Mastery" 
                  desc="Create infinite warehouse branches. Confine staff permissions strictly to their operational region."
                  color="text-emerald-400" bg="bg-emerald-500/10"
               />
               <FeatureCard 
                  icon={<Wallet size={32} />} 
                  title="Automated COD Wallets" 
                  desc="Reconcile cash-on-delivery automatically. Drivers settle funds digitally straight into merchant vaults."
                  color="text-blue-400" bg="bg-blue-500/10"
               />
               <FeatureCard 
                  icon={<Shield size={32} />} 
                  title="Multi-Tenant SaaS" 
                  desc="Complete database isolation. Host thousands of independent delivery companies on a single powerful node."
                  color="text-rose-400" bg="bg-rose-500/10"
               />
               <FeatureCard 
                  icon={<Activity size={32} />} 
                  title="High-Load Architecture" 
                  desc="Powered by Prisma indexes and edge-ready API pagination capable of managing millions of parallel orders."
                  color="text-blue-400" bg="bg-blue-500/10"
               />
               <FeatureCard 
                  icon={<Package size={32} />} 
                  title="Custom Driver Apps" 
                  desc="Mobile-first interfaces featuring native device camera hooks for instant, irrefutable Proof of Delivery (POD)."
                  color="text-purple-400" bg="bg-purple-500/10"
               />
            </div>
         </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-24 px-6 relative">
         <div className="max-w-7xl mx-auto">
            <div className="text-center mb-20">
               <h2 className="text-3xl md:text-5xl font-black mb-6">Transparent <span className="text-indigo-400">Pricing</span></h2>
               <p className="text-[var(--muted)] text-lg">Integrated smoothly with Stripe & Fawry.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
               <PricingCard plan="Basic" price="Free" features={["Up to 500 Orders/mo", "5 Active Drivers", "Basic Support", "1 Admin User"]} />
               <PricingCard plan="Pro" price="$99/mo" features={["10,000 Orders/mo", "Unlimited Drivers", "Live Fleet Map", "Multi-branch Storage"]} highlighted={true} />
               <PricingCard plan="Enterprise" price="Custom" features={["Unlimited Scale", "White-labeled Subdomain", "Fawry Integration", "Dedicated Success Manager"]} />
            </div>
         </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-12 px-6 text-center text-slate-500 bg-slate-950">
         <div className="flex items-center justify-center gap-2 mb-4">
             <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center scale-75">
               <Truck className="text-white" size={24} />
             </div>
             <span className="font-black text-white">DYNAMIC LOGISTICS</span>
         </div>
         <p>© {currentYear ?? ""} Dynamic Logistics Service SaaS. All Rights Reserved.</p>
      </footer>
    </div>
  );
}
