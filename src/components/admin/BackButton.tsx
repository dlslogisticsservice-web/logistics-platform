"use client";

import { ArrowLeft } from "lucide-react";

interface BackButtonProps {
  fallback?: string;
  label?: string;
}

export default function BackButton({ fallback = "/admin", label = "Back" }: BackButtonProps) {
  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.assign(fallback);
    }
  };

  return (
    <button
      onClick={handleBack}
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors group"
    >
      <ArrowLeft
        size={16}
        className="group-hover:-translate-x-0.5 transition-transform"
      />
      {label}
    </button>
  );
}
