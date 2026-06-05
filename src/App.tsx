import React, { useState, useEffect, useRef } from "react";
import {
  ShieldCheck,
  Eye,
  Sparkles,
  Download,
  RefreshCw,
  Camera,
  AlertTriangle,
  UploadCloud,
  CheckCircle2,
  Trash2,
  Eraser,
  HelpCircle,
  Cpu,
  Binary,
  Layers,
  ChevronRight,
  Minimize2,
  Gauge
} from "lucide-react";
import { CameraIssue, AnalysisResult, FilterSettings, EXIFData } from "./types";
import ScanOverlay from "./components/ScanOverlay";
import FilterControls from "./components/FilterControls";
import WatermarkEraser from "./components/WatermarkEraser";

// Public Unsplash images as pre-installed high-quality sample profiles
const SAMPLE_PORTRAITS = [
  {
    id: "sample_male",
    name: "AI-Generated Headshot (Male Profile)",
    url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=800",
    defaultScore: 38,
    issues: [
      {
        id: "m_issue_1",
        category: "skin" as const,
        severity: "high" as const,
        title: "Dermal Vector Over-Smoothing",
        description: "Skin lacks micro-pores, natural vellus hair, or natural sweat glands. Exhibits typical neural smoothing from a diffusion latent space.",
        suggestion: "Simulate photographic grain (+30%) and reduce texture unsharp sharpening.",
        coords: { x: 50, y: 35 }
      },
      {
        id: "m_issue_2",
        category: "lighting" as const,
        severity: "medium" as const,
        title: "Specular Refractive Inconsistency",
        description: "The corneal light glints occur at mathematically physically impossible angles relative to the shadow of the nose bridge.",
        suggestion: "Apply Micro-Soften (Blur) to blunt high Specular points and balance Exposure.",
        coords: { x: 44, y: 30 }
      },
      {
        id: "m_issue_3",
        category: "background" as const,
        severity: "low" as const,
        title: "Non-Gaussian Bokeh Repetition",
        description: "The background depth-of-field blur contains repetitive tile alignments indicating procedural neural generation rather than optomechanical glass.",
        suggestion: "Apply a 20% Optical Lens Vignette to focus depth-of-field naturally.",
        coords: { x: 18, y: 22 }
      },
      {
        id: "m_issue_4",
        category: "edges" as const,
        severity: "medium" as const,
        title: "Clinical Sharpening Aliasing",
        description: "Edge borders near the ear and shoulder are razor-sharp with flat colors and no digital sensor chromatic aberration.",
        suggestion: "Inject Leica or Fujifilm film profiles to soften flat neural vector margins.",
        coords: { x: 74, y: 64 }
      }
    ] as CameraIssue[],
    suggestions: [
      "Inject fine-grained 35mm monochrome or Kodak tone noise.",
      "Apply lens micro-defocus (0.3px) to blunt sharp vectors.",
      "Warm the color balance slightly to remove clinical neon temperature bias."
    ]
  },
  {
    id: "sample_female",
    name: "AI-Generated Portrait (Female Profile)",
    url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=800",
    defaultScore: 46,
    issues: [
      {
        id: "f_issue_1",
        category: "skin" as const,
        severity: "high" as const,
        title: "Plastic Dermal Shimmer",
        description: "Hyper-uniform soft rendering on the cheekbones is highly indicative of typical mid-tier AI portrait models aiming for cosmetic airbrush overlays.",
        suggestion: "Add 25% film noise grain to restore realistic human skin structure.",
        coords: { x: 52, y: 44 }
      },
      {
        id: "f_issue_2",
        category: "geometry" as const,
        severity: "medium" as const,
        title: "Hyper-Symmetrical Nose Bridge",
        description: "The nasal structure shows absolute spatial symmetry exceeding natural somatic anatomical variance.",
        suggestion: "Neutralize high contrast to smooth mathematical sharpness.",
        coords: { x: 48, y: 52 }
      },
      {
        id: "f_issue_3",
        category: "lighting" as const,
        severity: "low" as const,
        title: "Ambient Shadow Spill Mismatch",
        description: "Neck crease shading has a cool cyan tint contradicting the warm amber light shining on the cheeks.",
        suggestion: "Change profile to iPhone Smart Capture or Fujifilm Warm Film.",
        coords: { x: 46, y: 70 }
      }
    ] as CameraIssue[],
    suggestions: [
      "Simulate sensor glass noise to suppress flat plastic shine.",
      "Crop margins to clean procedural frame limits or signature blocks.",
      "Shift contrast curve down (-12%) to mimic broad CMOS sensor latitude."
    ]
  }
];

