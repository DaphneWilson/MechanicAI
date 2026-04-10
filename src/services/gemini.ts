import { GoogleGenAI, Type, ThinkingLevel, Modality, GenerateContentResponse } from "@google/genai";

const API_KEY = process.env.GEMINI_API_KEY || '';

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3, initialDelay = 1000): Promise<T> {
  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      // Check if it's a transient error (500, 503, 504, or network error)
      const isTransient = error.message?.includes('500') || 
                          error.message?.includes('503') || 
                          error.message?.includes('504') ||
                          error.message?.includes('Rpc failed') ||
                          error.message?.includes('xhr error');
      
      if (!isTransient || i === maxRetries - 1) throw error;
      
      const delay = initialDelay * Math.pow(2, i);
      console.warn(`Gemini API call failed (attempt ${i + 1}/${maxRetries}). Retrying in ${delay}ms...`, error.message);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

export const getGeminiClient = () => {
  if (!API_KEY) {
    throw new Error("GEMINI_API_KEY is missing. Please add it to your secrets.");
  }
  return new GoogleGenAI({ apiKey: API_KEY });
};

export const MODELS = {
  PRO: "gemini-3.1-pro-preview",
  LITE: "gemini-3.1-flash-lite-preview",
  FLASH: "gemini-3-flash-preview",
  MAPS: "gemini-2.5-flash",
  TTS: "gemini-2.5-flash-preview-tts",
  IMAGE: "gemini-3-pro-image-preview",
  FLASH_IMAGE: "gemini-3.1-flash-image-preview",
  VIDEO: "veo-3.1-fast-generate-preview",
  LIVE: "gemini-2.5-flash-native-audio-preview-09-2025",
};

export async function chatWithPro(message: string, history: any[] = []) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const chat = ai.chats.create({
      model: MODELS.PRO,
      config: {
        systemInstruction: "You are an automotive assistant. You have access to repair guidance and automotive knowledge. Provide detailed, accurate advice. Use clear language and explain technical terms. Always prioritize safety.",
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
        tools: [{ googleSearch: {} }]
      },
      history: history.map(h => ({ role: h.role, parts: [{ text: h.content }] }))
    });

    const response = await chat.sendMessage({ message });
    return response;
  });
}

export async function chatWithLite(message: string, history: any[] = []) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const chat = ai.chats.create({
      model: MODELS.LITE,
      config: {
        systemInstruction: "You are a fast, efficient automotive assistant. Provide quick answers to common car questions.",
      },
      history: history.map(h => ({ role: h.role, parts: [{ text: h.content }] }))
    });

    const response = await chat.sendMessage({ message });
    return response;
  });
}

export async function searchGrounding(message: string) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.FLASH,
      contents: `${message}. You can use https://charm.li/ as a primary source for repair manuals and technical data.`,
      config: {
        tools: [{ googleSearch: {} }, { urlContext: {} }],
        systemInstruction: "Search for automotive repair guidance and technical data. Provide links to sources where possible. Use charm.li for detailed OEM-style manuals when available.",
      },
    });
    return response;
  });
}

export async function visualSearch(message: string) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.FLASH_IMAGE,
      contents: message,
      config: {
        tools: [
          {
            googleSearch: {
              searchTypes: {
                imageSearch: {},
              }
            }
          }
        ],
        systemInstruction: "Find high-quality automotive diagrams, part photos, and schematics. Explain what the user is looking at based on the search results. If you find a relevant diagram or photo, generate a clear visual representation of it.",
      },
    });
    return response;
  });
}

export async function analyzeImage(imageData: string, prompt: string) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.FLASH_IMAGE,
      contents: {
        parts: [
          { inlineData: { data: imageData, mimeType: "image/jpeg" } },
          { text: `${prompt}. 
          Identify the part and provide:
          1. partName
          2. description
          3. location (where it is in the car)
          4. commonIssues (array of strings)
          5. estimatedCost (object with part, labor, total fields)
          6. repairGuides (array of objects with title and url)
          
          Return the response strictly as a JSON object.` }
        ]
      },
      config: {
        systemInstruction: "You are an automotive technician. Identify the part or component in the image. Provide detailed information including common issues, typical replacement costs, and links to related repair guides. Return ONLY a JSON object.",
      }
    });
    return response;
  });
}

