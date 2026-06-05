export interface CameraIssue {
  id: string;
  category: "skin" | "lighting" | "edges" | "background" | "geometry";
  severity: "high" | "medium" | "low";
  title: string;
  description: string;
  suggestion: string;
  coords: {
    x: number;
    y: number;
  };
}

export interface AnalysisResult {
  score: number;
  summary: string;
  issues: CameraIssue[];
  suggestions: string[];
}

export interface FilterSettings {
  grain: number;        // range: 0 to 100 (percentage intensity of simulated photographic grain)
  blur: number;         // range: 0 to 10 (px lens simulation softness to smooth synthetic vectors)
  sharpen: number;      // range: 0 to 100 (percentage structure/details recovery)
  colorWarmth: number;  // range: -50 to 50 (film grade color temperature shift)
  contrast: number;     // range: -50 to 50 (neutralize artificial HDR-style blacks and whites)
  brightness: number;   // range: -50 to 50 (digital sensor exposure simulation)
  vignette: number;     // range: 0 to 100 (camera optical vignetting replication)
  profile: string;      // camera preset profile (e.g. "sony", "fuji", "leica", "iphone", "none")
}

export interface EXIFData {
  make: string;
  model: string;
  lens: string;
  focalLength: string;
  aperture: string;
  iso: string;
  exposureTime: string;
  dateTime: string;
}
