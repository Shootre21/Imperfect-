import React from "react";
import { ShieldCheck, Eye, Sparkles } from "lucide-react";

export default function Header() {
  return (
    <header className="border-b border-gray-100 bg-white/70 backdrop-blur-md sticky top-0 z-50 py-4 px-6 md:px-12 flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="bg-neutral-900 text-white p-2 rounded-xl flex items-center justify-center shadow-sm">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-neutral-900 tracking-tight font-sans flex items-center gap-2">
            AI Signal Removal <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">C2PA Eraser</span>
          </h1>
          <p className="text-xs text-neutral-500 font-sans">
            Forensic metadata scrubbing & photographic-grade sensor recovery
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4 text-xs font-mono text-neutral-500">
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-50 border border-neutral-100">
          <Eye className="w-3.5 h-3.5 text-neutral-400" />
          <span>Fiducial Overlay Active</span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-100/50 text-indigo-700">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Gemini 3.5 forensic scan</span>
        </div>
      </div>
    </header>
  );
}
