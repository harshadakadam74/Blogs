const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const apiBaseUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`;

const SYSTEM_INSTRUCTION = `
You are Scriptora AI, an intelligent writing assistant.

Help users write and improve blogs, correct grammar, rewrite content, summarize,
generate SEO titles, descriptions, and keywords, suggest blog ideas and titles,
write social captions, translate, and continue incomplete writing. Preserve
meaning when rewriting, avoid inventing facts or references, and use readable
Markdown and the user's requested language.
`;

const MAX_LENGTHS = {
  prompt: 3000,
  title: 500,
  content: 12000,
  selectedText: 5000,
};

function getText(value, maxLength) {
  return typeof value === "string" ? value.slice(0, maxLength) : "";
}

function buildUserInput({ prompt, content, title, selectedText }) {
  return [
    title && `BLOG TITLE:\n${title}`,
    content && `BLOG CONTENT:\n${content}`,
    selectedText && `SELECTED TEXT:\n${selectedText}`,
    `USER REQUEST:\n${prompt}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function getRequestBody(userInput) {
  return {
    systemInstruction: {
      parts: [{ text: SYSTEM_INSTRUCTION }],
    },
    contents: [{ role: "user", parts: [{ text: userInput }] }],
    generationConfig: {
      maxOutputTokens: 2048,
      temperature: 0.7,
    },
  };
}

function getAnswer(data) {
  return (
    data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("") || ""
  );
}

async function getApiError(response) {
  const responseText = await response.text();
  try {
    const data = JSON.parse(responseText);
    return data?.error?.message || "Gemini request failed";
  } catch {
    return "Gemini request failed";
  }
}

async function generateAnswer(userInput, signal) {
  const response = await fetch(`${apiBaseUrl}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(getRequestBody(userInput)),
    signal,
  });

  if (!response.ok) {
    const error = new Error(await getApiError(response));
    error.status = response.status;
    throw error;
  }

  return getAnswer(await response.json());
}

function readEventData(event) {
  return event
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart())
    .join("\n");
}

async function* readServerSentEvents(stream) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop() || "";

      for (const event of events) {
        const data = readEventData(event);
        if (data) yield data;
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      const data = readEventData(buffer);
      if (data) yield data;
    }
  } finally {
    reader.releaseLock();
  }
}

async function streamAnswer(userInput, signal, onText) {
  const response = await fetch(`${apiBaseUrl}:streamGenerateContent?alt=sse`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(getRequestBody(userInput)),
    signal,
  });

  if (!response.ok) {
    const error = new Error(await getApiError(response));
    error.status = response.status;
    throw error;
  }
  if (!response.body) {
    throw new Error("Gemini did not return a streaming response.");
  }

  for await (const eventData of readServerSentEvents(response.body)) {
    if (eventData === "[DONE]") break;

    let data;
    try {
      data = JSON.parse(eventData);
    } catch {
      throw new Error("Gemini returned an invalid streaming response.");
    }

    if (data?.error?.message) {
      throw new Error(data.error.message);
    }

    const text = getAnswer(data);
    if (text) onText(text);
  }
}

export async function chat(req, res) {
  const { prompt, content, title, selectedText } = req.body || {};
  const cleanedPrompt = getText(prompt, MAX_LENGTHS.prompt).trim();

  if (!cleanedPrompt) {
    return res.status(400).json({ error: "Prompt is required." });
  }
  if (!apiKey) {
    return res.status(503).json({
      error: "Gemini API key is missing. Add GEMINI_API_KEY to scriptora-ai-server/.env",
    });
  }

  const userInput = buildUserInput({
    prompt: cleanedPrompt,
    content: getText(content, MAX_LENGTHS.content),
    title: getText(title, MAX_LENGTHS.title),
    selectedText: getText(selectedText, MAX_LENGTHS.selectedText),
  });
  const shouldStream = req.query.stream === "true";
  const controller = new AbortController();
  let clientDisconnected = false;
  const timeout = setTimeout(() => controller.abort(), 60_000);

  if (shouldStream) {
    res.on("close", () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        controller.abort();
      }
    });
  }

  try {
    if (!shouldStream) {
      const answer = await generateAnswer(userInput, controller.signal);
      return res.json({ answer });
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    await streamAnswer(userInput, controller.signal, (text) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(text)}\n\n`);
      }
    });

    if (!res.writableEnded) {
      res.write("data: [DONE]\n\n");
      res.end();
    }
  } catch (error) {
    if (clientDisconnected || res.destroyed) return;
    if (error.name === "AbortError") {
      error.message = "Gemini request timed out. Please try again.";
      error.status = 504;
    }

    console.error("AI chat error:", error);
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
      return res.end();
    }

    return res.status(error.status || 502).json({
      error: error.message || "AI request failed. Please try again.",
    });
  } finally {
    clearTimeout(timeout);
  }
}
