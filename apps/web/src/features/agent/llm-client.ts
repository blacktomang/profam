import {
  llmConfigSchema,
  providerBaseUrls,
  providerLabels,
  type ImageAttachment,
  type LlmConfig,
} from "./agent-types";

export const LLM_STORAGE_KEY = "profam.agent.byok.v1";

function trimTrailingSlash(url: string) {
  return url.trim().replace(/\/+$/, "");
}

function baseUrlFor(config: LlmConfig) {
  const supplied = config.baseUrl?.trim();
  const base = trimTrailingSlash(supplied || providerBaseUrls[config.provider]);
  if (!base) {
    throw new Error("Enter a base URL for the custom provider.");
  }
  return base;
}

function chatCompletionsUrl(base: string) {
  return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
}

function anthropicMessagesUrl(base: string) {
  if (/\/v1\/messages$/i.test(base) || /\/messages$/i.test(base)) return base;
  return /\/v1$/i.test(base) ? `${base}/messages` : `${base}/v1/messages`;
}

function anthropicModelsUrl(base: string) {
  if (/\/v1\/models$/i.test(base) || /\/models$/i.test(base)) return base;
  return /\/v1$/i.test(base) ? `${base}/models` : `${base}/v1/models`;
}

function geminiV1BetaUrl(base: string) {
  return /\/v1beta$/i.test(base) ? base : `${base}/v1beta`;
}

export function loadSavedLlmConfig(): LlmConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LLM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = llmConfigSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || !parsed.data.apiKey) return null;
    return {
      ...parsed.data,
      baseUrl: parsed.data.baseUrl?.trim() || undefined,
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
    const normalized: LlmConfig = {
      provider: config.provider,
      model: config.model.trim(),
      apiKey: config.apiKey.trim(),
      baseUrl: config.baseUrl?.trim() || undefined,
    };
    window.localStorage.setItem(LLM_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

/**
 * Fetches the model list from the selected provider using the visitor's key.
 * Calls the provider directly from the browser; requests only the model list.
 */
export async function fetchProviderModels(
  config: LlmConfig,
): Promise<string[]> {
  const apiKey = config.apiKey.trim();
  if (!apiKey) throw new Error("Add an API key first to load models.");
  const base = baseUrlFor(config);
  const provider = config.provider;
  const browserHeaders: Record<string, string> =
    typeof window !== "undefined"
      ? {
          "HTTP-Referer": window.location.origin,
          "X-Title": "Profam Weekly Meeting Copilot",
        }
      : {};

  if (
    provider === "openai" ||
    provider === "openrouter" ||
    provider === "custom"
  ) {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
    };
    if (provider === "openrouter") {
      Object.assign(headers, browserHeaders);
    }
    const response = await fetch(`${base}/models`, { headers });
    if (!response.ok) {
      throw new Error(
        `${providerLabels[provider]} model list returned HTTP ${response.status}.`,
      );
    }
    const data = (await response.json()) as { data?: { id?: string }[] };
    return uniqueSorted(
      (data.data ?? []).map((item) => item.id?.trim() ?? "").filter(Boolean),
    );
  }

  if (provider === "anthropic") {
    const response = await fetch(anthropicModelsUrl(base), {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
    });
    if (!response.ok) {
      throw new Error(`Anthropic model list returned HTTP ${response.status}.`);
    }
    const data = (await response.json()) as { data?: { id?: string }[] };
    return uniqueSorted(
      (data.data ?? []).map((item) => item.id?.trim() ?? "").filter(Boolean),
    );
  }

  const response = await fetch(`${geminiV1BetaUrl(base)}/models`, {
    headers: { "x-goog-api-key": apiKey },
  });
  if (!response.ok) {
    throw new Error(`Gemini model list returned HTTP ${response.status}.`);
  }
  const data = (await response.json()) as {
    models?: { name?: string; supportedGenerationMethods?: string[] }[];
  };
  return uniqueSorted(
    (data.models ?? [])
      .filter(
        (model) =>
          !model.supportedGenerationMethods ||
          model.supportedGenerationMethods.includes("generateContent"),
      )
      .map((model) => model.name?.replace(/^models\//, "").trim() ?? "")
      .filter(Boolean),
  );
}

function uniqueSorted(values: string[]) {
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b));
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
  const model = config.model.trim();
  if (!model) {
    throw new Error("Enter a model name in the LLM settings first.");
  }

  if (
    config.provider === "openai" ||
    config.provider === "openrouter" ||
    config.provider === "custom"
  ) {
    const endpoint = chatCompletionsUrl(baseUrlFor(config));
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
        model,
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
    const response = await fetch(anthropicMessagesUrl(baseUrlFor(config)), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model,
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
  const modelId = encodeURIComponent(model);
  const response = await fetch(
    `${geminiV1BetaUrl(baseUrlFor(config))}/models/${modelId}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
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
