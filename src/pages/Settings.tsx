import React, { useState } from 'react';
import { Save, Check } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import type { ProviderId } from '../types';

export const Settings: React.FC = () => {
  const { providerConfig, setProviderConfig } = useAppContext();
  const [draft, setDraft] = useState(providerConfig);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setProviderConfig(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">Settings</h1>
        <p className="text-xs text-[#9CA3AF]">
          Configure an optional external AI provider adapter. By default, METAINTEL runs in local
          Demonstration Mode with zero external API calls.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-lg border border-[#22252C] bg-[#121418] p-5 space-y-4 text-xs"
      >
        <div>
          <label className="block font-medium text-[#D1D5DB]">Extraction Provider</label>
          <select
            value={draft.providerId}
            onChange={(e) => {
              const id = e.target.value as ProviderId;
              setDraft({
                ...draft,
                providerId: id,
                enabled: id !== 'demo-heuristic',
                modelName:
                  id === 'demo-heuristic'
                    ? 'Local Heuristic Demonstrator'
                    : id === 'gemini'
                    ? 'gemini-3.8-flash'
                    : 'gpt-4o-mini',
              });
            }}
            className="mt-1.5 w-full rounded-md border border-[#22252C] bg-[#0B0C0E] px-3 py-2 text-[#F3F4F6]"
          >
            <option value="demo-heuristic">Local Heuristic Demonstrator (Offline / No API)</option>
            <option value="openai-compatible">OpenAI-Compatible API (OpenAI, Ollama, OpenRouter)</option>
            <option value="gemini">Google Gemini API</option>
          </select>
        </div>

        {draft.providerId !== 'demo-heuristic' && (
          <>
            <div>
              <label className="block font-medium text-[#D1D5DB]">Model Name</label>
              <input
                type="text"
                value={draft.modelName}
                onChange={(e) => setDraft({ ...draft, modelName: e.target.value })}
                className="mt-1.5 w-full rounded-md border border-[#22252C] bg-[#0B0C0E] px-3 py-2 font-mono text-[#F3F4F6]"
              />
            </div>

            {draft.providerId === 'openai-compatible' && (
              <div>
                <label className="block font-medium text-[#D1D5DB]">Base URL</label>
                <input
                  type="text"
                  value={draft.baseUrl}
                  onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                  className="mt-1.5 w-full rounded-md border border-[#22252C] bg-[#0B0C0E] px-3 py-2 font-mono text-[#F3F4F6]"
                />
              </div>
            )}

            <div>
              <label className="block font-medium text-[#D1D5DB]">API Key (stored locally in browser)</label>
              <input
                type="password"
                value={draft.apiKey}
                onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                placeholder="Enter API key…"
                className="mt-1.5 w-full rounded-md border border-[#22252C] bg-[#0B0C0E] px-3 py-2 font-mono text-[#F3F4F6]"
              />
            </div>

            <label className="flex items-center gap-2 text-[#D1D5DB]">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                className="rounded border-[#22252C]"
              />
              Enable external API requests for Metadata Extraction
            </label>
          </>
        )}

        <div className="pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500"
          >
            {saved ? (
              <>
                <Check className="h-3.5 w-3.5" /> Saved
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" /> Save Settings
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
