import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Button } from "../Components";
import {
  ArrowRight,
  Bot,
  SendHorizonal,
  Sparkles,
  UserRound,
} from "lucide-react";
import { askAIStream } from "../services/ai";

const toolCards = [
  {
    title: "Generate Title",
    description:
      "Generate 10 SEO-friendly headline suggestions and apply the best one instantly.",
    badge: "AI Writer",
  },
  {
    title: "Continue Writing",
    description:
      "Continue from the current cursor position with context-aware copy.",
    badge: "Co-write",
  },
  {
    title: "Rewrite Content",
    description:
      "Rewrite selected text in professional, casual, storytelling, or technical tone.",
    badge: "Rewrite",
  },
  {
    title: "Improve Grammar",
    description:
      "Fix grammar, spelling, punctuation, flow, and readability in one pass.",
    badge: "Clean-up",
  },
  {
    title: "Expand / Shorten",
    description:
      "Expand content from 500 → 1500 words or condense long drafts into concise posts.",
    badge: "Refine",
  },
  {
    title: "AI Summary",
    description:
      "Generate TL;DR, 3-point summary, one-line summary, and key takeaways.",
    badge: "Summary",
  },
  {
    title: "Smart Tags",
    description:
      "Create tag strings from article topic input for better SEO and organization.",
    badge: "Tags",
  },
  {
    title: "SEO Assistant",
    description:
      "Auto-generate SEO title, meta description, slug, OG title, keywords, and score.",
    badge: "SEO",
  },
  {
    title: "AI Image Assistant",
    description:
      "Generate cover prompt, thumbnail prompt, alt text and caption from your article.",
    badge: "Images",
  },
  {
    title: "Translation",
    description:
      "Translate articles into English, Hindi, Marathi, Spanish, French, German, and Japanese.",
    badge: "Translate",
  },
  {
    title: "Blog Idea Generator",
    description:
      "Generate blog ideas, trending topics, series suggestions and beginner guides.",
    badge: "Ideas",
  },
  {
    title: "FAQ Generator",
    description:
      "Automatically create FAQ questions and answers from your article.",
    badge: "FAQ",
  },
  {
    title: "Social & Marketing",
    description:
      "Generate ready-to-post LinkedIn, X, Instagram, Facebook, newsletter, and YouTube copy.",
    badge: "Social",
  },
  {
    title: "Readability Checker",
    description:
      "Analyze reading level, passive voice, sentence length, paragraph size, and complexity.",
    badge: "Readability",
  },
  {
    title: "Internal Link Suggestions",
    description:
      "Scan posts and recommend related internal links for better SEO and engagement.",
    badge: "Links",
  },
  {
    title: "Citation Generator",
    description: "Create citations in APA, MLA, Chicago, and IEEE formats.",
    badge: "Sources",
  },
  {
    title: "Text-to-Speech",
    description:
      "Convert articles into natural audio for listening and accessibility.",
    badge: "Audio",
  },
  {
    title: "AI Chat Assistant",
    description:
      "Ask AI to improve paragraphs, explain code, translate, summarize, or create examples.",
    badge: "Chat",
  },
  {
    title: "Publish Assistant",
    description:
      "Run a publishing readiness check with grammar, SEO, tags, images, links, and score.",
    badge: "Publish",
  },
];

const sidebarActions = [
  "Improve paragraph",
  "Rewrite professionally",
  "Generate title",
  "Continue writing",
  "Summarize",
  "Generate tags",
  "SEO check",
  "Translate",
];

function toolPrompt(tool) {
  const prompts = {
    "Generate Title": "Generate five concise, SEO-friendly title options for this blog.",
    "Continue Writing": "Continue the blog in the same style, starting from its current ending.",
    "Rewrite Content": "Rewrite the selected text clearly while preserving its meaning.",
    "Improve Grammar": "Correct grammar, spelling, and punctuation in the selected text or blog.",
    "Expand / Shorten": "Improve the blog's clarity and concision without inventing facts.",
    "AI Summary": "Summarize this blog in three concise bullet points.",
    "Smart Tags": "Suggest relevant keywords and tags based only on the blog content.",
    "SEO Assistant": "Suggest an SEO title and meta description based on the blog content.",
    "Blog Idea Generator": "Suggest five blog ideas related to the current title and content.",
    "Improve paragraph": "Improve the selected paragraph while preserving its meaning.",
    "Rewrite professionally": "Rewrite the selected text in a professional tone.",
    "Generate title": "Generate five concise, SEO-friendly title options for this blog.",
    "Continue writing": "Continue the blog in the same style, starting from its current ending.",
    Summarize: "Summarize this blog in three concise bullet points.",
    "Generate tags": "Suggest relevant keywords and tags based only on the blog content.",
    "SEO check": "Review the blog's SEO and suggest practical improvements.",
    Translate: "Translate the selected text or blog into the language requested in the prompt.",
  };
  return prompts[tool] || `Help me with this blog: ${tool}.`;
}