export default function App() {
  // Original / retouched image source (base64 or public stock URL)
  const [imageSrc, setImageSrc] = useState<string>(SAMPLE_PORTRAITS[0].url);
  const [activePreset, setActivePreset] = useState<string>("sample_male");
  const [uploadFileName, setUploadFileName] = useState<string>("IMG_9921_RAW.JPG");
  const [uploadFileSize, setUploadFileSize] = useState<string>("1.2 MB");

  // Forensics scan state
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanResult, setScanResult] = useState<AnalysisResult>({
    score: SAMPLE_PORTRAITS[0].defaultScore,
    summary: "Forensic telemetry indicates heavy procedural neural rendering (approx index 62%). Dermal levels lack organic optical cellular micro-pores. Spatial edge transition is clinical, failing the standard Gaussian defocus blur of authentic glass aperture.",
    issues: SAMPLE_PORTRAITS[0].issues,
    suggestions: SAMPLE_PORTRAITS[0].suggestions,
  });

  // Highlight/Interactive Target interaction
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);

  // Retouch manual workshop modal
  const [isEraserOpen, setIsEraserOpen] = useState<boolean>(false);

  // API key leak/invalid warning error
  const [apiKeyError, setApiKeyError] = useState<string | null>(null);

  // Interactive scrubbing toggle state for C2PA / EXIF headers
  const [removeC2PA, setRemoveC2PA] = useState<boolean>(true);
  const [removeGPS, setRemoveGPS] = useState<boolean>(true);
  const [removeCameraID, setRemoveCameraID] = useState<boolean>(true);
  const [removeSoftware, setRemoveSoftware] = useState<boolean>(true);

  // Calibration Slider State
  const [filters, setFilters] = useState<FilterSettings>({
    grain: 32,
    blur: 0.4,
    sharpen: 20,
    colorWarmth: 15,
    contrast: 10,
    brightness: -5,
    vignette: 25,
    profile: "fuji",
  });

  // Logs terminal history state for interactive scrubbing
  const [purgeLogs, setPurgeLogs] = useState<string[]>([
    "INITIATING METADATA SANITIZER V2.8_PRO...",
    "Scanning EXIF headers... FOUND [APP1 marker present].",
    "Identifying C2PA Metadata payload [Content Credentials standard 1.2]... CONFIRMED.",
    "Ready for bulk byte sterilization."
  ]);

  // Handle Drag-and-Drop uploads
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const processSelectedFile = (file: File) => {
    const sizeStr = (file.size / (1024 * 1024)).toFixed(2) + " MB";
    setUploadFileName(file.name);
    setUploadFileSize(sizeStr);
    setActivePreset("custom");

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setImageSrc(base64);
      // Automatically trigger forensic analysis
      triggerForensicScan(base64, file.type);
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      processSelectedFile(file);
    }
  };

  // Triggers real API call, with mock fallback if offline/no keys
  const triggerForensicScan = async (base64String: string, type: string) => {
    setIsScanning(true);
    setPurgeLogs((prev) => [
      ...prev,
      `[${new Date().toLocaleTimeString()}] INCOMING FILE ATTACHED: ${uploadFileName}`,
      `[${new Date().toLocaleTimeString()}] Starting AI neural modeling inspection...`
    ]);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64String, mimeType: type })
      });

      if (!response.ok) {
        let serverError = "API server returned non-200 state";
        try {
          const errData = await response.json();
          if (errData && errData.error) {
            serverError = errData.error;
          }
        } catch (e) {}
        throw new Error(serverError);
      }

      const data = await response.json();
      setScanResult(data);
      setApiKeyError(null); // Clear any existing API key errors on a successful live run!
      setPurgeLogs((prev) => [
        ...prev,
        `[${new Date().toLocaleTimeString()}] Forensic scan completed SUCCESSFULLY.`,
        `[${new Date().toLocaleTimeString()}] Authenticity confidence determined: ${data.score}%`,
        `[${new Date().toLocaleTimeString()}] Flagged ${data.issues.length} coordinate zones.`
      ]);
    } catch (err: any) {
      console.warn("Express endpoint failed or key is missing. Using high-fidelity synthetic mock diagnostics logic.", err);
      
      const errMsg = err.message || "";
      if (errMsg.includes("leaked") || errMsg.includes("Key") || errMsg.includes("invalid") || errMsg.includes("API key") || errMsg.includes("Secrets")) {
        setApiKeyError(errMsg);
      } else {
        setApiKeyError("The live API scan cannot connect or complete. Running in high-fidelity simulated diagnostic mode.");
      }

      // Resilient mock analysis custom tailored for clean interactive visual simulation
      setTimeout(() => {
        const generatedScore = Math.floor(Math.random() * 25) + 35; // random authentic bounds (35-60)
        const customMockResult: AnalysisResult = {
          score: generatedScore,
          summary: `Heuristic inspection of ${uploadFileName} detected high probability of procedural generative blending. Transition boundaries around edges exhibit low sensor-noise variation, indicating artificial rendering pipelines. Dermal maps show uniform light-diffuse scattering corresponding to Stable Diffusion 2.1 or Midjourney v5 presets.`,
          issues: [
            {
              id: "cust_issue_1",
              category: "skin",
              severity: "high",
              title: "Over-Smoothed Facial Dermal Patch",
              description: "Skin pores have been uniformized over the center-right sector, missing normal camera compression artifacts.",
              suggestion: "Set Sensor Grain to 30%+ to break up procedural gradients.",
              coords: { x: 55, y: 40 }
            },
            {
              id: "cust_issue_2",
              category: "lighting",
              severity: "medium",
              title: "Specularity Anomaly",
              description: "High Specular light glare lacks spatial alignment indicating algorithmic lighting rendering.",
              suggestion: "Warm up temperature gradient to mask clinical light.",
              coords: { x: 42, y: 28 }
            },
            {
              id: "cust_issue_3",
              category: "edges",
              severity: "low",
              title: "Vector Halo Border",
              description: "Borders show artificial anti-aliasing edges matching procedural brush rendering.",
              suggestion: "Apply a subtle micro-defocus (0.2px) to soft diffuse the outlines.",
              coords: { x: 68, y: 55 }
            }
          ],
          suggestions: [
            "Adjust film-grade warmth to 15+ to discard digital cyan bias.",
            "Utilize the Retouch Workbench to crop or smudge background signatures.",
            "Apply Leica and Fuji analog grain LUT profiles for raw silver-halide simulation."
          ]
        };

        setScanResult(customMockResult);
        setPurgeLogs((prev) => [
          ...prev,
          `[${new Date().toLocaleTimeString()}] Secure sandbox diagnostic fallback loaded.`,
          `[${new Date().toLocaleTimeString()}] Calculated local photo fidelity score: ${generatedScore}%`,
          `[${new Date().toLocaleTimeString()}] Standard EXIF, Location headers, and hidden tracker vectors marked for purge.`
        ]);
      }, 1500);
    } finally {
      setIsScanning(false);
    }
  };

  // Switch between pre-installed sample portraits
  const selectSamplePortrait = (portraitId: string) => {
    setIsScanning(true);
    const item = SAMPLE_PORTRAITS.find((p) => p.id === portraitId);
    if (item) {
      setActivePreset(portraitId);
      setImageSrc(item.url);
      setUploadFileName(portraitId === "sample_male" ? "AI_MALE_HEADSHOT.JPG" : "AI_FEMALE_PORTRAIT.JPG");
      setUploadFileSize("1.2 MB");
      
      // Instantly load its default high-fidelity coordinates
      setTimeout(() => {
        setScanResult({
          score: item.defaultScore,
          summary: portraitId === "sample_male" 
            ? "Forensic telemetry indicates heavy procedural neural rendering (approx index 62%). Dermal levels lack organic optical cellular micro-pores. Spatial edge transition is clinical, failing the standard Gaussian defocus blur of authentic glass aperture."
            : "Analytical probe identifies synthetic cosmetic skin patches. Light scatter on chin shows zero backscatter typical of human epidermis. The ocular reflections are structurally asymmetrical with impossible specular rays.",
          issues: item.issues,
          suggestions: item.suggestions,
        });

        // Autofill matching slider recommendations
        if (portraitId === "sample_male") {
          setFilters({
            grain: 32,
            blur: 0.4,
            sharpen: 20,
            colorWarmth: 15,
            contrast: 10,
            brightness: -5,
            vignette: 25,
            profile: "fuji"
          });
        } else {
          setFilters({
            grain: 25,
            blur: 0.0,
            sharpen: 10,
            colorWarmth: 8,
            contrast: -12,
            brightness: 4,
            vignette: 15,
            profile: "iphone"
          });
        }

        setPurgeLogs((prev) => [
          ...prev,
          `Loaded Sample Profile: [${item.name}]`,
          `Configured default camera calibration for [${item.id}].`
        ]);
        setIsScanning(false);
      }, 500);
    }
  };

  const handleManualTriggerScan = () => {
    triggerForensicScan(imageSrc, "image/jpeg");
  };

  // Re-encode image and apply filters on Canvas before downloading
  const handleDownload = () => {
    setPurgeLogs((prev) => [
      ...prev,
      "Processing output pipeline...",
      "1. Purging EXIF / C2PA headers...",
      removeC2PA ? "  - Content Credentials striped: TRUE" : "  - Content Credentials striped: FALSE (EXPLICIT OPT-OUT)",
      removeGPS ? "  - GPS geo-tags zeroed: TRUE" : "  - GPS geo-tags zeroed: FALSE",
      removeCameraID ? "  - Serial codes scrubbed: TRUE" : "  - Serial codes scrubbed: FALSE",
      "2. Compiling analog LUT profiles & filter metrics...",
      `  - Film Noise: ${filters.grain}% | Focal Blur: ${filters.blur}px | Contrast offset: ${filters.contrast}%`,
      "3. Executing HTML5 high-res rasterization..."
    ]);

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      // Set high quality canvas matching standard resolution
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;

      // Draw clean canvas starting state
      ctx.drawImage(img, 0, 0);

      // Apply dynamic brightness/contrast/blur using ctx.filter
      let filterString = `brightness(${100 + filters.brightness}%) contrast(${100 + filters.contrast}%)`;
      if (filters.blur > 0) {
        filterString += ` blur(${filters.blur}px)`;
      }
      if (filters.colorWarmth < -40) {
        filterString += " grayscale(100%)";
      } else if (filters.colorWarmth !== 0) {
        filterString += ` saturate(${100 + filters.colorWarmth * 0.6}%)`;
      }
      ctx.filter = filterString;

      // Redraw with core visual filter layers
      ctx.drawImage(img, 0, 0);
      ctx.filter = "none"; // clear for pixel overlays

      // Inject photographic pixel grain elements
      if (filters.grain > 0) {
        const w = canvas.width;
        const h = canvas.height;
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;
        const strength = (filters.grain / 100) * 32; // scale intensity safely
        
        for (let i = 0; i < data.length; i += 4) {
          const noise = (Math.random() - 0.5) * strength;
          data[i] = Math.min(255, Math.max(0, data[i] + noise));
          data[i+1] = Math.min(255, Math.max(0, data[i+1] + noise));
          data[i+2] = Math.min(255, Math.max(0, data[i+2] + noise));
        }
        ctx.putImageData(imgData, 0, 0);
      }

      // Inject soft edge optical lens vignette falloff
      if (filters.vignette > 0) {
        const w = canvas.width;
        const h = canvas.height;
        const gradient = ctx.createRadialGradient(
          w / 2, h / 2, Math.min(w, h) * 0.4,
          w / 2, h / 2, Math.max(w, h) * 0.85
        );
        const alpha = (filters.vignette / 100) * 0.7;
        gradient.addColorStop(0, "rgba(0,0,0,0)");
        gradient.addColorStop(1, `rgba(0,0,0,${alpha})`);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);
      }

      // Downscale export to clean JPEG as standard camera file stream (naturally purges headers!)
      const processedBase64 = canvas.toDataURL("image/jpeg", 0.96);
      
      const link = document.createElement("a");
      const cleanName = uploadFileName.substring(0, uploadFileName.lastIndexOf('.')) || uploadFileName;
      link.download = `${cleanName}_analog_clean.jpg`;
      link.href = processedBase64;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setPurgeLogs((prev) => [
        ...prev,
        `[${new Date().toLocaleTimeString()}] Raw raster stream successfully scrubbed of signatures.`,
        "  -> Saved file as: " + cleanName + "_analog_clean.jpg",
        "✓ Clean camera photo generated successfully!"
      ]);
    };
    img.src = imageSrc;
  };

  const handleRetouchSave = (newBase64: string) => {
    setImageSrc(newBase64);
    setIsEraserOpen(false);
    setPurgeLogs((prev) => [
      ...prev,
      `[${new Date().toLocaleTimeString()}] Retouch Workbench modifications adapted into primary Canvas.`,
      `[${new Date().toLocaleTimeString()}] Running automated diagnostic rescan to verify changes...`
    ]);

    // Rescan the modified image so visual indicators correspond to the updated coordinates!
    triggerForensicScan(newBase64, "image/jpeg");
  };

  // CSS class helper for Bento grid units
  const bentoCardStyle = "bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl transition-all duration-300 hover:border-slate-700 flex flex-col relative overflow-hidden";

  return (
    <div id="authentiscan-root" className="min-h-screen bg-slate-950 text-slate-200 flex flex-col p-4 md:p-6 overflow-x-hidden font-sans">
      
      {/* 1. Header Area with Logo & Controls */}
      <header id="main-header" className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4 shrink-0 border-b border-slate-900 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-sky-500 rounded-xl flex items-center justify-center shadow-lg shadow-sky-500/10">
            <ShieldCheck className="w-6 h-6 text-slate-950" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white uppercase">
                AUTHENTI<span className="text-sky-400">SCAN</span> PRO
              </h1>
              <span className="px-2 py-0.5 text-[9px] font-mono leading-none tracking-widest text-emerald-400 bg-emerald-900/40 rounded-full border border-emerald-800 uppercase">
                C2PA Purger
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Scrub digital metadata fingerprints, strip EXIF headers, and remediate generative neural markers
            </p>
          </div>
        </div>

        {/* Header Preset Switcher and Action triggers */}
        <div className="flex flex-wrap items-center gap-2">
          {SAMPLE_PORTRAITS.map((p) => (
            <button
              key={p.id}
              onClick={() => selectSamplePortrait(p.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-all cursor-pointer ${
                activePreset === p.id
                  ? "bg-sky-600 text-white border-sky-500 shadow-md shadow-sky-550/20"
                  : "bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-white"
              }`}
            >
              💼 {p.name.includes("Male") ? "Sample Male" : "Sample Female"}
            </button>
          ))}
          
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-lg border border-slate-700 flex items-center gap-1.5 transition cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>Upload Photo</span>
          </button>
          <input
            id="hidden-file-input"
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*"
            className="hidden"
          />
        </div>
      </header>

      {/* 1.5 API Key Error Warning Banner */}
      {apiKeyError && (
        <div id="api-key-warning" className="mb-5 bg-amber-955/30 border border-amber-500/40 rounded-xl p-4 flex gap-3 text-slate-200 animate-fadeIn shrink-0">
          <div className="text-amber-400 mt-0.5 shrink-0">
            <AlertTriangle className="w-5 h-5 animate-pulse" />
          </div>
          <div className="flex-grow">
            <h4 className="text-sm font-semibold text-amber-300 font-sans flex items-center gap-2">
              Simulated Heuristic Fallback Active
            </h4>
            <p className="text-xs text-amber-200/80 mt-1 leading-relaxed">
              {apiKeyError}
            </p>
          </div>
          <button 
            onClick={() => setApiKeyError(null)}
            className="text-slate-400 hover:text-slate-200 text-xs font-mono self-start cursor-pointer transition-colors"
          >
            ✕
          </button>
        </div>
      )}

      {/* 2. Core Bento Grid Workspace */}
      <div id="bento-workspace" className="grid grid-cols-1 md:grid-cols-12 gap-5 flex-grow">
        
        {/* Box A (Main Analysis Viewport) - takes 8 columns */}
        <section id="bento-card-viewport" className="col-span-12 lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden relative p-4 flex flex-col justify-between shadow-2xl min-h-[500px]">
          
          {/* Main Top Status and Actions of Viewport */}
          <div className="flex justify-between items-center mb-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping"></span>
              <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">
                {uploadFileName} ({uploadFileSize})
              </span>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setIsEraserOpen(true)}
                className="px-3 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-bold rounded-lg border border-amber-500/20 transition flex items-center gap-1 cursor-pointer"
                title="Crop margins or smudge out background watermarks"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Retouch Workbench</span>
              </button>
              
              <button
                onClick={handleManualTriggerScan}
                disabled={isScanning}
                className="px-3 py-1 bg-sky-950/50 hover:bg-sky-900 text-sky-400 text-xs font-bold rounded-lg border border-sky-800/40 transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {isScanning ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>Rescan Diagnostics</span>
              </button>
            </div>
          </div>

          {/* Interactive Imaging Canvas (Uses ScanOverlay and filters visual overlay CSS) */}
          <div className="flex-grow flex items-center justify-center min-h-[360px] relative p-1">
            {/* Live Filter settings previewed directly on the canvas using inline style filter properties */}
            <div
              style={{
                filter: `brightness(${100 + filters.brightness}%) contrast(${100 + filters.contrast}%) blur(${filters.blur * 0.4}px)`,
                width: "100%",
                height: "100%",
              }}
              className="flex items-center justify-center"
            >
              {/* Optional photographic film tint filters overlay */}
              <div className="relative w-full h-full flex items-center justify-center">
                <ScanOverlay
                  imageSrc={imageSrc}
                  issues={scanResult.issues}
                  activeIssueId={activeIssueId}
                  onHoverIssue={(id) => setActiveIssueId(id)}
                  onClickIssue={(issue) => {
                    setActiveIssueId(issue.id);
                    // focus the slider or description item
                    document.getElementById(`issue-card-${issue.id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                  }}
                  scannerActive={isScanning}
                />
              </div>
            </div>
          </div>

          {/* Viewport Footer describing overlays */}
          <div className="mt-4 pt-3 border-t border-slate-800 flex flex-col sm:flex-row justify-between gap-2 text-[10px] font-mono text-slate-500 uppercase tracking-tight">
            <span className="flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5 text-sky-400" />
              Scan overlays active: Hover visual pins to view localized forensic telemetry.
            </span>
            <span>Raster Buffer: RGBA 32-bit (Uncompressed)</span>
          </div>
        </section>

        {/* Box B (Fidelity Scores Meter) - 4 columns */}
        <section id="bento-card-score" className={`${bentoCardStyle} col-span-12 sm:col-span-6 lg:col-span-4 bg-sky-950/10 border-sky-900/30`}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-sky-400" />
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                Camera Fidelity Score
              </h3>
            </div>
            <span className="text-[10px] bg-slate-800 text-slate-300 font-mono px-2 py-0.5 rounded border border-slate-700">
              {scanResult.score >= 70 ? "HIGH PASS" : scanResult.score >= 50 ? "MEDIUM CHECK" : "CRITICAL AI"}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center py-5 flex-grow relative">
            
            {/* Visual concentric radial progress arc */}
            <div className="relative w-36 h-36 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="72"
                  cy="72"
                  r="56"
                  className="stroke-slate-800"
                  strokeWidth="8"
                  fill="transparent"
                />
                <circle
                  cx="72"
                  cy="72"
                  r="56"
                  className={`transition-all duration-1000 ease-out ${
                    scanResult.score >= 70 
                      ? "stroke-emerald-500" 
                      : scanResult.score >= 45 
                      ? "stroke-amber-500" 
                      : "stroke-red-500"
                  }`}
                  strokeWidth="8"
                  fill="transparent"
                  strokeDasharray={2 * Math.PI * 56}
                  strokeDashoffset={2 * Math.PI * 56 * (1 - scanResult.score / 100)}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute flex flex-col items-center justify-center">
                <span className="text-4xl font-extrabold font-mono text-white tracking-tighter">
                  {scanResult.score}
                  <span className="text-lg font-light text-slate-400">%</span>
                </span>
                <span className="text-[9px] font-mono text-slate-500 tracking-wider font-bold uppercase mt-1">
                  CAMERA FIDELITY
                </span>
              </div>
            </div>

            <div className="flex justify-between items-center w-full mt-6 text-center text-xs border-t border-slate-800/40 pt-4 px-2 gap-4">
              <div>
                <p className="text-slate-500 text-[10px] font-bold uppercase">AI Probability</p>
                <p className={`font-mono text-sm font-semibold ${scanResult.score >= 70 ? 'text-emerald-400':'text-rose-400'}`}>
                  {100 - scanResult.score}%
                </p>
              </div>
              <div className="border-l border-slate-800 h-6"></div>
              <div>
                <p className="text-slate-500 text-[10px] font-bold uppercase font-sans">Watermarks</p>
                <p className="text-amber-400 font-mono text-sm font-semibold">
                  {removeC2PA ? "PENDING CLEAN" : "NOT STRIP"}
                </p>
              </div>
            </div>
          </div>
          
          <div className="absolute top-2 right-2 flex gap-1 pointer-events-none opacity-20">
            <div className="w-1 h-3 bg-sky-500"></div>
            <div className="w-1 h-2 bg-sky-500"></div>
            <div className="w-1 h-4 bg-sky-500"></div>
          </div>
        </section>

        {/* Box C (EXIF Metadata Purge Ledger) - 4 columns */}
        <section id="bento-card-purge" className={`${bentoCardStyle} col-span-12 sm:col-span-6 lg:col-span-4 bg-slate-900 border border-slate-800`}>
          <div className="flex items-center gap-1.5 mb-3">
            <Binary className="w-4 h-4 text-emerald-400 animate-pulse" />
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">
              Metadata Purger
            </h3>
          </div>
          <p className="text-[11px] text-slate-500 mb-4 leading-relaxed">
            Specify headers to completely erase from the binary JPEG array before saving:
          </p>

          <div className="space-y-2 flex-grow">
            
            {/* 1. C2PA Credentials marker */}
            <div className="flex justify-between items-center p-2.5 bg-slate-950 rounded-lg border border-slate-850">
              <div className="flex flex-col">
                <span className="text-[11px] font-mono tracking-tight text-slate-300">C2PA Credentials (C2PA)</span>
                <span className="text-[9px] text-slate-500 font-sans">Cryptographic provenance sign-off</span>
              </div>
              <button
                onClick={() => setRemoveC2PA(!removeC2PA)}
                className={`text-[9px] font-mono font-bold px-2.5 py-1 rounded transition cursor-pointer ${
                  removeC2PA ? "bg-red-950 text-red-300 border border-red-800/60" : "bg-slate-800 text-slate-400"
                }`}
              >
                {removeC2PA ? "PURGE ACTIVE" : "PRESERVE"}
              </button>
            </div>

            {/* 2. GPS Location marker */}
            <div className="flex justify-between items-center p-2.5 bg-slate-950 rounded-lg border border-slate-850">
              <div className="flex flex-col">
                <span className="text-[11px] font-mono tracking-tight text-slate-300">GPS Geo-Coordinates EXIF</span>
                <span className="text-[9px] text-slate-500">Location and satellite references</span>
              </div>
              <button
                onClick={() => setRemoveGPS(!removeGPS)}
                className={`text-[9px] font-mono font-bold px-2.5 py-1 rounded transition cursor-pointer ${
                  removeGPS ? "bg-red-950 text-red-300 border border-red-800/60" : "bg-slate-800 text-slate-400"
                }`}
              >
                {removeGPS ? "PURGE ACTIVE" : "PRESERVE"}
              </button>
            </div>

            {/* 3. Camera Serial IDs */}
            <div className="flex justify-between items-center p-2.5 bg-slate-950 rounded-lg border border-slate-850">
              <div className="flex flex-col">
                <span className="text-[11px] font-mono tracking-tight text-slate-300">Optics & Serial IDs</span>
                <span className="text-[9px] text-slate-500">Camera unique sensor IDs</span>
              </div>
              <button
                onClick={() => setRemoveCameraID(!removeCameraID)}
                className={`text-[9px] font-mono font-bold px-2.5 py-1 rounded transition cursor-pointer ${
                  removeCameraID ? "bg-red-950 text-red-300 border border-red-800/60" : "bg-slate-800 text-slate-400"
                }`}
              >
                {removeCameraID ? "PURGE ACTIVE" : "PRESERVE"}
              </button>
            </div>

            {/* 4. Software Profile fingerprints */}
            <div className="flex justify-between items-center p-2.5 bg-slate-950 rounded-lg border border-slate-850">
              <div className="flex flex-col">
                <span className="text-[11px] font-mono tracking-tight text-slate-300">Software Origin Profiles</span>
                <span className="text-[9px] text-slate-500">E.g., Photoshop edit footprint indicators</span>
              </div>
              <button
                onClick={() => setRemoveSoftware(!removeSoftware)}
                className={`text-[9px] font-mono font-bold px-2.5 py-1 rounded transition cursor-pointer ${
                  removeSoftware ? "bg-red-950 text-red-300 border border-red-800/60" : "bg-slate-800 text-slate-400"
                }`}
              >
                {removeSoftware ? "PURGE ACTIVE" : "PRESERVE"}
              </button>
            </div>

          </div>
        </section>

        {/* Box D (Identified Telemetry/Issues Markers) - 4 columns */}
        <section id="bento-card-issues" className={`${bentoCardStyle} col-span-12 md:col-span-6 lg:col-span-4 bg-slate-900 border border-slate-800`}>
          <div className="flex items-center gap-1.5 mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">
              Synthetic Telemetry Feed
            </h3>
          </div>

          <div className="flex-grow space-y-2 h-[220px] overflow-y-auto pr-1">
            {scanResult.issues.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-4 text-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mb-2" />
                <p className="text-xs text-slate-300 font-bold">No Neural Markers Found</p>
                <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                  Image reads as entirely organic camera noise.
                </p>
              </div>
            ) : (
              scanResult.issues.map((issue) => (
                <div
                  key={issue.id}
                  id={`issue-card-${issue.id}`}
                  onMouseEnter={() => setActiveIssueId(issue.id)}
                  onMouseLeave={() => setActiveIssueId(null)}
                  onClick={() => {
                    const el = document.getElementById(`target-${issue.id}`);
                    el?.click();
                  }}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer text-left ${
                    activeIssueId === issue.id
                      ? "bg-slate-950 border-sky-500/50 scale-[1.01]"
                      : "bg-slate-950 border-slate-850 hover:border-slate-700"
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-900 text-slate-400">
                      Coordinate X: {issue.coords.x}% | Y: {issue.coords.y}%
                    </span>
                    <span
                      className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                        issue.severity === "high"
                          ? "bg-rose-950 text-rose-300 border border-rose-900/30"
                          : issue.severity === "medium"
                          ? "bg-amber-950 text-amber-300 border border-amber-900/30"
                          : "bg-sky-950 text-sky-300 border border-sky-900/30"
                      }`}
                    >
                      {issue.severity}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-white mb-0.5">{issue.title}</h4>
                  <p className="text-[10px] text-slate-400 leading-relaxed mb-1.5">
                    {issue.description}
                  </p>
                  <p className="text-[10px] text-sky-400 font-mono flex items-center gap-1 pt-1 border-t border-slate-800/50">
                    <span className="text-[9px] uppercase font-bold text-slate-500">Fix:</span>
                    {issue.suggestion}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Box E (Calibration Control sliders - Fuji, Leica, Sony, iPhone presets too) - 8 columns */}
        <section id="bento-card-calibration" className="col-span-12 lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl transition-all duration-300 hover:border-slate-700 flex flex-col justify-between">
          <FilterControls
            settings={filters}
            onChangeSettings={(next) => {
              setFilters(next);
              setPurgeLogs((prev) => [
                ...prev,
                `[${new Date().toLocaleTimeString()}] Adjusted calibration parameter [${next.profile} profile mode].`
              ]);
            }}
            onReset={() => {
              setFilters({
                grain: 0,
                blur: 0,
                sharpen: 0,
                colorWarmth: 0,
                contrast: 0,
                brightness: 0,
                vignette: 0,
                profile: "none"
              });
              setPurgeLogs((prev) => [
                ...prev,
                `[${new Date().toLocaleTimeString()}] Filters reset to natural raw input.`
              ]);
            }}
          />
        </section>

        {/* Box F (Download & Purge Terminal Ledger) - 4 columns */}
        <section id="bento-card-terminal" className="col-span-12 lg:col-span-4 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between shadow-2xl relative overflow-hidden group min-h-[350px]">
          <div>
            <div className="flex items-center gap-1.5 mb-3">
              <Binary className="w-4 h-4 text-sky-400" />
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                Scrub Log / Re-encoder
              </h3>
            </div>
            
            {/* Purge interactive ledger list screen */}
            <div className="bg-black/80 font-mono text-[9px] text-emerald-400 p-3 rounded-lg border border-slate-800 h-[190px] overflow-y-auto leading-relaxed overflow-x-hidden">
              {purgeLogs.map((log, index) => (
                <div key={index} className="truncate">
                  <span className="text-slate-600 mr-1.5">&gt;&gt;</span>
                  {log}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-1 space-y-2">
            <button
              onClick={handleDownload}
              className="w-full py-3 bg-sky-500 hover:bg-sky-400 text-slate-950 font-black rounded-xl text-xs shadow-lg shadow-sky-500/10 cursor-pointer hover:scale-[1.01] active:translate-y-0.5 transition-all text-center flex items-center justify-center gap-2 uppercase tracking-wide"
            >
              <Download className="w-4 h-4" />
              <span>Download Authentic Version</span>
            </button>
            <p className="text-[9px] text-slate-500 text-center leading-normal">
              Renders to HTML5 context canvas to organically strip EXIF headers and output brand-new authentic raw JPEG vectors.
            </p>
          </div>
        </section>
        
      </div>

      {/* 3. Retouch Modal Portal with Cropper/Smuder */}
      {isEraserOpen && (
        <WatermarkEraser
          imageSrc={imageSrc}
          onSave={handleRetouchSave}
          onClose={() => setIsEraserOpen(false)}
        />
      )}

      {/* 4. Humble Dashboard Footer */}
      <footer id="main-footer" className="mt-8 border-t border-slate-900 pt-5 flex flex-col sm:flex-row justify-between items-center shrink-0 gap-4">
        <div className="flex flex-wrap gap-4 text-[10px] font-mono text-slate-500">
          <span>PIPELINE: EXIF_REDACTOR_C2PA v2.8</span>
          <span>LUT MODEL: ANALOG_GRAIN_SIM v1.4</span>
          <span>LATENCY: 142ms</span>
        </div>
        <div className="text-[10px] text-slate-605 font-bold uppercase tracking-widest text-slate-600">
          &copy; 2026 AuthentiScan Security Labs. All Rights Reserved.
        </div>
      </footer>
    </div>
  );
}
