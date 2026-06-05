import React, { useRef, useState, useEffect } from "react";
import { Eraser, Crop, Check, X, Undo, ShieldAlert, Sparkles, HelpCircle, Paintbrush, Sliders } from "lucide-react";

interface WatermarkEraserProps {
  imageSrc: string;
  onSave: (newImageBase64: string) => void;
  onClose: () => void;
}

export default function WatermarkEraser({ imageSrc, onSave, onClose }: WatermarkEraserProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Tools state
  const [activeTool, setActiveTool] = useState<"heal" | "crop" | "imperfection">("heal");
  const [brushSize, setBrushSize] = useState<number>(30);
  const [skinIntensity, setSkinIntensity] = useState<number>(30); // Pores
  const [blushIntensity, setBlushIntensity] = useState<number>(0); // Blush cheeks
  const [scarIntensity, setScarIntensity] = useState<number>(0); // Skin scars
  const [blackheadIntensity, setBlackheadIntensity] = useState<number>(0); // Black heads
  const [stretchIntensity, setStretchIntensity] = useState<number>(0); // Stretch lines / striae
  const [shadingIntensity, setShadingIntensity] = useState<number>(30);
  const [noiseIntensity, setNoiseIntensity] = useState<number>(20);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [hasChanged, setHasChanged] = useState<boolean>(false);

  // Cropping margins (expressed as percentage offsets, 0 to 20)
  const [cropLeft, setCropLeft] = useState<number>(0);
  const [cropRight, setCropRight] = useState<number>(0);
  const [cropTop, setCropTop] = useState<number>(0);
  const [cropBottom, setCropBottom] = useState<number>(0);

  // History system for undoing
  const [history, setHistory] = useState<string[]>([]);
  const [imageSize, setImageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  // Load and draw initial image
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      // Keep resolution high, but restrict max dimension to 1400px to avoid memory bottleneck
      const maxDim = 1400;
      let width = img.naturalWidth;
      let height = img.naturalHeight;

      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      setImageSize({ w: width, h: height });
      canvas.width = width;
      canvas.height = height;
      ctx.drawImage(img, 0, 0, width, height);

      // Save initial state to history stack
      setHistory([canvas.toDataURL("image/jpeg", 0.95)]);
    };
    img.src = imageSrc;
  }, [imageSrc]);

  // Push new state to history stack
  const saveToHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
    setHistory((prev) => [...prev, dataUrl]);
    setHasChanged(true);
  };

  // Undo last action
  const handleUndo = () => {
    if (history.length <= 1) return;

    const newHistory = [...history];
    newHistory.pop(); // remove current
    const previousStateString = newHistory[newHistory.length - 1];

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      setHistory(newHistory);
      if (newHistory.length === 1) {
        setHasChanged(false);
      }
    };
    img.src = previousStateString;
  };

  // Get mouse coordinates adapted to scale of canvas
  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  // Spot Healing Brush Smudging function
  const smudgeRadius = (x: number, y: number, radius: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Grab surrounding pixels
    const startX = Math.max(0, x - radius);
    const startY = Math.max(0, y - radius);
    const size = radius * 2;

    try {
      const imgData = ctx.getImageData(startX, startY, size, size);
      const data = imgData.data;

      // Simple radial box blur simulation to wash out solid text shapes or anomalies
      // It iterates and blends adjacent pixels
      const copy = new Uint8ClampedArray(data);

      for (let i = 0; i < size; i++) {
        for (let j = 0; j < size; j++) {
          // Check if pixel is within brush circle
          const dx = i - radius;
          const dy = j - radius;
          if (dx * dx + dy * dy > radius * radius) continue;

          const idx = (j * size + i) * 4;

          // Blend adjacent pixels
          let r = 0, g = 0, b = 0, count = 0;
          const neighbors = [-2, -1, 0, 1, 2];

          for (const nx of neighbors) {
            for (const ny of neighbors) {
              const ni = i + nx;
              const nj = j + ny;

              if (ni >= 0 && ni < size && nj >= 0 && nj < size) {
                const nidx = (nj * size + ni) * 4;
                r += copy[nidx];
                g += copy[nidx + 1];
                b += copy[nidx + 2];
                count++;
              }
            }
          }

          if (count > 0) {
            data[idx] = r / count;
            data[idx + 1] = g / count;
            data[idx + 2] = b / count;
            // Retain full alpha (255)
            data[idx + 3] = 255;
          }
        }
      }

      ctx.putImageData(imgData, startX, startY);
    } catch (e) {
      console.error("Canvas context manipulation security bounds issue:", e);
    }
  };

  // Imperfections texture painting brush
  const paintImperfections = (x: number, y: number, radius: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const startX = Math.max(0, Math.floor(x - radius));
    const startY = Math.max(0, Math.floor(y - radius));
    const endX = Math.min(canvas.width, Math.ceil(x + radius));
    const endY = Math.min(canvas.height, Math.ceil(y + radius));
    const sizeX = endX - startX;
    const sizeY = endY - startY;

    if (sizeX <= 0 || sizeY <= 0) return;

    try {
      const imgData = ctx.getImageData(startX, startY, sizeX, sizeY);
      const data = imgData.data;

      const skinFactor = skinIntensity / 100;
      const blushFactor = blushIntensity / 100;
      const scarFactor = scarIntensity / 100;
      const blackheadFactor = blackheadIntensity / 100;
      const stretchFactor = stretchIntensity / 100;
      const shadingFactor = shadingIntensity / 100;
      const noiseFactor = noiseIntensity / 100;

      for (let j = 0; j < sizeY; j++) {
        const absoluteY = startY + j;
        for (let i = 0; i < sizeX; i++) {
          const absoluteX = startX + i;

          // Check if within brush circle
          const dx = absoluteX - x;
          const dy = absoluteY - y;
          const distanceSq = dx * dx + dy * dy;
          if (distanceSq > radius * radius) continue;

          // Compute distance for feathering (falloff)
          const distance = Math.sqrt(distanceSq);
          const progress = distance / radius;
          // Apply a gentle curve to feathering
          const feather = 1 - progress * progress;

          const idx = (j * sizeX + i) * 4;
          let r = data[idx];
          let g = data[idx + 1];
          let b = data[idx + 2];

          // 1. SKIN PORES & MICRO-BLEMISHES
          let skinAdjustment = 0;
          if (skinFactor > 0) {
            // High-frequency pore pattern utilizing a deterministic pseudo-random hash
            const poreSeed = Math.sin(absoluteX * 12.9898 + absoluteY * 78.233) * 43758.5453123;
            const poreVal = poreSeed - Math.floor(poreSeed);
            
            // Subtle pore pits: dark micro-spots
            if (poreVal > 0.97) {
              skinAdjustment -= 35 * skinFactor * feather;
            }
            // Dynamic pore highlight (light reflection on pore rim)
            else if (poreVal < 0.03) {
              skinAdjustment += 20 * skinFactor * feather;
            }

            // Organic mid-frequency blemish variation (subtle pigmentation changes)
            const blemishWave = Math.sin(absoluteX * 0.08) * Math.cos(absoluteY * 0.08); // -1 to 1
            skinAdjustment += blemishWave * 12 * skinFactor * feather;
          }

          // 2. BLUSH CHEEKS (Warmer blushing rose pigment)
          let blushR = 0, blushG = 0, blushB = 0;
          if (blushFactor > 0) {
            blushR = 30 * blushFactor * feather;
            blushG = -8 * blushFactor * feather;
            blushB = 2 * blushFactor * feather;
          }

          // 3. SKIN SCARS (Fibrous linear markings)
          let scarR = 0, scarG = 0, scarB = 0;
          if (scarFactor > 0) {
            const scarLine = Math.sin((dx * 0.4 + dy * 0.9) * 0.6) + Math.cos((dx * 0.9 - dy * 0.4) * 0.15);
            if (Math.abs(scarLine) < 0.12) {
              // Lighter, pinkish hypopigmentation
              scarR = 45 * scarFactor * feather;
              scarG = 35 * scarFactor * feather;
              scarB = 30 * scarFactor * feather;
            } else if (Math.abs(scarLine) >= 0.12 && Math.abs(scarLine) < 0.28) {
              // Hyperpigmented edge definition
              scarR = 12 * scarFactor * feather;
              scarG = -4 * scarFactor * feather;
              scarB = -8 * scarFactor * feather;
            }
          }

          // 4. BLACKHEADS (Scattered micro dark pores with small halos)
          let bhR = 0, bhG = 0, bhB = 0;
          if (blackheadFactor > 0) {
            const bhSeed = Math.sin(absoluteX * 17.1198 + absoluteY * 53.663) * 12345.6789;
            const bhVal = bhSeed - Math.floor(bhSeed);
            if (bhVal > 0.993) {
              bhR = -110 * blackheadFactor * feather;
              bhG = -100 * blackheadFactor * feather;
              bhB = -85 * blackheadFactor * feather;
            } else if (bhVal > 0.984 && bhVal <= 0.993) {
              bhR = 25 * blackheadFactor * feather;
              bhG = 22 * blackheadFactor * feather;
              bhB = 8 * blackheadFactor * feather;
            }
          }

          // 5. STRETCH LINES / STRIAE (Parallel stretch marking textures)
          let stretchR = 0, stretchG = 0, stretchB = 0;
          if (stretchFactor > 0) {
            const streak = Math.sin((dx * 0.75 + dy * 0.5) * 0.15);
            if (streak > 0.72) {
              stretchR = 25 * stretchFactor * feather;
              stretchG = 18 * stretchFactor * feather;
              stretchB = 22 * stretchFactor * feather;
            } else if (streak < -0.72) {
              stretchR = -8 * stretchFactor * feather;
              stretchG = -12 * stretchFactor * feather;
              stretchB = -6 * stretchFactor * feather;
            }
          }

          // 6. MICRO-SHADOWS & HIGHLIGHTS (Lighting break-up)
          let shadingAdjustment = 0;
          if (shadingFactor > 0) {
            // Low-frequency sine-based field to breakup flat gradient lighting
            const wave1 = Math.sin(absoluteX * 0.02) * Math.cos(absoluteY * 0.02);
            const wave2 = Math.sin(absoluteX * 0.007) * Math.cos(absoluteY * 0.01);
            shadingAdjustment = (wave1 * 0.6 + wave2 * 0.4) * 40 * shadingFactor * feather;
          }

          // 7. SLIGHT NOISE / SENSOR GRAIN (Local camera capture simulation)
          let monoNoise = 0, chromaR = 0, chromaG = 0, chromaB = 0;
          if (noiseFactor > 0) {
            // Real camera capture noise has both monochromatic structural grain and tiny chroma fluctuations
            monoNoise = (Math.random() - 0.5) * 32 * noiseFactor * feather;
            chromaR = (Math.random() - 0.5) * 8 * noiseFactor * feather;
            chromaG = (Math.random() - 0.5) * 8 * noiseFactor * feather;
            chromaB = (Math.random() - 0.5) * 8 * noiseFactor * feather;
          }

          // Combine adjustments
          r += skinAdjustment + blushR + scarR + bhR + stretchR + shadingAdjustment + monoNoise + chromaR;
          g += skinAdjustment + blushG + scarG + bhG + stretchG + shadingAdjustment + monoNoise + chromaG;
          b += skinAdjustment + blushB + scarB + bhB + stretchB + shadingAdjustment + monoNoise + chromaB;

          // Clamp to valid dynamic range [0, 255]
          data[idx] = Math.max(0, Math.min(255, r));
          data[idx + 1] = Math.max(0, Math.min(255, g));
          data[idx + 2] = Math.max(0, Math.min(255, b));
        }
      }

      ctx.putImageData(imgData, startX, startY);
    } catch (e) {
      console.error("Canvas context manipulation security bounds issue in paintImperfections:", e);
    }
  };

  // Drag listeners
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (activeTool !== "heal" && activeTool !== "imperfection") return;
    setIsDrawing(true);
    const coords = getCoordinates(e);
    if (coords) {
      if (activeTool === "heal") {
        smudgeRadius(coords.x, coords.y, brushSize);
      } else if (activeTool === "imperfection") {
        paintImperfections(coords.x, coords.y, brushSize);
      }
    }
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    if (activeTool !== "heal" && activeTool !== "imperfection") return;
    const coords = getCoordinates(e);
    if (coords) {
      if (activeTool === "heal") {
        smudgeRadius(coords.x, coords.y, brushSize);
      } else if (activeTool === "imperfection") {
        paintImperfections(coords.x, coords.y, brushSize);
      }
    }
  };

  const stopDrawing = () => {
    if (isDrawing) {
      setIsDrawing(false);
      saveToHistory();
    }
  };

  // Process Crop and slice canvas
  const applyCrop = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    const l = Math.round((cropLeft / 100) * w);
    const r = Math.round((cropRight / 100) * w);
    const t = Math.round((cropTop / 100) * h);
    const b = Math.round((cropBottom / 100) * h);

    const croppedWidth = w - l - r;
    const croppedHeight = h - t - b;

    if (croppedWidth <= 50 || croppedHeight <= 50) {
      alert("Invalid selection: Crop margin is too deep.");
      return;
    }

    try {
      const croppedData = ctx.getImageData(l, t, croppedWidth, croppedHeight);

      canvas.width = croppedWidth;
      canvas.height = croppedHeight;
      ctx.putImageData(croppedData, 0, 0);

      // Reset crop sliders
      setCropLeft(0);
      setCropRight(0);
      setCropTop(0);
      setCropBottom(0);

      saveToHistory();
    } catch (error) {
      console.error("Crop error:", error);
    }
  };

  // Output completed edits back to Orchestrator
  const saveAllChanges = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const finalImage = canvas.toDataURL("image/jpeg", 0.95);
    onSave(finalImage);
  };

  return (
    <div className="fixed inset-0 bg-neutral-900/90 z-100 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[85vh] flex flex-col md:flex-row overflow-hidden border border-neutral-100 animate-in zoom-in-95 duration-150">
        
        {/* Workspace Canvas (Left Area) */}
        <div ref={containerRef} className="flex-1 bg-neutral-950 p-6 flex flex-col items-center justify-center relative min-h-[300px] md:min-h-[500px]">
          
          <div className="absolute top-4 left-4 z-10 bg-neutral-900/80 border border-neutral-800 text-white px-2.5 py-1 rounded-md text-[10px] font-mono tracking-wider flex items-center gap-1.5 uppercase">
            <Sparkles className="w-3 h-3 text-emerald-400" />
            <span>Retouch Canvas</span>
          </div>

          <div className="relative border border-neutral-800 rounded-lg overflow-hidden max-w-full max-h-[420px] shadow-2xl">
            {/* Visual crop lines overlay when crop tool is active */}
            {activeTool === "crop" && (
              <div 
                className="absolute border-2 border-emerald-500 border-dashed pointer-events-none z-10"
                style={{
                  left: `${cropLeft}%`,
                  right: `${cropRight}%`,
                  top: `${cropTop}%`,
                  bottom: `${cropBottom}%`,
                }}
              >
                <div className="absolute inset-0 bg-black/40" style={{ margin: "-2px" }}></div>
                <div className="absolute inset-0 border border-white/20"></div>
                {/* 3x3 grids */}
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/20"></div>
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/20"></div>
                <div className="absolute inset-x-0 top-1/3 h-px bg-white/20"></div>
                <div className="absolute inset-x-0 top-2/3 h-px bg-white/20"></div>
              </div>
            )}

            <canvas
              ref={canvasRef}
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              className={`max-w-full max-h-[420px] object-contain block ${
                activeTool === "heal" || activeTool === "imperfection" ? "cursor-crosshair" : "cursor-default"
              }`}
            />
          </div>

          <p className="text-neutral-500 text-[10px] font-mono mt-3 text-center">
            {activeTool === "heal" && "🖌️ Drag and rub precisely over watermarks or noise artifacts to paint organic repair smudge."}
            {activeTool === "imperfection" && "🧫 Blend skin textures, minor blemishes, pore pits, micro-shadows, and optical-sensor grain to restore raw realism."}
            {activeTool === "crop" && "📐 Adjust sliders on the right, then press 'Apply Crop' to slice away margin watermarks."}
          </p>
        </div>

        {/* Toolbar & Parameters Panel (Right Area) */}
        <div className="w-full md:w-[320px] bg-neutral-50 border-t md:border-t-0 md:border-l border-gray-100 p-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-neutral-900 tracking-tight text-sm flex items-center gap-1.5">
                  <Paintbrush className="w-4 h-4 text-emerald-500" /> Forensic Retouch & Texture Workbench
                </h3>
                <button 
                  onClick={onClose}
                  className="rounded-full p-1 bg-white hover:bg-gray-100 border border-gray-200 text-gray-500 hover:text-black transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11px] text-neutral-500 mt-1 leading-relaxed">
                Remove floating machine watermarks or paint custom micro-textures to combat flat, lifeless synthetic AI pixel output.
              </p>
            </div>

            {/* Toggle Tools */}
            <div className="grid grid-cols-3 bg-neutral-100 p-1 rounded-xl gap-1 border border-neutral-200/40">
              <button
                onClick={() => setActiveTool("heal")}
                className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[10px] font-semibold tracking-tight transition cursor-pointer ${
                  activeTool === "heal" 
                    ? "bg-white text-neutral-900 shadow-sm" 
                    : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Smudge</span>
              </button>
              <button
                onClick={() => setActiveTool("imperfection")}
                className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[10px] font-semibold tracking-tight transition cursor-pointer ${
                  activeTool === "imperfection" 
                    ? "bg-white text-neutral-900 shadow-sm border border-neutral-100" 
                    : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                <Paintbrush className="w-3.5 h-3.5" />
                <span>Imperfection</span>
              </button>
              <button
                onClick={() => setActiveTool("crop")}
                className={`flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[10px] font-semibold tracking-tight transition cursor-pointer ${
                  activeTool === "crop" 
                    ? "bg-white text-neutral-900 shadow-sm" 
                    : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                <Crop className="w-3.5 h-3.5" />
                <span>Crop</span>
              </button>
            </div>

            {/* tool 1: HEAL (SMUDGE) parameter controls */}
            {activeTool === "heal" && (
              <div className="space-y-3 bg-white p-3.5 rounded-xl border border-gray-200/60 shadow-sm animate-in fade-in duration-200">
                <div className="flex justify-between items-center text-xs font-mono">
                  <span className="font-bold text-neutral-700">Brush Size</span>
                  <span className="text-neutral-400 font-bold">{brushSize}px</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="80"
                  value={brushSize}
                  onChange={(e) => setBrushSize(parseInt(e.target.value))}
                  className="w-full h-1 bg-gray-100 accent-neutral-900 appearance-none rounded-lg cursor-pointer"
                />
                
                <div className="p-2.5 bg-neutral-50 border border-neutral-100 rounded-lg text-[10px] text-neutral-500 leading-relaxed flex gap-2">
                  <HelpCircle className="w-5 h-5 text-neutral-400 shrink-0" />
                  <span>The brush blends and smudges local pixels. Combined with the global <b>Sensor Grain</b> filter later, repairs become completely seamless and look fully camera-captured.</span>
                </div>
              </div>
            )}

            {/* tool 3: IMPERFECTION brush parameter controls */}
            {activeTool === "imperfection" && (
              <div className="space-y-4 bg-white p-3.5 rounded-xl border border-gray-200/60 shadow-sm animate-in fade-in duration-200">
                
                {/* Brush Size */}
                <div className="space-y-1">
                  <div className="flex justify-between items-center text-[11px] font-mono">
                    <span className="font-bold text-neutral-700">Brush Size</span>
                    <span className="text-neutral-500 font-bold">{brushSize}px</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    value={brushSize}
                    onChange={(e) => setBrushSize(parseInt(e.target.value))}
                    className="w-full h-1 bg-gray-100 accent-neutral-900 appearance-none rounded-lg cursor-pointer"
                  />
                </div>

                <div className="max-h-[320px] overflow-y-auto pr-1 select-none space-y-4 border-t border-neutral-100 pt-3 scrollbar-thin">
                  
                  {/* Skin Texture Intensity */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[11px] font-mono">
                      <span className="font-bold text-neutral-700">🧫 Skin Pores</span>
                      <span className="text-neutral-500 font-bold">{skinIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={skinIntensity}
                      onChange={(e) => setSkinIntensity(parseInt(e.target.value))}
                      className="w-full h-1 bg-gray-100 accent-neutral-900 appearance-none rounded-lg cursor-pointer"
                    />
                    <p className="text-[9px] text-neutral-400/90 leading-tight">Paints organic micro-pore pits and pore highlights.</p>
                  </div>

                  {/* Blush Cheeks */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[11px] font-mono">
                      <span className="font-bold text-neutral-700">🌸 Blush Cheeks</span>
                      <span className="text-neutral-500 font-bold">{blushIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={blushIntensity}
                      onChange={(e) => setBlushIntensity(parseInt(e.target.value))}
                      className="w-full h-1 bg-gray-100 accent-neutral-900 appearance-none rounded-lg cursor-pointer"
                    />
                    <p className="text-[9px] text-neutral-400/90 leading-tight">Blends delicate rosy warmth to recreate blood flow pigment.</p>
                  </div>

                  {/* Skin Scars */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[11px] font-mono">
                      <span className="font-bold text-neutral-700">🩹 Skin Scars</span>
                      <span className="text-neutral-500 font-bold">{scarIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={scarIntensity}
                      onChange={(e) => setScarIntensity(parseInt(e.target.value))}
                      className="w-full h-1 bg-gray-100 accent-neutral-900 appearance-none rounded-lg cursor-pointer"
                    />
                    <p className="text-[9px] text-neutral-400/90 leading-tight">Molds diagonal lighter tissue lines with dark tissue borders.</p>
                  </div>

                  {/* Blackheads */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[11px] font-mono">
                      <span className="font-bold text-neutral-700">⚫ Blackheads & Sebum</span>
                      <span className="text-neutral-500 font-bold">{blackheadIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={blackheadIntensity}
                      onChange={(e) => setBlackheadIntensity(parseInt(e.target.value))}
                      className="w-full h-1 bg-gray-100 accent-neutral-900 appearance-none rounded-lg cursor-pointer"
                    />
                    <p className="text-[9px] text-neutral-400/90 leading-tight">Spreads deterministic sebum blockages with micro sebum highlights.</p>
                  </div>

                  {/* Stretch Lines */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[11px] font-mono">
                      <span className="font-bold text-neutral-700">〰️ Stretch Lines</span>
                      <span className="text-neutral-500 font-bold">{stretchIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={stretchIntensity}
                      onChange={(e) => setStretchIntensity(parseInt(e.target.value))}
                      className="w-full h-1 bg-gray-100 accent-neutral-900 appearance-none rounded-lg cursor-pointer"
                    />
                    <p className="text-[9px] text-neutral-400/90 leading-tight">Draws parallel striated muscle expansion bands.</p>
                  </div>

                  {/* Shading / Lighting break up Intensity */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[11px] font-mono">
                      <span className="font-bold text-neutral-700">🌓 Micro-Shade & Dodge</span>
                      <span className="text-neutral-500 font-bold">{shadingIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={shadingIntensity}
                      onChange={(e) => setShadingIntensity(parseInt(e.target.value))}
                      className="w-full h-1 bg-gray-100 accent-neutral-900 appearance-none rounded-lg cursor-pointer"
                    />
                    <p className="text-[9px] text-neutral-400/90 leading-tight">Introduces wave fields to disrupt waxy machine light gradients.</p>
                  </div>

                  {/* Localized Camera Grain Intensity */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center text-[11px] font-mono">
                      <span className="font-bold text-neutral-700">💾 Camera Grain / Noise</span>
                      <span className="text-neutral-500 font-bold">{noiseIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={noiseIntensity}
                      onChange={(e) => setNoiseIntensity(parseInt(e.target.value))}
                      className="w-full h-1 bg-gray-100 accent-neutral-900 appearance-none rounded-lg cursor-pointer"
                    />
                    <p className="text-[9px] text-neutral-400/90 leading-tight">Mimics high-frequency digital CMOS sensor noise layers.</p>
                  </div>
                </div>

                <div className="p-2 bg-emerald-50/50 border border-emerald-100 rounded-lg text-[10px] text-neutral-500 leading-normal flex gap-1.5">
                  <Sliders className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                  <span>Paints authentic textures to counteract artificial smoothness. Click & drag gently.</span>
                </div>
              </div>
            )}

            {/* tool 2: CROP parameter controls */}
            {activeTool === "crop" && (
              <div className="space-y-3.5 bg-white p-3.5 rounded-xl border border-gray-200/60 shadow-sm animate-in fade-in duration-200">
                
                {/* Top Crop */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-bold text-neutral-600">Crop Top Margin</span>
                    <span className="text-neutral-400">{cropTop}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="20"
                    value={cropTop}
                    onChange={(e) => setCropTop(parseInt(e.target.value))}
                    className="w-full h-1 bg-gray-100 accent-neutral-950 appearance-none rounded"
                  />
                </div>

                {/* Bottom Crop */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-bold text-neutral-600">Crop Bottom Margin</span>
                    <span className="text-neutral-400">{cropBottom}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="20"
                    value={cropBottom}
                    onChange={(e) => setCropBottom(parseInt(e.target.value))}
                    className="w-full h-1 bg-gray-100 accent-neutral-950 appearance-none rounded"
                  />
                </div>

                {/* Left Crop */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-bold text-neutral-600">Crop Left Margin</span>
                    <span className="text-neutral-400">{cropLeft}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="20"
                    value={cropLeft}
                    onChange={(e) => setCropLeft(parseInt(e.target.value))}
                    className="w-full h-1 bg-gray-100 accent-neutral-950 appearance-none rounded"
                  />
                </div>

                {/* Right Crop */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-bold text-neutral-600">Crop Right Margin</span>
                    <span className="text-neutral-400">{cropRight}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="20"
                    value={cropRight}
                    onChange={(e) => setCropRight(parseInt(e.target.value))}
                    className="w-full h-1 bg-gray-100 accent-neutral-950 appearance-none rounded"
                  />
                </div>

                <button
                  onClick={applyCrop}
                  className="w-full py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer mt-2"
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>Execute Margin Crop</span>
                </button>
              </div>
            )}

            {/* Undo actions if changed */}
            <div className="flex justify-between items-center bg-gray-100/50 p-2 rounded-lg">
              <span className="text-[10px] text-neutral-500 font-mono">
                Stack Depth: {history.length - 1} steps
              </span>
              <button
                disabled={history.length <= 1}
                onClick={handleUndo}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md bg-white border border-gray-200 text-neutral-700 hover:bg-gray-50 hover:text-black transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Undo className="w-3 h-3" />
                <span>Undo</span>
              </button>
            </div>
          </div>

          {/* Action buttons at base */}
          <div className="border-t border-gray-200/60 pt-4 flex gap-2">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-neutral-700 font-bold rounded-xl text-xs transition cursor-pointer"
            >
              Cancel changes
            </button>
            <button
              onClick={saveAllChanges}
              className="flex-1 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm shadow-black/10"
            >
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>Adopt Clean Canvas</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
