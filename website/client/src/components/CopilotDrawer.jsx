import { useEffect, useRef, useState } from "react";
import { ArrowUp, Loader2, MessageSquare, X } from "lucide-react";
import { api } from "../api";

const QUICK_PROMPTS = [
  "Simulate budget $800 with offer cost $0.30",
  "Inspect customer 42",
  "Top SHAP drivers",
];

export default function CopilotDrawer() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      tool_used: "ready",
      content: "Ask me to simulate a budget, inspect a customer ID, or explain SHAP drivers.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open, loading]);

  const sendPrompt = async (text) => {
    const prompt = text.trim();
    if (!prompt || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: prompt }]);
    setLoading(true);
    try {
      const res = await api.sendChat(prompt, "default");
      setMessages((prev) => [...prev, res]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Error: ${err.message}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed right-5 bottom-5 z-40 inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#121212] px-4 py-2.5 text-xs font-medium text-white shadow-lg transition hover:border-white/40 hover:bg-[#1c1c1c]"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Ask Assistant
        </button>
      )}

      {open && (
        <div className="fixed right-5 bottom-5 z-50 flex h-[520px] w-[360px] max-w-[calc(100vw-2.5rem)] flex-col rounded-2xl border border-white/15 bg-[#0d0d0d] shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div>
              <div className="text-xs font-semibold text-white">Model Assistant</div>
              <div className="text-[11px] text-neutral-500">Connected to ML API</div>
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close Assistant"
              className="rounded-lg p-1 text-neutral-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-white text-black font-medium"
                      : "border border-white/10 bg-black text-neutral-200"
                  }`}
                >
                  {m.tool_used && m.tool_used !== "ready" && (
                    <div className="mb-1 font-mono text-[10px] text-neutral-500">
                      [{m.tool_used}]
                    </div>
                  )}
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-neutral-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Thinking...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-white/10 p-3 space-y-2">
            <div className="flex gap-1.5 overflow-x-auto">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => sendPrompt(q)}
                  className="shrink-0 rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-neutral-400 hover:border-white/30 hover:text-white"
                >
                  {q}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendPrompt(input);
              }}
              className="flex items-center rounded-full border border-white/15 bg-black p-1 pl-3.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question..."
                className="w-full bg-transparent text-xs text-white placeholder:text-neutral-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-black disabled:bg-neutral-700 disabled:text-neutral-400"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
