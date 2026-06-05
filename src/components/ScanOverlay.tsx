import React, { useState } from "react";
import { CameraIssue } from "../types";
import { Sparkles, AlertTriangle, ShieldCheck, HeartPulse } from "lucide-react";

interface ScanOverlayProps {
  imageSrc: string;
  issues: CameraIssue[];
  activeIssueId: string | null;
  onHoverIssue: (id: string | null) => void;
  onClickIssue: (issue: CameraIssue) => void;
  scannerActive: boolean;
}

export default function ScanOverlay({
  imageSrc,
  issues,
  activeIssueId,
  onHoverIssue,
  onClickIssue,
  scannerActive,
}: ScanOverlayProps) {
  const [hoveredTargetId, setHoveredTargetId] = useState<string | null>(null);

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "skin":
        return "bg-rose-500 border-rose-300 text-rose-500 shadow-rose-500/20";
      case "lighting":
        return "bg-amber-500 border-amber-300 text-amber-500 shadow-amber-500/20";
      case "edges":
        return "bg-blue-500 border-blue-300 text-blue-500 shadow-blue-500/20";
      case "background":
        return "bg-purple-500 border-purple-300 text-purple-500 shadow-purple-500/20";
      default:
        return "bg-indigo-500 border-indigo-300 text-indigo-500 shadow-indigo-500/20";
    }
  };

  const getCategoryEmoji = (category: string) => {
    switch (category) {
      case "skin":
        return "👤";
      case "lighting":
        return "☀️";
      case "edges":
        return "📐";
      case "background":
        return "🌄";
      default:
        return "🎯";
    }
  };

  return (
    <div className="relative w-full h-full select-none rounded-xl overflow-hidden bg-neutral-950 flex items-center justify-center border border-neutral-800">
      {/* Background visual checkers for transparent images */}
      <div className="absolute inset-0 bg-[linear-gradient(45deg,#121212_25%,transparent_25%),linear-gradient(-45deg,#121212_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#121212_75%),linear-gradient(-45deg,transparent_75%,#121212_75%)] bg-[size:20px_20px] bg-[position:0_0,0_10px,10px_-10px,-10px_0] opacity-40"></div>

      {/* Uploaded Image Viewport */}
      <img
        src={imageSrc}
        alt="Forensics Scan Source"
        className="max-w-full max-h-[500px] object-contain relative z-10 block pointer-events-none"
        id="forensic-image-target"
      />

      {/* Dynamic Laser Scanning Sweeper Effect */}
      {scannerActive && (
        <div className="absolute inset-x-0 z-20 pointer-events-none animate-[sweep_2.5s_ease-in-out_infinite] h-1.5 bg-gradient-to-r from-transparent via-emerald-500 to-transparent shadow-[0_0_20px_rgba(16,185,129,0.8)]"></div>
      )}

      {/* Plotted Interactive Floating Issue Targets */}
      {!scannerActive &&
        issues.map((issue) => {
          const isActive = activeIssueId === issue.id || hoveredTargetId === issue.id;
          const bgCol = getCategoryColor(issue.category);

          return (
            <div
              key={issue.id}
              className="absolute z-35 group"
              style={{
                left: `${issue.coords.x}%`,
                top: `${issue.coords.y}%`,
                transform: "translate(-50%, -50%)",
              }}
              onMouseEnter={() => {
                setHoveredTargetId(issue.id);
                onHoverIssue(issue.id);
              }}
              onMouseLeave={() => {
                setHoveredTargetId(null);
                onHoverIssue(null);
              }}
              onClick={() => onClickIssue(issue)}
            >
              {/* Outer Pulse rings */}
              <div
                className={`absolute inset-0 rounded-full w-8 h-8 -left-4 -top-4 border-2 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite] opacity-75 pointer-events-none transition-colors duration-200 ${
                  isActive ? "border-emerald-400 scale-125" : "border-neutral-300/60"
                }`}
              ></div>

              {/* Core interactive dot */}
              <button
                id={`target-${issue.id}`}
                className={`w-6 h-6 rounded-full border-2 border-white cursor-pointer shadow-lg flex items-center justify-center transition-all duration-300 transform ${
                  isActive
                    ? `${bgCol} scale-125 ring-4 ring-white/30 z-40`
                    : "bg-neutral-900 border-neutral-300 text-white hover:scale-110"
                }`}
                title={issue.title}
              >
                <span className="text-[10px] leading-none select-none font-bold">
                  {getCategoryEmoji(issue.category)}
                </span>
              </button>

              {/* Float Floating Hover UI / Tooltip Box */}
              {isActive && (
                <div
                  className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-neutral-900 border border-neutral-800 text-white p-3 rounded-xl shadow-2xl w-60 z-50 text-xs text-left animate-in fade-in slide-in-from-bottom-2 duration-150"
                  style={{ pointerEvents: "none" }}
                >
                  <div className="flex items-center gap-1.5 font-mono mb-1">
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider bg-neutral-800 text-neutral-300">
                      {issue.category}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                        issue.severity === "high"
                          ? "bg-rose-900/50 text-rose-300 border border-rose-800/50"
                          : issue.severity === "medium"
                          ? "bg-amber-900/50 text-amber-300 border border-amber-800/50"
                          : "bg-blue-900/50 text-blue-300 border border-blue-800/50"
                      }`}
                    >
                      {issue.severity} severity
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-neutral-100">{issue.title}</h4>
                  <p className="text-neutral-400 mt-1 leading-relaxed text-[11px]">
                    {issue.description}
                  </p>
                  <div className="mt-2 pt-1 border-t border-neutral-800 text-emerald-400 font-mono text-[10px] flex items-center gap-1">
                    <span>⚡ Remediate suggested</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
    </div>
  );
}
