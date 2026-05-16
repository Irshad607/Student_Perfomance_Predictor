import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send, Bot, User, Loader2, Sparkles, X, RotateCcw,
  ChevronDown, MessageSquare, Maximize2, Minimize2
} from 'lucide-react';
import { PredictionResult } from '../../lib/types';
import { cn } from '../../lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────
interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  ts: number;
  isError?: boolean;
}

interface Props {
  students: PredictionResult[];
}

// ─── Build compact context for server ─────────────────────────────────────────
function buildContext(students: PredictionResult[]) {
  return students.map(s => ({
    register_no: s.register_no,
    risk_level: s.risk_level,
    prediction: s.prediction,
    confidence: s.confidence,
    avg_attendance: s.avg_attendance,
    avg_test_score: s.avg_test_score,
    avg_assignments: s.avg_assignments,
    trendLabel: s.trendLabel,
    multi_subject_fail: s.multi_subject_fail,
    failed_subjects: s.failed_subjects,
    primary_subject: s.primary_subject,
    subjects: s.subjects,
    reasons: s.reasons,
    interventions: s.interventions,
    skills: s.skills,
    weak_topics: s.weak_topics,
  }));
}

// Build conversation history for multi-turn context
function buildHistory(messages: Message[]) {
  return messages
    .filter(m => m.id !== 'welcome' && !m.isError)
    .slice(-10) // last 10 messages = 5 exchanges
    .map(m => ({ role: m.role as 'user' | 'assistant', text: m.text }));
}

// ─── Suggestion chips by category ─────────────────────────────────────────────
const SUGGESTION_GROUPS = [
  {
    label: 'Risk',
    chips: ['Which students are high risk?', 'Show medium risk students'],
  },
  {
    label: 'Performance',
    chips: ['Who is the best performer?', 'Which subject is most problematic?'],
  },
  {
    label: 'Attendance',
    chips: ['Show students with low attendance', 'Students below 60% attendance'],
  },
  {
    label: 'Skills',
    chips: ['Who is weak in communication?', 'Show weak presentation skills'],
  },
  {
    label: 'Overview',
    chips: ['Give a class summary', 'Show declining students'],
  },
];

// ─── Markdown-lite renderer ────────────────────────────────────────────────────
// Handles **bold**, • bullets, numbered lists, blank lines
function MdText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-[3px]">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;

        // Parse inline **bold**
        const parts = line.split(/\*\*(.*?)\*\*/g);
        const rendered = parts.map((p, j) =>
          j % 2 === 1 ? (
            <strong key={j} className="text-white font-semibold">{p}</strong>
          ) : (
            p
          )
        );

        const isBullet = /^[•\-]\s/.test(line.trimStart());
        const isNumbered = /^\d+\.\s/.test(line.trimStart());
        const isHeading = line.startsWith('**') && line.endsWith('**');

        return (
          <p
            key={i}
            className={cn(
              'text-[12px] leading-relaxed',
              isBullet && 'pl-2',
              isNumbered && 'pl-2',
              isHeading && 'text-[11px] font-bold text-slate-400 uppercase tracking-wider mt-1',
            )}
          >
            {rendered}
          </p>
        );
      })}
    </div>
  );
}

