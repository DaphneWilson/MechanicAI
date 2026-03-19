import { GoogleGenAI, Type, ThinkingLevel, Modality, GenerateContentResponse } from "@google/genai";

const API_KEY = process.env.GEMINI_API_KEY || '';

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
  VIDEO: "veo-3.1-fast-generate-preview",
  LIVE: "gemini-2.5-flash-native-audio-preview-09-2025",
};

export async function chatWithPro(message: string, history: any[] = []) {
  const ai = getGeminiClient();
  const chat = ai.chats.create({
    model: MODELS.PRO,
    config: {
      systemInstruction: "You are a world-class professional mechanic assistant. You have access to service repair manuals and automotive knowledge. Provide detailed, accurate repair advice. Use technical terms but explain them if needed. Always prioritize safety.",
      thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
      tools: [{ googleSearch: {} }]
    },
    history: history.map(h => ({ role: h.role, parts: [{ text: h.content }] }))
  });

  const response = await chat.sendMessage({ message });
  return response;
}

export async function chatWithLite(message: string, history: any[] = []) {
  const ai = getGeminiClient();
  const chat = ai.chats.create({
    model: MODELS.LITE,
    config: {
      systemInstruction: "You are a fast, efficient mechanic assistant. Provide quick answers to common automotive questions.",
    },
    history: history.map(h => ({ role: h.role, parts: [{ text: h.content }] }))
  });

  const response = await chat.sendMessage({ message });
  return response;
}

export async function searchGrounding(message: string) {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: MODELS.FLASH,
    contents: message,
    config: {
      tools: [{ googleSearch: {} }],
      systemInstruction: "Search for specific automotive service repair manuals and technical data. Provide links to sources where possible."
    },
  });
  return response;
}

export async function mapsGrounding(message: string, location?: { latitude: number, longitude: number }) {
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
}

export async function generateRepairImage(prompt: string, aspectRatio: string = "1:1", imageSize: string = "1K") {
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
}

export async function generateRepairVideo(prompt: string, aspectRatio: "16:9" | "9:16" = "16:9") {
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
}

export async function textToSpeech(text: string) {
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
}

export async function analyzeRepairVideo(videoBase64: string, prompt: string) {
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
      systemInstruction: "Analyze this repair video and identify key steps, tools used, and any potential issues."
    }
  });
  return response;
}
