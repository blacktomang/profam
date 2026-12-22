import type { ImageAttachment, LlmConfig } from "./agent-types";

export const LLM_STORAGE_KEY = "profam.agent.byok.v1";

export function loadSavedLlmConfig(): LlmConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LLM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LlmConfig>;
    if (!parsed.provider || !parsed.model || !parsed.apiKey) return null;
    return {
      provider: parsed.provider,
      model: parsed.model,
      apiKey: parsed.apiKey,
    };
  } catch {
    return null;
  }
}

export function saveLlmConfig(config: LlmConfig | null) {
  if (typeof window === "undefined") return;
  try {
    if (!config || !config.apiKey.trim()) {
      window.localStorage.removeItem(LLM_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(LLM_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

function splitDataUrl(
  dataUrl: string,
): { mimeType: string; base64: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match?.[1] || !match[2]) return null;
  return { mimeType: match[1], base64: match[2] };
}

/**
 * Calls the user's chosen LLM provider directly from the browser (BYOK).
 * Profam's server never receives or stores the API key or uploaded images.
 */
export async function callByokLlm(params: {
  config: LlmConfig;
  systemPrompt: string;
  userPrompt: string;
  image?: ImageAttachment;
  temperature?: number;
}): Promise<string> {
  const { config, systemPrompt, userPrompt, image, temperature = 0.2 } = params;
  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new Error("Add an API key first or switch to deterministic mode.");
  }

  if (config.provider === "openai" || config.provider === "openrouter") {
    const endpoint =
      config.provider === "openrouter"
        ? "https://openrouter.ai/api/v1/chat/completions"
        : "https://api.openai.com/v1/chat/completions";
    const userContent: unknown = image?.dataUrl
      ? [
          { type: "text", text: userPrompt },
          { type: "image_url", image_url: { url: image.dataUrl } },
        ]
      : userPrompt;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    };
    if (config.provider === "openrouter" && typeof window !== "undefined") {
      headers["HTTP-Referer"] = window.location.origin;
      headers["X-Title"] = "Profam Weekly Meeting Copilot";
    }
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: config.model,
        temperature,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
      }),
    });
    if (!response.ok) {
      throw new Error(`Provider returned HTTP ${response.status}.`);
    }
    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("Provider returned an empty response.");
    return text;
  }

  if (config.provider === "anthropic") {
    const imageParts = image?.dataUrl ? splitDataUrl(image.dataUrl) : null;
    const content: unknown[] = [];
    if (imageParts) {
      content.push({
        type: "image",
        source: {
          type: "base64",
          media_type: imageParts.mimeType,
          data: imageParts.base64,
        },
      });
    }
    content.push({ type: "text", text: userPrompt });
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 1024,
        temperature,
        system: systemPrompt,
        messages: [{ role: "user", content }],
      }),
    });
    if (!response.ok) {
      throw new Error(`Anthropic returned HTTP ${response.status}.`);
    }
    const data = (await response.json()) as {
      content?: { type: string; text?: string }[];
    };
    const text = data.content
      ?.filter((part) => part.type === "text" && part.text)
      .map((part) => part.text)
      .join("\n")
      .trim();
    if (!text) throw new Error("Anthropic returned an empty response.");
    return text;
  }

  // Google Gemini REST API
  const imageParts = image?.dataUrl ? splitDataUrl(image.dataUrl) : null;
  const parts: unknown[] = [{ text: userPrompt }];
  if (imageParts) {
    parts.push({
      inline_data: {
        mime_type: imageParts.mimeType,
        data: imageParts.base64,
      },
    });
  }
  const modelId = encodeURIComponent(config.model);
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts }],
        generationConfig: { temperature },
      }),
    },
  );
  if (!response.ok) {
    throw new Error(`Gemini returned HTTP ${response.status}.`);
  }
  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("\n")
    .trim();
  if (!text) throw new Error("Gemini returned an empty response.");
  return text;
}