const AIStudio = () => {
  const userData = useSelector((state) => state.auth?.userData);
  const navigate = useNavigate();
  const userName = userData?.name?.trim() || "User";
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTool, setActiveTool] = useState("Generate Title");
  const [title, setTitle] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [selectedText, setSelectedText] = useState("");
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      content:
        "I can help with your current title and draft. Add content to the editor or ask for a new idea.",
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const streamControllerRef = useRef(null);
  const messageEndRef = useRef(null);
  const messageIdRef = useRef(0);
  const plainDraft = draftContent.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const wordCount = plainDraft ? plainDraft.split(" ").length : 0;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 200));
  const latestResponse = [...messages].reverse().find(
    (message) => message.role === "assistant" && message.content,
  )?.content || "";

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  useEffect(
    () => () => {
      streamControllerRef.current?.abort();
    },
    [],
  );

  const handleAsk = async (promptOverride, toolTitle) => {
    const prompt = (promptOverride ?? inputValue).trim();
    if (!prompt || isLoading) return;
    if (toolTitle) setActiveTool(toolTitle);

    const assistantId = `assistant-${++messageIdRef.current}`;
    setMessages((prev) => [
      ...prev,
      { id: `user-${messageIdRef.current}`, role: "user", content: prompt },
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setInputValue("");
    setChatError("");
    setIsLoading(true);

    streamControllerRef.current?.abort();

    let streamedText = "";
    const controller = askAIStream({
      prompt,
      content: draftContent,
      title,
      selectedText,
      onMessage: (chunk) => {
        streamedText += chunk;
        setMessages((prev) => {
          return prev.map((message) =>
            message.id === assistantId
              ? { ...message, content: streamedText }
              : message,
          );
        });
      },
      onError: (err) => {
        setChatError(err.message || "AI stream failed");
        setIsLoading(false);
      },
      onDone: () => {
        setIsLoading(false);
        streamControllerRef.current = null;
      },
    });

    streamControllerRef.current = controller;
  };

  const applyResponseToContent = () => {
    if (!latestResponse) return;
    setDraftContent((current) => {
      if (selectedText && current.includes(selectedText)) {
        return current.replace(selectedText, latestResponse);
      }
      return current ? `${current}\n\n${latestResponse}` : latestResponse;
    });
    setSelectedText("");
  };

  const startPostDraft = () => {
    navigate("/add-post", { state: { title, content: draftContent } });
  };

  return (
    <div className="relative min-h-screen bg-linear-to-br from-[#FCF0F7] via-white to-[#F8F5FF] py-10 px-4 lg:px-8">
      <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top_right,rgba(251,207,232,0.35),transparent_40%)] pointer-events-none" />
      <div className="mx-auto max-w-400">
        <div className="mb-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[40px] border border-pink-100 bg-white/95 px-8 py-10 shadow-2xl">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
              {/* Left */}
              <div className="flex-1">
                <div className="inline-flex items-center gap-2 rounded-full bg-pink-100 px-4 py-2 text-sm font-semibold text-pink-600">
                  <Sparkles size={16} />
                  Welcome back, <span className="font-bold">{userName}</span>
                </div>

                <h1 className="mt-3 text-4xl font-black tracking-tight text-slate-900 sm:text-5xl">
                  Scriptora AI Workspace
                </h1>

                <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
                  Use Gemini to improve your current draft, then edit the result
                  and continue writing in the blog editor.
                </p>
                <p className="mt-5 text-sm text-slate-500">
                  AI requests are sent through the backend. Missing Gemini
                  configuration and provider errors are shown in the chat.
                </p>
              </div>

              {/* Right Card */}

              <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">Draft word count</p>
                    <h2 className="mt-1 text-4xl font-black text-slate-900">{wordCount}</h2>
                  </div>

                  <div className="rounded-2xl bg-purple-100 p-3">
                    <Bot className="text-purple-600" size={28} />
                  </div>
                </div>

                <div className="mt-6 space-y-3 text-sm text-slate-600">
                  <p>Estimated reading time: {wordCount ? `${readingMinutes} min` : "—"}</p>
                  <p>Title length: {title.length} characters</p>
                  <p>Selected text: {selectedText.length} characters</p>
                </div>
              </div>
            </div>
            <div className="mt-8 overflow-hidden rounded-4xl border border-slate-200 bg-slate-50 px-4 py-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-slate-600">
                  {wordCount} words · {wordCount ? `${readingMinutes} min estimated reading time` : "Add text to see reading time"}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-[40px] border border-pink-100 bg-white/95 px-6 py-8 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm uppercase tracking-[0.24em] text-pink-500 font-semibold">
                  AI Chat Panel
                </p>
                <h2 className="mt-2 text-2xl font-black text-slate-900">
                  Ai assistant
                </h2>
              </div>
              <button
                type="button"
                className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700"
                onClick={() => setSidebarOpen(!sidebarOpen)}
              >
                {sidebarOpen ? "Minimize" : "Open"}
              </button>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              {sidebarActions.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleAsk(toolPrompt(item), item)}
                  className="rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3 text-left text-sm font-semibold text-slate-700 transition hover:border-pink-300 hover:bg-white"
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="mt-6 rounded-[28px] border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Live chat</span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  {isLoading ? "Generating..." : "Gemini chat"}
                </span>
              </div>
              <div className="mt-3 flex h-72 flex-col gap-3 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                {messages.map((message, index) => (
                  <div
                    key={message.id || `${message.role}-${index}`}
                    className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`flex max-w-[85%] items-start gap-2 rounded-2xl px-4 py-3 ${message.role === "user" ? "bg-linear-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white" : "border border-slate-200 bg-slate-50 text-slate-700"}`}
                    >
                      <span
                        className={`mt-0.5 ${message.role === "user" ? "text-white" : "text-pink-500"}`}
                      >
                        {message.role === "user" ? (
                          <UserRound className="h-4 w-4" />
                        ) : (
                          <Bot className="h-4 w-4" />
                        )}
                      </span>
                      <p className="whitespace-pre-wrap text-sm leading-6">
                        {message.content ||
                          (isLoading && index === messages.length - 1
                            ? "Thinking..."
                            : "")}
                      </p>
                    </div>
                  </div>
                ))}
                <div ref={messageEndRef} />
              </div>

              <div className="mt-3 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <textarea
                  value={inputValue}
                  onChange={(event) => setInputValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      handleAsk();
                    }
                  }}
                  rows={2}
                  placeholder="Ask for a rewrite, summary, title, or idea..."
                  className="min-h-16 w-full resize-none border-none bg-transparent text-sm text-slate-900 outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleAsk()}
                  disabled={isLoading || !inputValue.trim()}
                  className="rounded-full bg-linear-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] p-3 text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <SendHorizonal className="h-4 w-4" />
                </button>
              </div>
              {chatError ? (
                <p className="mt-3 text-sm text-red-600">{chatError}</p>
              ) : null}
            </div>
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-[0.74fr_0.26fr]">
          <div className="space-y-6">
            <div className="rounded-[40px] border border-pink-100 bg-white/95 p-8 shadow-2xl">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm uppercase tracking-[0.24em] text-pink-500 font-semibold">
                    AI editor
                  </p>
                  <h2 className="mt-2 text-3xl font-black text-slate-900">
                    Realtime AI suggestions
                  </h2>
                </div>
                <div className="rounded-3xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                  Editable working draft
                </div>
              </div>
              <div className="mt-8 space-y-4">
                <label className="block text-sm font-semibold text-slate-700">
                  Blog title
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    maxLength={160}
                    placeholder="Add a title to give Gemini context"
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-pink-300"
                  />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                  Blog content
                  <textarea
                    value={draftContent}
                    onChange={(event) => setDraftContent(event.target.value)}
                    onSelect={(event) => {
                      const { selectionStart, selectionEnd, value } = event.currentTarget;
                      setSelectedText(value.slice(selectionStart, selectionEnd));
                    }}
                    rows={12}
                    maxLength={12000}
                    placeholder="Write or paste your draft here. Select text to target an AI rewrite."
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none focus:border-pink-300"
                  />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
                  <span>{wordCount} words · {selectedText ? "Selected text will be sent as context" : "No text selected"}</span>
                  <Button type="button" onClick={startPostDraft}>
                    Continue in editor
                  </Button>
                </div>
              </div>
              <div className="mt-8 rounded-4xl border border-slate-200 bg-slate-50 p-6 text-sm leading-7 text-slate-700">
                <div className="flex items-center gap-2 text-slate-900">
                  <Sparkles className="h-4 w-4 text-pink-500" />
                  <p className="font-semibold">Current prompt</p>
                </div>
                <div className="mt-3 rounded-3xl bg-white p-4 text-slate-800 shadow-sm min-h-20">
                  {inputValue || "Ask Scriptora AI a question to get started."}
                </div>
                <p className="mt-6 font-semibold text-slate-900">
                  Latest response
                </p>
                <div className="mt-3 rounded-3xl border border-slate-200 bg-white p-4 text-slate-700 shadow-sm min-h-30">
                  {latestResponse ? (
                    <p className="whitespace-pre-wrap">{latestResponse}</p>
                  ) : (
                    <p className="text-slate-400">
                      AI response will appear here once you ask a question.
                    </p>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={applyResponseToContent}
                    disabled={isLoading || !latestResponse}
                    className="rounded-2xl bg-linear-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Replace selection / append
                  </button>
                  <button
                    type="button"
                    onClick={() => setTitle(latestResponse.split("\n").map((line) => line.replace(/^\s*(?:[-*]|\d+[.)])\s*/, "").trim()).find(Boolean)?.slice(0, 160) || "")}
                    disabled={isLoading || !latestResponse}
                    className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
                  >
                    Use as title
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInputValue("");
                      setMessages([
                        {
                          id: "welcome",
                          role: "assistant",
                          content:
                            "I can help with your current title and draft. Add content to the editor or ask for a new idea.",
                        },
                      ]);
                      setChatError("");
                    }}
                    className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-[40px] border border-pink-100 bg-white/95 p-8 shadow-2xl">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm uppercase tracking-[0.24em] text-pink-500 font-semibold">
                    AI Actions
                  </p>
                  <h2 className="mt-2 text-3xl font-black text-slate-900">
                    One-click tools
                  </h2>
                </div>
                <Button
                  type="button"
                  className="rounded-full px-6 py-3"
                  disabled={isLoading}
                  onClick={() => handleAsk(toolPrompt(activeTool), activeTool)}
                >
                  Start with AI
                </Button>
              </div>
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {toolCards.slice(0, 6).map((tool) => (
                  <button
                    key={tool.title}
                    type="button"
                    onClick={() => handleAsk(toolPrompt(tool.title), tool.title)}
                    className="group rounded-[28px] border border-slate-200 bg-slate-50 p-6 text-left transition hover:-translate-y-1 hover:border-pink-200 hover:bg-white/95"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
                          {tool.badge}
                        </p>
                        <h3 className="mt-3 text-lg font-semibold text-slate-900">
                          {tool.title}
                        </h3>
                      </div>
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-3xl bg-[#FDF2F8] text-[#BE185D] shadow-sm">
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-4 text-sm leading-6 text-slate-600">
                      {tool.description}
                    </p>
                  </button>
                ))}
              </div>
              <div className="mt-8 rounded-[28px] border border-slate-200 bg-slate-50 p-6">
                <p className="text-sm font-semibold text-slate-900">
                  Action preview
                </p>
                <p className="mt-3 text-sm leading-7 text-slate-600">
                  {`Current action: ${activeTool}. Your title, draft, and selected text are sent as context.`}
                </p>
              </div>
            </div>
          </div>

          <aside className="space-y-6">
            <div
              className={`rounded-[40px] border border-pink-100 bg-white/95 p-6 shadow-2xl ${sidebarOpen ? "block" : "hidden"}`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.24em] text-pink-500">
                    <Bot size={18} className="text-pink-500" />
                    <span>Scriptora AI</span>
                  </p>
                  <h3 className="mt-2 text-xl font-black text-slate-900">
                    AI sidebar
                  </h3>
                </div>
                <button
                  className="rounded-full bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700"
                  onClick={() => setSidebarOpen(false)}
                >
                  Close
                </button>
              </div>
              <div className="mt-6 space-y-3">
                {sidebarActions.map((action) => (
                  <button
                    key={action}
                    type="button"
                    onClick={() => handleAsk(toolPrompt(action), action)}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm font-semibold text-slate-800 transition hover:border-pink-200 hover:bg-white"
                  >
                    {action}
                  </button>
                ))}
              </div>
              <div className="mt-6 rounded-[28px] bg-slate-50 p-4 text-sm text-slate-600">
                <div className="flex items-center justify-between text-slate-700">
                  <span>AI Chat</span>
                  <span className="text-slate-500">{isLoading ? "Generating..." : "Ready"}</span>
                </div>
                <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-3">
                  <p className="text-sm text-slate-700">
                    Add title or draft text above to give each request context.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-[40px] border border-pink-100 bg-white/95 p-6 shadow-2xl">
              <p className="text-sm uppercase tracking-[0.24em] text-pink-500 font-semibold">
                Working draft
              </p>
              <p className="mt-3 text-sm text-slate-600">
                {title || "Untitled"} · {wordCount} words
              </p>
              <Button type="button" className="mt-5 w-full" onClick={startPostDraft}>
                Continue in editor
              </Button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default AIStudio;