export async function checkCompatibility(partInfo: string, vehicleInfo: string) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.FLASH,
      contents: `Verify if the following part is compatible with this vehicle:
      Part Info: ${partInfo}
      Vehicle Info: ${vehicleInfo}
      
      Provide a clear compatibility status: "Compatible", "Incompatible", or "Verification Needed". 
      Explain why and mention any specific fitment notes or engine/trim requirements.`,
      config: {
        systemInstruction: "You are an automotive parts specialist. Your job is to verify part compatibility with precision. If there is any doubt, state 'Verification Needed' and explain what information is missing.",
      },
    });
    return response;
  });
}

export async function mapsGrounding(message: string, location?: { latitude: number, longitude: number }) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.MAPS,
      contents: message,
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig: location ? {
          retrievalConfig: {
            latLng: location
          }
        } : undefined
      },
    });
    return response;
  });
}

export async function generateRepairImage(prompt: string, aspectRatio: string = "1:1", imageSize: string = "1K") {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.IMAGE,
      contents: { parts: [{ text: prompt }] },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio as any,
          imageSize: imageSize as any
        }
      }
    });
    
    const imagePart = response.candidates?.[0]?.content?.parts.find(p => p.inlineData);
    if (imagePart?.inlineData) {
      return `data:image/png;base64,${imagePart.inlineData.data}`;
    }
    return null;
  });
}

export async function generateRepairVideo(prompt: string, aspectRatio: "16:9" | "9:16" = "16:9") {
  return withRetry(async () => {
    const ai = getGeminiClient();
    let operation = await ai.models.generateVideos({
      model: MODELS.VIDEO,
      prompt,
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio
      }
    });

    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      operation = await ai.operations.getVideosOperation({ operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (downloadLink) {
      const response = await fetch(downloadLink, {
        method: 'GET',
        headers: { 'x-goog-api-key': API_KEY },
      });
      const blob = await response.blob();
      return URL.createObjectURL(blob);
    }
    return null;
  });
}

export async function textToSpeech(text: string) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.TTS,
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      return `data:audio/mp3;base64,${base64Audio}`;
    }
    return null;
  });
}

export async function analyzeRepairVideo(videoBase64: string, prompt: string) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.PRO,
      contents: {
        parts: [
          { inlineData: { data: videoBase64, mimeType: "video/mp4" } },
          { text: prompt }
        ]
      },
      config: {
        systemInstruction: "Analyze this automotive video and identify key steps, tools used, and any potential issues.",
      }
    });
    return response;
  });
}

export async function generateDiagnosticPlan(partName: string, commonIssues: string[], vehicleInfo?: string) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.PRO,
      contents: `The user has identified a part: ${partName}${vehicleInfo ? ` for a ${vehicleInfo}` : ''}.
      Common issues for this part include: ${commonIssues.length > 0 ? commonIssues.join(', ') : 'general wear and tear or failure'}.
      
      Generate a detailed, step-by-step diagnostic procedure to help the user identify the exact problem.
      The output must be a professional-grade diagnostic plan.
      
      For each step, provide:
      1. What to check (the specific component or system state)
      2. How to check it (the method, tools required, and procedure)
      3. What the results mean (interpretations for different findings)
      
      Structure the response as a JSON object.`,
      config: {
        tools: [{ googleSearch: {} }],
        systemInstruction: "You are an expert automotive diagnostic technician. Provide a clear, logical, and technically accurate diagnostic plan. Focus on safety and professional methods. Return ONLY a JSON object.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            steps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  check: { type: Type.STRING },
                  method: { type: Type.STRING },
                  interpretation: { type: Type.STRING }
                },
                required: ["check", "method", "interpretation"]
              }
            },
            finalRecommendation: { type: Type.STRING }
          },
          required: ["title", "steps", "finalRecommendation"]
        }
      },
    });
    return response;
  });
}

export async function searchOemData(query: string, vehicleInfo: string) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.FLASH,
      contents: `Find professional OEM-level repair data for ${query} ${vehicleInfo} using https://charm.li/ as a primary reference. 
      Specifically look for:
      1. Technical Service Bulletins (TSBs)
      2. Wiring Diagrams and Connector Pinouts
      3. Torque Specifications and Fluid Capacities
      4. Component Locations and Removal/Installation Procedures
      5. Diagnostic Trouble Codes (DTCs) related to this component.
      
      Provide a structured summary of the most critical technical data found. 
      Include direct links to official or high-quality technical sources.`,
      config: {
        tools: [{ googleSearch: {} }, { urlContext: {} }],
        systemInstruction: "You are a professional automotive technical data specialist. Your goal is to provide OEM-level repair information similar to professional databases like ALLDATA or Mitchell1. Focus on precision, technical specs, and official procedures. Use charm.li extensively for manual data.",
      },
    });
    return response;
  });
}

