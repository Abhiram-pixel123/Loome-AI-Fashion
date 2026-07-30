import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { askCopilot, type CopilotAudience } from "@/lib/copilot.functions";
import { Sparkles, X, Send, Loader2 } from "lucide-react";

type Msg = { role: "user" | "assistant"; content: string };

const GREETING: Record<CopilotAudience, string> = {
  customer:
    "I'm the Loome Copilot. Ask me for outfit ideas, fabric explanations, size guidance, a designer match, or help with an order.",
  seller:
    "I'm the Loome Copilot for makers. Ask me for product copy, pricing guidance, trend outlooks, or a marketing plan for your atelier.",
  admin:
    "Operator copilot ready. Ask for a platform summary, risk signals, growth opportunities, or a management playbook.",
};

const PROMPTS: Record<CopilotAudience, string[]> = {
  customer: ["What should I wear to an autumn wedding?", "Explain the difference between linen and ramie", "Which designer suits minimal tailoring?"],
  seller: ["Write a description for a hand-stitched linen shirt", "How should I price a bespoke blazer?", "What should I make for next season?"],
  admin: ["Summarise marketplace performance", "What risk signals should I watch?", "Where is the biggest growth opportunity?"],
};

export function LoomeCopilot() {
  const [open, setOpen] = useState(false);
  const [audience, setAudience] = useState<CopilotAudience>("customer");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let active = true;
    async function detect() {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (!user) return;
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
      if (!active || !roles) return;
      const list = roles.map((r) => r.role as string);
      if (list.includes("admin")) setAudience("admin");
      else if (list.includes("seller")) setAudience("seller");
    }
    detect();
    return () => {
      active = false;
    };
  }, []);

  const ask = useServerFn(askCopilot);
  const send = useMutation({
    mutationFn: (next: Msg[]) => ask({ data: { audience, messages: next } }),
    onSuccess: (res) => setMessages((m) => [...m, { role: "assistant", content: res.reply }]),
    onError: (e: Error) => setMessages((m) => [...m, { role: "assistant", content: e.message }]),
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, send.isPending]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open, send.isPending]);

  function submit(text: string) {
    const value = text.trim();
    if (!value || send.isPending) return;
    const next: Msg[] = [...messages, { role: "user", content: value }];
    setMessages(next);
    setInput("");
    send.mutate(next.slice(-20));
  }

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close Loome Copilot" : "Open Loome Copilot"}
        className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm text-cream shadow-lg transition hover:bg-ink/90"
      >
        {open ? <X className="h-4 w-4" /> : <Sparkles className="h-4 w-4 text-accent" />}
        <span className="hidden sm:inline">{open ? "Close" : "Copilot"}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Loome AI Copilot"
          className="fixed bottom-24 right-4 z-50 flex h-[min(34rem,75vh)] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        >
          <div className="border-b border-border/70 px-4 py-3">
            <p className="eyebrow text-accent">Loome AI Copilot</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {audience === "admin" ? "Operator mode" : audience === "seller" ? "Maker mode" : "Shopper mode"}
            </p>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 && (
              <div className="space-y-3">
                <p className="text-sm text-foreground/80">{GREETING[audience]}</p>
                <div className="flex flex-wrap gap-2">
                  {PROMPTS[audience].map((p) => (
                    <button
                      key={p}
                      onClick={() => submit(p)}
                      className="rounded-full border border-border px-3 py-1 text-left text-xs text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={
                  m.role === "user"
                    ? "ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-ink px-3.5 py-2 text-sm text-cream"
                    : "w-fit max-w-[90%] whitespace-pre-line rounded-2xl rounded-bl-sm bg-secondary px-3.5 py-2 text-sm text-foreground"
                }
              >
                {m.content}
              </div>
            ))}
            {send.isPending && (
              <div className="inline-flex items-center gap-2 rounded-2xl bg-secondary px-3.5 py-2 text-sm text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(input);
            }}
            className="flex items-end gap-2 border-t border-border/70 p-3"
          >
            <textarea
              ref={inputRef}
              value={input}
              rows={1}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit(input);
                }
              }}
              placeholder="Ask the copilot…"
              aria-label="Message the Loome Copilot"
              className="max-h-24 flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={!input.trim() || send.isPending}
              aria-label="Send"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
