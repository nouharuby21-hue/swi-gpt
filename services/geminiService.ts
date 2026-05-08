
import { GoogleGenAI } from "@google/genai";

const GEMINI_KEYS = [
  process.env.GEMINI_API_KEY,
  process.env.GEMINI_API_KEY_2,
  process.env.GEMINI_API_KEY_3,
  process.env.GOOGLE_API_KEY_4
].filter(Boolean) as string[];

const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY;

export const sendMessageWithRotation = async (message: string, systemInstruction: string) => {
  // Try Gemini keys first
  for (const key of GEMINI_KEYS) {
    try {
      const ai = new GoogleGenAI({ apiKey: key });
      const response = await ai.models.generateContent({
        model: "gemini-flash-latest",
        contents: message,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.9
        }
      });
      
      const text = response.text;
      if (text) return text;
    } catch (error: any) {
      console.error(`Gemini key failed: ${key.substring(0, 8)}...`, error);
      // Continue to next key on any failure (rate limit, etc.)
      continue;
    }
  }

  // Fallback to OpenRouter
  if (OPENROUTER_KEY) {
    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENROUTER_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": window.location.origin,
          "X-Title": "Spicy Stories",
        },
        body: JSON.stringify({
          model: "google/gemini-2.0-flash-exp:free",
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: message }
          ]
        })
      });
      const data = await response.json();
      if (data.choices && data.choices[0]?.message?.content) {
        return data.choices[0].message.content;
      }
    } catch (error) {
      console.error("OpenRouter fallback failed", error);
    }
  }

  throw new Error("All AI services failed or returned empty response");
};

// Keep for backward compatibility if needed, but we'll update the caller
export const getGeminiClient = () => {
  return new GoogleGenAI({ apiKey: GEMINI_KEYS[0] || '' });
};