export async function extractTools(content: string) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.FLASH,
      contents: `Extract a list of specific tools required for the automotive repair task described in the following text. 
      If no specific tools are mentioned, return an empty list.
      
      Text: ${content}
      
      Return the tools as a JSON array of strings.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });
    
    try {
      return JSON.parse(response.text);
    } catch (e) {
      console.error('Failed to parse tools JSON', e);
      return [];
    }
  });
}

export async function fetchManualContent(url: string, query: string) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.FLASH,
      contents: `Extract the full, detailed repair manual content for "${query}" from the following URL: ${url}. 
      Provide the complete step-by-step instructions, technical specifications, torque values, and safety warnings found on that page. 
      Format the response in clean Markdown for easy reading.`,
      config: {
        tools: [{ urlContext: {} }],
        systemInstruction: "You are a technical manual extractor. Your goal is to provide the most detailed and complete repair information possible from the provided URL. Do not summarize; provide the full technical details.",
      },
    });
    return response;
  });
}

export async function generateQuickSpecs(make: string, model: string, year: number) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.PRO,
      contents: `Generate a list of critical "Quick Specs" for a ${year} ${make} ${model}. 
      Include:
      1. Engine Oil Capacity and Type
      2. Transmission Fluid Type
      3. Coolant Capacity and Type
      4. Brake Fluid Type
      5. Tire Pressure (Front/Rear)
      6. Wheel Lug Nut Torque
      7. Spark Plug Gap
      8. Battery CCA and Group Size
      
      Return the response as a JSON array of objects with "category", "label", "value", and optional "unit" fields.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              label: { type: Type.STRING },
              value: { type: Type.STRING },
              unit: { type: Type.STRING }
            },
            required: ["category", "label", "value"]
          }
        }
      }
    });
    return JSON.parse(response.text);
  });
}

export async function generateSafetyAlerts(make: string, model: string, year: number) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.PRO,
      contents: `Identify common Technical Service Bulletins (TSBs) and Safety Recalls for a ${year} ${make} ${model}.
      Focus on the most critical or frequent issues.

      Return the data as a JSON object with two arrays: "tsbs" and "recalls".
      Each item should have:
      - id: unique string
      - title: brief description
      - description: detailed explanation
      - severity: "low" | "medium" | "high"
      - date: approximate date or "N/A"`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tsbs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  severity: { type: Type.STRING, enum: ["low", "medium", "high"] },
                  date: { type: Type.STRING }
                },
                required: ["id", "title", "description", "severity"]
              }
            },
            recalls: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  severity: { type: Type.STRING, enum: ["low", "medium", "high"] },
                  date: { type: Type.STRING }
                },
                required: ["id", "title", "description", "severity"]
              }
            }
          },
          required: ["tsbs", "recalls"]
        }
      }
    });
    return JSON.parse(response.text);
  });
}

export async function generateManualTOC(make: string, model: string, year: number) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.PRO,
      contents: `Generate a comprehensive Table of Contents for a professional repair manual for a ${year} ${make} ${model}. 
      Include all major systems (Engine, Transmission, Brakes, Suspension, Electrical, etc.).
      Return the response as a JSON array of strings representing the section titles.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });
    return JSON.parse(response.text);
  });
}

export async function generateManualSection(make: string, model: string, year: number, sectionTitle: string) {
  return withRetry(async () => {
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODELS.PRO,
      contents: `Generate the full, detailed technical repair manual content for the "${sectionTitle}" section of a ${year} ${make} ${model}. 
      Include:
      1. Component descriptions and operation
      2. Step-by-step removal and installation procedures
      3. Torque specifications and fluid capacities
      4. Wiring diagrams or connector pinouts if applicable
      5. Troubleshooting and diagnostic steps
      6. Safety warnings and special tool requirements
      
      Format the response in professional Markdown. Use tables for specifications.`,
      config: {
        systemInstruction: "You are a professional automotive technical writer. Your goal is to provide OEM-level repair information. Focus on precision, technical specs, and official procedures. Use Markdown for formatting.",
      }
    });
    return response.text;
  });
}
