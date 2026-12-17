import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Send, Trash2, Bot, User, FileText } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { fetchDocumentText } from '../../services/datasetService';
import { sendChatMessage, type ChatMessage } from '../../services/chatService';
import type { InputVariant } from '../../types';

interface ChatDrawerProps {
  open: boolean;
  onClose: () => void;
}

const STARTER_PROMPTS = [
  'Summarize this document in 2 sentences.',
  'Which metadata fields are present or missing?',
  'List any distractor names or dates in the body.',
];

export const ChatDrawer: React.FC<ChatDrawerProps> = ({ open, onClose }) => {
  const { records, providerConfig } = useAppContext();

  const [selectedDocId, setSelectedDocId] = useState<string>('none');
  const [variant, setVariant] = useState<InputVariant>('cleaned');
  const [docText, setDocText] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const selectedDoc = useMemo(
    () => records.find((r) => r.document_id === selectedDocId) ?? null,
    [records, selectedDocId]
  );

  useEffect(() => {
    if (!selectedDoc) {
      setDocText('');
      return;
    }
    let active = true;
    fetchDocumentText(selectedDoc, variant)
      .then((txt) => {
        if (active) setDocText(txt);
      })
      .catch(() => {
        if (active) setDocText('');
      });
    return () => {
      active = false;
    };
  }, [selectedDoc, variant]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  if (!open) return null;

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!promptText) setInput('');
    setError(null);
    setSending(true);

    try {
      const reply = await sendChatMessage({
        messages: nextMessages,
        documentContext: selectedDoc
          ? { documentId: selectedDoc.document_id, variant, text: docText }
          : null,
        providerConfig,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          role: 'assistant',
          content: reply,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chat request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#22252C] bg-[#0E1014] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#22252C] px-4 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#F3F4F6]">METAINTEL Assistant</div>
              <div className="text-[10px] text-[#6B7280]">
                {providerConfig.enabled && providerConfig.providerId !== 'demo-heuristic'
                  ? providerConfig.modelName
                  : 'Demo Mode (Connect key in Settings)'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                onClick={() => setMessages([])}
                title="Clear chat"
                className="rounded p-1.5 text-[#9CA3AF] hover:bg-[#1A1D24] hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close assistant"
              className="rounded p-1.5 text-[#9CA3AF] hover:bg-[#1A1D24] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Document Context Selector */}
        <div className="border-b border-[#22252C] bg-[#121418] px-4 py-2.5 space-y-2">
          <div className="flex items-center gap-2 text-[11px] text-[#9CA3AF]">
            <FileText className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
            <span>Document Context:</span>
            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="flex-1 rounded border border-[#22252C] bg-[#0B0C0E] px-2 py-1 font-mono text-[11px] text-[#F3F4F6] focus:border-indigo-500 focus:outline-none"
            >
              <option value="none">None (General Q&amp;A)</option>
              {records.slice(0, 200).map((r) => (
                <option key={r.document_id} value={r.document_id}>
                  {r.document_id} ({r.split})
                </option>
              ))}
            </select>
            {selectedDoc && (
              <button
                onClick={() => setVariant((v) => (v === 'cleaned' ? 'raw' : 'cleaned'))}
                className="rounded border border-[#22252C] bg-[#0B0C0E] px-2 py-1 text-[10px] uppercase text-indigo-300 hover:border-indigo-500/40"
              >
                {variant}
              </button>
            )}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="space-y-3 pt-4">
              <div className="text-xs text-[#9CA3AF]">
                Ask anything about METAINTEL, or attach a document above to inspect metadata,
                distractors, or missing fields.
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STARTER_PROMPTS.map((p) => (
                  <button
                    key={p}
                    onClick={() => handleSend(p)}
                    className="rounded-md border border-[#22252C] bg-[#14161B] px-2.5 py-1.5 text-left text-[11px] text-[#D1D5DB] hover:border-indigo-500/40 hover:text-white"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-400">
                    <Bot className="h-3.5 w-3.5" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-lg px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-[#22252C] bg-[#14161B] text-[#E5E7EB]'
                  }`}
                >
                  {m.content}
                </div>
                {m.role === 'user' && (
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1E2128] text-[#9CA3AF]">
                    <User className="h-3.5 w-3.5" />
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
              <Bot className="h-3.5 w-3.5 text-indigo-400 animate-pulse" />
              Thinking…
            </div>
          )}

          {error && (
            <div className="rounded-md border border-red-500/30 bg-red-500/10 p-2.5 text-[11px] text-red-300">
              {error}
            </div>
          )}

          <div ref={listEndRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="border-t border-[#22252C] bg-[#0B0C0E] p-3 flex items-end gap-2"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={2}
            placeholder="Ask a question… (Enter to send)"
            className="flex-1 resize-none rounded-md border border-[#22252C] bg-[#121418] px-3 py-2 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </aside>
    </div>
  );
};