// ─── Typing indicator ─────────────────────────────────────────────────────────
function TypingIndicator() {
  return (
    <div className="flex gap-2 justify-start items-end">
      <div className="w-6 h-6 rounded-full bg-cyan-500/15 border border-cyan-500/25 flex items-center justify-center shrink-0">
        <Bot className="w-3 h-3 text-cyan-400" />
      </div>
      <div className="bg-[#0a1929] border border-[#1a3a5c] rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5">
        {[0, 1, 2].map(i => (
          <span
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Welcome message builder ──────────────────────────────────────────────────
function buildWelcomeText(count: number): string {
  if (count === 0) {
    return "Hello! I'm your **EduAlert AI Assistant**. Upload a student dataset first, then I can answer any question about their performance, risk, and interventions.";
  }
  return (
    `Hello! I'm your **EduAlert AI Assistant**. I have data on **${count} students**.\n\n` +
    `Ask me anything in natural language — I understand questions about individual students, subjects, skills, trends, and more.`
  );
}

// ─── Main ChatBot component ───────────────────────────────────────────────────
export default function ChatBot({ students }: Props) {
  const [open, setOpen]         = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [input, setInput]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);

  const [messages, setMessages] = useState<Message[]>([
    { id: 'welcome', role: 'assistant', text: buildWelcomeText(students.length), ts: Date.now() },
  ]);

  const bottomRef  = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLInputElement>(null);
  const prevCount  = useRef(students.length);

  // ── Auto-scroll ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, messages, loading]);

  // ── Focus input when opened ──────────────────────────────────────────────
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 120);
  }, [open]);

  // ── Update welcome when dataset changes ──────────────────────────────────
  useEffect(() => {
    if (prevCount.current === students.length) return;
    prevCount.current = students.length;
    setMessages(prev =>
      prev.map(m =>
        m.id === 'welcome'
          ? { ...m, text: buildWelcomeText(students.length), ts: Date.now() }
          : m
      )
    );
    setShowSuggestions(true);
  }, [students.length]);

  // ── Send message ─────────────────────────────────────────────────────────
  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setShowSuggestions(false);
    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      ts: Date.now(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          context: buildContext(students),
          history: buildHistory([...messages, userMsg]),
        }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const reply = data.reply ?? 'Sorry, I could not generate a response.';

      setMessages(prev => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: reply, ts: Date.now() },
      ]);
    } catch {
      setMessages(prev => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: 'Connection error. Please make sure the server is running.',
          ts: Date.now(),
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }, [loading, messages, students]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input); }
  };

  const clearChat = () => {
    setMessages([{ id: 'welcome', role: 'assistant', text: buildWelcomeText(students.length), ts: Date.now() }]);
    setShowSuggestions(true);
    setInput('');
  };

  const highRiskCount = students.filter(s => s.risk_level === 'High').length;

  // ── Panel dimensions ─────────────────────────────────────────────────────
  const panelW = expanded ? 520 : 390;
  const panelH = expanded ? 640 : 520;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">

      {/* ── Chat panel ─────────────────────────────────────────────────── */}
      {open && (
        <div
          className="bg-[#040c18] border border-[#1a3a5c] rounded-2xl shadow-2xl shadow-black/70 flex flex-col overflow-hidden transition-all duration-200"
          style={{ width: panelW, height: panelH }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#0d2137] bg-[#020b16] shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-cyan-500/15 rounded-xl border border-cyan-500/25 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-cyan-400" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">EduAlert AI</p>
                <p className="text-[10px] text-slate-500">
                  {students.length > 0
                    ? `${students.length} students · ${highRiskCount} high risk`
                    : 'No dataset loaded'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={clearChat}
                title="Clear conversation"
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-300 hover:bg-white/5 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setExpanded(p => !p)}
                title={expanded ? 'Shrink' : 'Expand'}
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-300 hover:bg-white/5 transition-all"
              >
                {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-slate-600 hover:text-rose-400 hover:bg-rose-500/10 transition-all"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {messages.map(msg => (
              <div
                key={msg.id}
                className={cn('flex gap-2', msg.role === 'user' ? 'justify-end' : 'justify-start')}
              >
                {msg.role === 'assistant' && (
                  <div className="w-6 h-6 rounded-full bg-cyan-500/15 border border-cyan-500/25 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-3 h-3 text-cyan-400" />
                  </div>
                )}

                <div
                  className={cn(
                    'px-3.5 py-2.5 rounded-2xl',
                    expanded ? 'max-w-[90%]' : 'max-w-[85%]',
                    msg.role === 'user'
                      ? 'bg-cyan-600 text-white rounded-tr-sm'
                      : msg.isError
                        ? 'bg-rose-500/10 border border-rose-500/25 text-rose-400 rounded-tl-sm'
                        : 'bg-[#0a1929] border border-[#1a3a5c] text-slate-300 rounded-tl-sm',
                  )}
                >
                  {msg.role === 'assistant' ? (
                    <MdText text={msg.text} />
                  ) : (
                    <p className="text-[12px] leading-relaxed">{msg.text}</p>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-3 h-3 text-white" />
                  </div>
                )}
              </div>
            ))}

            {loading && <TypingIndicator />}
            <div ref={bottomRef} />
          </div>

          {/* Suggestion chips */}
          {showSuggestions && students.length > 0 && (
            <div className="px-3 pb-2 shrink-0">
              <p className="text-[10px] text-slate-600 uppercase tracking-wider mb-1.5 px-1">Try asking</p>
              <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                {SUGGESTION_GROUPS.flatMap(g => g.chips).map(chip => (
                  <button
                    key={chip}
                    onClick={() => sendMessage(chip)}
                    disabled={loading}
                    className="text-[10px] px-2.5 py-1 bg-[#0a1929] border border-[#1a3a5c] hover:border-cyan-500/50 hover:bg-cyan-500/5 text-slate-400 hover:text-cyan-400 rounded-full transition-all disabled:opacity-40 whitespace-nowrap"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input bar */}
          <div className="px-3 pb-3 pt-2 border-t border-[#0d2137] shrink-0">
            <div className="flex gap-2 items-center bg-[#020b16] border border-[#1a3a5c] rounded-xl px-3 py-2.5 focus-within:border-cyan-500/50 transition-all">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder={students.length > 0 ? 'Ask anything about students...' : 'Upload data first...'}
                disabled={loading}
                className="flex-1 bg-transparent text-xs text-slate-300 placeholder:text-slate-700 focus:outline-none disabled:opacity-50"
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || loading}
                className="w-7 h-7 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-30 rounded-lg flex items-center justify-center transition-all shrink-0"
              >
                {loading
                  ? <Loader2 className="w-3 h-3 text-white animate-spin" />
                  : <Send className="w-3 h-3 text-white" />
                }
              </button>
            </div>
            <p className="text-[9px] text-slate-700 text-center mt-1.5">
              Powered by Gemini AI · responses based on your dataset
            </p>
          </div>
        </div>
      )}

      {/* ── FAB toggle button ────────────────────────────────────────────── */}
      <button
        onClick={() => setOpen(p => !p)}
        className={cn(
          'w-13 h-13 rounded-2xl flex items-center justify-center shadow-lg transition-all relative',
          open
            ? 'bg-slate-700 hover:bg-slate-600 shadow-black/30'
            : 'bg-cyan-600 hover:bg-cyan-500 shadow-cyan-900/40 hover:scale-105',
        )}
        style={{ width: 52, height: 52 }}
        title={open ? 'Close AI Assistant' : 'Open AI Assistant'}
      >
        {open
          ? <ChevronDown className="w-5 h-5 text-white" />
          : <MessageSquare className="w-5 h-5 text-white" />
        }
        {/* High-risk badge */}
        {!open && highRiskCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] bg-rose-500 rounded-full text-[9px] font-bold text-white flex items-center justify-center px-1">
            {highRiskCount > 99 ? '99+' : highRiskCount}
          </span>
        )}
      </button>
    </div>
  );
}
