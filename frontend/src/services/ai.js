import { API_BASE_URL } from "./api";

async function getErrorMessage(response, fallback) {
  const text = await response.text();
  if (!text) return fallback;

  try {
    const data = JSON.parse(text);
    return data.error || data.message || fallback;
  } catch {
    return text;
  }
}

function deliverStreamData(line, onMessage) {
  const data = line.replace(/^data:\s*/i, "").trim();
  if (!data || data === "[DONE]") return;

  let parsed;
  try {
    parsed = JSON.parse(data);
  } catch {
    parsed = null;
  }

  if (parsed && typeof parsed === "object" && typeof parsed.error === "string") {
    throw new Error(parsed.error);
  }

  const text = typeof parsed === "string" ? parsed : data;
  if (text && onMessage) onMessage(text);
}

export async function askAI({ prompt, content = "", title = "", selectedText = "" }) {
  const response = await fetch(`${API_BASE_URL}/api/ai/chat`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt, content, title, selectedText }),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "AI service request failed"));
  }

  return response.json();
}

export function askAIStream({ prompt, content = "", title = "", selectedText = "", onMessage, onError, onDone }) {
  const controller = new AbortController();

  fetch(`${API_BASE_URL}/api/ai/chat?stream=true`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, content, title, selectedText }),
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(await getErrorMessage(res, "AI stream request failed"));
      }

      if (!res.body) {
        throw new Error("Streaming response body is unavailable");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          buffer += chunk;

          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || "";

          for (const line of lines) {
            deliverStreamData(line, onMessage);
          }
        }
      }

      buffer += decoder.decode();
      if (buffer.trim()) deliverStreamData(buffer, onMessage);

      if (onDone) onDone();
    })
    .catch((err) => {
      if (err.name === "AbortError") return;
      if (onError) onError(err);
    });

  return controller;
}
