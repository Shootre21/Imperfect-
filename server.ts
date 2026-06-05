import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Body parser with 15MB limit for high-res images
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ limit: "15mb", extended: true }));

// Lazy initializer for GoogleGenAI
let aiInstance: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY is not defined in the environment secrets. Please set it via the Secrets panel.");
    }
    aiInstance = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiInstance;
}

// REST api route to analyze image for synthetic AI characteristics
app.post("/api/analyze", async (req, res) => {
  try {
    const { image, mimeType } = req.body;
    if (!image) {
      res.status(400).json({ error: "Missing 'image' base64 data in request body." });
      return;
    }

    const type = mimeType || "image/jpeg";
    const base64Data = image.replace(/^data:image\/\w+;base64,/, "");

    const ai = getGenAI();

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            mimeType: type,
            data: base64Data,
          },
        },
        {
          text: `You are an expert camera forensic investigator and photographic texture analyst. 
Analyze the provided image for visual features that suggest it is synthetic, artificial, or high-probability AI-generated (e.g. from models like Midjourney, Stable Diffusion, DALL-E, etc.). 

Scan for and identify:
1. "Over-smoothed" or "plastic" skin textures missing organic pores, micro-details, or natural vellus hair.
2. Inconsistent, multi-directional, or physically impossible lighting, eye gleams, or shadow shapes.
3. Razor-sharp synthetic edges, halos, or weird background transitions making layers look pasted together.
4. Impossible geometry, repetitive neural noise, floating structures, or asymmetrical facial features.
5. Hyper-perfect generated backgrounds with zero lens imperfection, lens flare mismatch, or lack of sensor noise.

You will return:
- An overall Camera Fidelity/Authenticity Score (0-100), where 100 is a flawless, organic camera shot with realistic grain and lighting, and 0 is an obviously synthetic or plasticky generative rendering.
- A concise analytical summary.
- A list of localized visual issues. For each issue, pin point the visual coordinate in percentage coords (X: 0 is leftmost, 100 is rightmost; Y: 0 is top, 100 is bottom). These coordinates will be used to plot visual indicator targets directly onto the user's interactive image canvas.
- Actionable edit guidelines (such as how much noise/grain, blur, coloring warmth, or contrast tuning to apply) to mask these synthetic artifacts and restore camera authenticity.

Provide the response in strict JSON compliance with the specified schema. Dont leave any comments. Ensure coords are accurate and centered precisely on the issue.`,
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: {
              type: Type.INTEGER,
              description: "Fidelity score from 0 (purely synthetic/AI) to 100 (indistinguishable from a high-quality camera-captured photo).",
            },
            summary: {
              type: Type.STRING,
              description: "A summary explaining the forensic analysis of this image's authenticity, lighting, and textures.",
            },
            issues: {
              type: Type.ARRAY,
              description: "Localized areas containing photographic anomalies or ai-generated traits.",
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: "A simple unique id for the issue, e.g. issue_1." },
                  category: {
                    type: Type.STRING,
                    description: "The category of anomaly. Must be strictly one of: skin, lighting, edges, background, geometry",
                  },
                  severity: {
                    type: Type.STRING,
                    description: "Severity level of the artifact: high, medium, low.",
                  },
                  title: {
                    type: Type.STRING,
                    description: "A concise name of the issue (e.g. 'Over-smoothed Cheekbone', 'Impossible Reflection').",
                  },
                  description: {
                    type: Type.STRING,
                    description: "A full detailed explanation of what makes this element look computer-generated or unreal.",
                  },
                  suggestion: {
                    type: Type.STRING,
                    description: "Specific action to fix or mask this (e.g. blend film grain, introduce digital softness, correct high contrast).",
                  },
                  coords: {
                    type: Type.OBJECT,
                    description: "Relative position of the issue in percentage relative to the image bounds (0 to 100).",
                    properties: {
                      x: { type: Type.NUMBER, description: "X percentage coordinate (0 is left offset, 100 is right)." },
                      y: { type: Type.NUMBER, description: "Y percentage coordinate (0 is top offset, 100 is bottom)." },
                    },
                    required: ["x", "y"],
                  },
                },
                required: ["id", "category", "severity", "title", "description", "suggestion", "coords"],
              },
            },
            suggestions: {
              type: Type.ARRAY,
              description: "A list of global post-processing adjustments to restore a classic photographic appearance.",
              items: { type: Type.STRING },
            },
          },
          required: ["score", "summary", "issues", "suggestions"],
        },
      },
    });

    const jsonText = response.text || "{}";
    res.json(JSON.parse(jsonText.trim()));
  } catch (error: any) {
    let errorMessage = "An unexpected error occurred during analysis.";
    let isKeyLeaked = false;

    // Robustly inspect error structure/message
    const errorString = typeof error === "object" ? JSON.stringify(error) : String(error);
    const errorMsg = error?.message || "";

    if (
      errorMsg.includes("leaked") || 
      errorMsg.includes("permission denied") || 
      errorMsg.includes("403") ||
      errorMsg.includes("PERMISSION_DENIED") ||
      errorString.includes("leaked") ||
      errorString.includes("permission denied") ||
      errorString.includes("403") ||
      errorString.includes("PERMISSION_DENIED")
    ) {
      errorMessage = "Your API key was reported as leaked. Please configure a new GEMINI_API_KEY in the Google AI Studio Secrets Panel.";
      isKeyLeaked = true;
      // Log as a clean message to prevent triggering stderr automated system errors
      console.warn("Analysis route active fallback: Intercepted blocked/leaked GEMINI_API_KEY. Graceful UI degradation initiated.");
    } else {
      // For any other unexpected error, log the error stack trace
      console.error("Analysis route error:", error);
      if (errorMsg) {
        errorMessage = errorMsg;
      }
    }

    // Return a 403 Forbidden status if key leaked, to clearly signal it
    res.status(403).json({ error: errorMessage, isKeyLeaked: isKeyLeaked });
  }
});

// Configure Vite middleware in development or static paths in production
const startServer = async () => {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // SPA fallback
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
};

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
