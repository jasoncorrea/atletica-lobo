import { GoogleGenAI, Type } from "@google/genai";

export interface ExtractedDeclaration {
  nome_completo: string;
  curso: string;
  documento: string;
  data_emissao: string;
}

const MAX_TEXT_LENGTH = 200_000;
const MAX_IMAGES = 10;

function getGeminiClient(): GoogleGenAI {
  const rawKey = process.env.GEMINI_API_KEY;

  if (!rawKey) {
    throw new Error(
      "Chave da IA não encontrada. Verifique se a GEMINI_API_KEY está configurada."
    );
  }

  const apiKey = rawKey.trim().replace(/^["']|["']$/g, "");

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

export async function extractDeclarationInfo(
  text?: string,
  images?: string[]
): Promise<ExtractedDeclaration> {
  const safeText =
    typeof text === "string" ? text.trim().slice(0, MAX_TEXT_LENGTH) : "";
  const safeImages = Array.isArray(images)
    ? images
        .filter((img): img is string => typeof img === "string" && img.length > 0)
        .slice(0, MAX_IMAGES)
    : [];

  if (!safeText && safeImages.length === 0) {
    throw new Error("Conteúdo não fornecido");
  }

  const ai = getGeminiClient();

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    {
      text: `Analise as imagens ou texto da declaração acadêmica e extraia as seguintes informações:
nome_completo, curso, documento, data_emissao.
Se não encontrar algum dado, use "Não identificado".`,
    },
  ];

  if (safeText) {
    parts.push({ text: `Texto extraído:\n---\n${safeText}\n---` });
  }

  for (const imgBase64 of safeImages) {
    parts.push({
      inlineData: {
        mimeType: "image/jpeg",
        data: imgBase64,
      },
    });
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ parts }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            nome_completo: { type: Type.STRING },
            curso: { type: Type.STRING },
            documento: { type: Type.STRING },
            data_emissao: { type: Type.STRING },
          },
          required: ["nome_completo", "curso", "documento", "data_emissao"],
        },
      },
    });

    const jsonStr = response.text?.trim() || "{}";
    const parsed = JSON.parse(jsonStr) as Partial<ExtractedDeclaration>;

    return {
      nome_completo: parsed.nome_completo || "Não identificado",
      curso: parsed.curso || "Não identificado",
      documento: parsed.documento || "Não identificado",
      data_emissao: parsed.data_emissao || "Não identificado",
    };
  } catch (error) {
    console.error("Error extracting info with Gemini:", error);
    throw error;
  }
}
