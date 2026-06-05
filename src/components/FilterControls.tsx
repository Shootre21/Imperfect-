import React from "react";
import { FilterSettings } from "../types";
import { Sliders, Aperture, Eye, RefreshCw, Sun, Contrast, EyeOff, Radio } from "lucide-react";

interface FilterControlsProps {
  settings: FilterSettings;
  onChangeSettings: (settings: FilterSettings) => void;
  onReset: () => void;
}

export default function FilterControls({
  settings,
  onChangeSettings,
  onReset,
}: FilterControlsProps) {
  
  const presets = [
    {
      id: "fuji",
      name: "Fujifilm Classic Film",
      description: "Creamy classic look, medium grain, warm shadows, retro slide vignette.",
      config: {
        grain: 32,
        blur: 0.4,
        sharpen: 25,
        colorWarmth: 18,
        contrast: 15,
        brightness: -5,
        vignette: 28,
        profile: "fuji",
      },
    },
    {
      id: "leica",
      name: "Leica Monochrom M",
      description: "High contrast professional silver-halide monochrome with deep shadows.",
      config: {
        grain: 55,
        blur: 0.1,
        sharpen: 30,
        colorWarmth: -50, // high negative shifts filter colors to deep monochrome/cool tones
        contrast: 35,
        brightness: -8,
        vignette: 40,
        profile: "leica",
      },
    },
    {
      id: "sony",
      name: "Sony G-Master Neutral",
      description: "Low-noise flat balance designed for true color rendering & sensor correctness.",
      config: {
        grain: 12,
        blur: 0.0,
        sharpen: 15,
        colorWarmth: 2,
        contrast: -12,
        brightness: 2,
        vignette: 10,
        profile: "sony",
      },
    },
    {
      id: "iphone",
      name: "iPhone Smart Capture",
      description: "Balanced, low contrast curves to counteract clinical HDR over-processing.",
      config: {
        grain: 8,
        blur: 0.0,
        sharpen: -15,
        colorWarmth: 6,
        contrast: -18,
        brightness: 4,
        vignette: 12,
        profile: "iphone",
      },
    },
    {
      id: "dslr",
      name: "Canon EOS DSLR",
      description: "Professional full-frame CMOS, high sharpness, neutral colors, micro focus.",
      config: {
        grain: 14,
        blur: 0.1,
        sharpen: 45,
        colorWarmth: 5,
        contrast: 8,
        brightness: -2,
        vignette: 15,
        profile: "dslr",
      },
    },
    {
      id: "portrait",
      name: "Portrait Prime Lens",
      description: "Soft focus depth, cream skin rendering, rose-tinted warming compression.",
      config: {
        grain: 10,
        blur: 0.5,
        sharpen: -15,
        colorWarmth: 14,
        contrast: -6,
        brightness: 3,
        vignette: 22,
        profile: "portrait",
      },
    },
    {
      id: "mono",
      name: "Cinematic B&W",
      description: "Dynamic silver-toned street photography grade with dramatic vignetting.",
      config: {
        grain: 42,
        blur: 0.2,
        sharpen: 35,
        colorWarmth: -50,
        contrast: 28,
        brightness: -4,
        vignette: 32,
        profile: "mono",
      },
    },
    {
      id: "kodak",
      name: "Kodak Gold 200",
      description: "Saturated golden sunshine hues, high dynamic latitude, dense retro grain.",
      config: {
        grain: 48,
        blur: 0.3,
        sharpen: 18,
        colorWarmth: 26,
        contrast: 18,
        brightness: -3,
        vignette: 24,
        profile: "kodak",
      },
    },
  ];

  const applyPreset = (presetConfig: FilterSettings) => {
    onChangeSettings({ ...presetConfig });
  };

  const handleSliderChange = (key: keyof FilterSettings, val: number | string) => {
    onChangeSettings({
      ...settings,
      [key]: val,
      // Reset profile to none if they manually customize away from specific preset values
      profile: key === "profile" ? (val as string) : "custom",
    });
  };

  return (
    <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm space-y-6">
      {/* Profiling Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Aperture className="w-5 h-5 text-neutral-800" />
          <h3 className="font-bold text-neutral-900 tracking-tight text-sm">
            Camera Fidelity Profiles
          </h3>
        </div>
        <button
          onClick={onReset}
          className="text-[11px] font-mono hover:text-neutral-900 text-neutral-400 flex items-center gap-1 bg-neutral-50 hover:bg-neutral-100 px-2 py-1 rounded transition"
          title="Reset active settings to raw"
        >
          <RefreshCw className="w-2.5 h-2.5" />
          <span>Reset Settings</span>
        </button>
      </div>

      {/* Preset Profiles Horizontal List */}
      <div className="grid grid-cols-2 gap-2">
        {presets.map((preset) => (
          <button
            key={preset.id}
            onClick={() => applyPreset(preset.config as FilterSettings)}
            className={`text-left p-2.5 rounded-lg border transition text-xs flex flex-col justify-between h-[84px] ${
              settings.profile === preset.id
                ? "border-neutral-900 bg-neutral-950 text-white shadow-sm shadow-neutral-900/10"
                : "border-gray-100 hover:border-gray-300 hover:bg-neutral-50 text-neutral-800"
            }`}
          >
            <div>
              <span className="font-bold block tracking-tight text-[11px]">{preset.name}</span>
              <span
                className={`text-[9px] mt-0.5 line-clamp-2 leading-relaxed ${
                  settings.profile === preset.id ? "text-neutral-400" : "text-neutral-500"
                }`}
              >
                {preset.description}
              </span>
            </div>
            <span className="text-[9px] font-mono uppercase opacity-75">
              {settings.profile === preset.id ? "Selected" : "Apply Pres."}
            </span>
          </button>
        ))}
      </div>

      {/* Calibration Sliders */}
      <div className="border-t border-gray-100 pt-5 space-y-4">
        <div className="flex items-center gap-2 text-neutral-800 font-bold text-[12px] mb-2 uppercase tracking-wide">
          <Sliders className="w-4 h-4 text-neutral-500" />
          <span>Fidelity Parameters</span>
        </div>

        {/* 1. PHOTOGRAPHIC SENSOR NOISE / GRAIN */}
        <div className="space-y-1">
          <div className="flex justify-between items-center text-xs font-mono text-neutral-700">
            <span className="flex items-center gap-1.5 font-bold">
              <Radio className="w-3.5 h-3.5 text-neutral-500" />
              Sensor Grain (Noise)
            </span>
            <span className="text-neutral-500 font-bold">{settings.grain}%</span>
          </div>
          <p className="text-[10px] text-neutral-400 mt-0.5">
            Injects fine-grained monochromatic film noise to break sterile digital gradient maps.
          </p>
          <input
            type="range"
            min="0"
            max="100"
            value={settings.grain}
            onChange={(e) => handleSliderChange("grain", parseInt(e.target.value))}
            className="w-full accent-neutral-900 h-1 bg-gray-100 rounded-lg appearance-none cursor-pointer"
          />
        </div>

        {/* 2. LENS FOCUS DIFFRACTION / BLUR */}
        <div className="space-y-1">
          <div className="flex justify-between items-center text-xs font-mono text-neutral-700">
            <span className="flex items-center gap-1.5 font-bold">
              <EyeOff className="w-3.5 h-3.5 text-neutral-500" />
              Lens Micro-Soften (Blur)
            </span>
            <span className="text-neutral-500 font-bold">{settings.blur}px</span>
          </div>
          <p className="text-[10px] text-neutral-400 mt-0.5">
            Blunts clinical AI vectors and unnaturally razor-sharp rendered object borders.
          </p>
          <input
            type="range"
            min="0"
            max="3"
            step="0.1"
            value={settings.blur}
            onChange={(e) => handleSliderChange("blur", parseFloat(e.target.value))}
            className="w-full accent-neutral-900 h-1 bg-gray-100 rounded-lg appearance-none cursor-pointer"
          />
        </div>

        {/* 3. SHARPEN / STRUCTURE RECOVERY */}
        <div className="space-y-1">
          <div className="flex justify-between items-center text-xs font-mono text-neutral-700">
            <span className="flex items-center gap-1.5 font-bold">
              <Eye className="w-3.5 h-3.5 text-neutral-500" />
              Texture Unsharp Sharpen
            </span>
            <span className="text-neutral-500 font-bold">{settings.sharpen}%</span>
          </div>
          <p className="text-[10px] text-neutral-400 mt-0.5">
            Restores micro-pore fidelity and organic fiber definitions over flat regions.
          </p>
          <input
            type="range"
            min="-50"
            max="100"
            value={settings.sharpen}
            onChange={(e) => handleSliderChange("sharpen", parseInt(e.target.value))}
            className="w-full accent-neutral-900 h-1 bg-gray-100 rounded-lg appearance-none cursor-pointer"
          />
        </div>

        {/* 4. CHROMATIC TEMPERATURE */}
        <div className="space-y-1">
          <div className="flex justify-between items-center text-xs font-mono text-neutral-700">
            <span className="flex items-center gap-1.5 font-bold">
              <Sun className="w-3.5 h-3.5 text-neutral-500" />
              Film-Grade Warmth
            </span>
            <span className="text-neutral-500 font-bold">
              {settings.colorWarmth > 0 ? `+${settings.colorWarmth}` : settings.colorWarmth}
            </span>
          </div>
          <p className="text-[10px] text-neutral-400 mt-0.5">
            Rolls off artificial neon color bias into thermal organic photo curves.
          </p>
          <input
            type="range"
            min="-50"
            max="50"
            value={settings.colorWarmth}
            onChange={(e) => handleSliderChange("colorWarmth", parseInt(e.target.value))}
            className="w-full accent-neutral-900 h-1 bg-gray-100 rounded-lg appearance-none cursor-pointer"
          />
        </div>

        {/* 5. CONTRAST */}
        <div className="space-y-1">
          <div className="flex justify-between items-center text-xs font-mono text-neutral-700">
            <span className="flex items-center gap-1.5 font-bold">
              <Contrast className="w-3.5 h-3.5 text-neutral-500" />
              Dynamic Range Contrast
            </span>
            <span className="text-neutral-500 font-bold">
              {settings.contrast > 0 ? `+${settings.contrast}` : settings.contrast}
            </span>
          </div>
          <p className="text-[10px] text-neutral-400 mt-0.5">
            Counteracts the heavy high-contrast, black-crushed tone mapping of neural rendering.
          </p>
          <input
            type="range"
            min="-50"
            max="50"
            value={settings.contrast}
            onChange={(e) => handleSliderChange("contrast", parseInt(e.target.value))}
            className="w-full accent-neutral-900 h-1 bg-gray-100 rounded-lg appearance-none cursor-pointer"
          />
        </div>

        {/* 6. BRIGHTNESS / SENSOR EXPOSURE */}
        <div className="space-y-1">
          <div className="flex justify-between items-center text-xs font-mono text-neutral-700">
            <span className="flex items-center gap-1.5 font-bold">
              <Sun className="w-3.5 h-3.5 text-neutral-500" />
              Sensor Exposure Bias
            </span>
            <span className="text-neutral-500 font-bold">
              {settings.brightness > 0 ? `+${settings.brightness}` : settings.brightness}
            </span>
          </div>
          <p className="text-[10px] text-neutral-400 mt-0.5">
            Tension levels of backlights to reproduce exposure clipping profiles of real CMOS.
          </p>
          <input
            type="range"
            min="-40"
            max="40"
            value={settings.brightness}
            onChange={(e) => handleSliderChange("brightness", parseInt(e.target.value))}
            className="w-full accent-neutral-900 h-1 bg-gray-100 rounded-lg appearance-none cursor-pointer"
          />
        </div>

        {/* 7. OPTICAL VIGNETTE FALLOFF */}
        <div className="space-y-1">
          <div className="flex justify-between items-center text-xs font-mono text-neutral-700">
            <span className="flex items-center gap-1.5 font-bold font-sans">
              🕶️ Optical Lens Vignette
            </span>
            <span className="text-neutral-500 font-bold">{settings.vignette}%</span>
          </div>
          <p className="text-[10px] text-neutral-400 mt-0.5">
            Simulates optical light reduction on lens borders, drawing realistic focus center-ward.
          </p>
          <input
            type="range"
            min="0"
            max="100"
            value={settings.vignette}
            onChange={(e) => handleSliderChange("vignette", parseInt(e.target.value))}
            className="w-full accent-neutral-900 h-1 bg-gray-100 rounded-lg appearance-none cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
}
