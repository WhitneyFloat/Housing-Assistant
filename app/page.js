"use client";

import { useState, useRef, useEffect } from "react";

export default function HousingAssistPage() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hi — I'm Housing Assist. Ask me about on-site availability, pricing, or off-site fallback options at any facility.",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, isLoading]);

  async function handleSend() {
    const text = input.trim();
    if (!text || isLoading) return;

    const nextMessages = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { role: "error", content: data.error || "Something went wrong." },
        ]);
      } else {
        setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "error", content: "Couldn't reach the server. Try again." },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter") handleSend();
  }

  return (
    <div className="ha-stage" style={{ "--beam-angle": 0 }}>
      <div className="ha-gradient" />

      <div className="ha-card">
        <div className="ha-beam-glow" />
        <div className="ha-beam-sharp" />
        <div className="ha-inner">
          <div className="ha-bleed" />

          <div className="ha-header">
            <span className="ha-header-dot" />
            <div className="ha-header-text">
              <h1>Housing Assist</h1>
              <p>Live facility housing lookup</p>
            </div>
          </div>

          <div className="ha-messages">
            {messages.map((m, i) => (
              <div key={i} className={`ha-msg ${m.role === "user" ? "user" : m.role === "error" ? "error" : "ai"}`}>
                {m.content}
              </div>
            ))}
            {isLoading && (
              <div className="ha-typing">
                <span />
                <span />
                <span />
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="ha-input-row">
            <input
              type="text"
              placeholder="Ask about a facility..."
              value={input}
              disabled={isLoading}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <div
              className="ha-send-btn"
              onClick={handleSend}
              style={{ pointerEvents: isLoading ? "none" : "auto" }}
              role="button"
              aria-disabled={isLoading}
            >
              <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
