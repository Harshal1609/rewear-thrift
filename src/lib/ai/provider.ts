/**
 * AI provider abstraction.
 *
 * The whole app talks to this interface, never to a vendor directly, so the
 * engine can switch between Claude / OpenAI / a local stub by changing one
 * setting. v1 ships a Claude adapter (recommended) plus a graceful "none" mode.
 */
import { db } from '@/lib/db';
import { reveal } from '@/lib/utils';
import { ClaudeProvider } from './claude';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  system?: string;
  temperature?: number;
  maxTokens?: number;
  onToken?: (t: string) => void;
  signal?: AbortSignal;
}

export interface AIProvider {
  readonly id: 'claude' | 'openai' | 'none';
  readonly label: string;
  /** Streaming chat. Resolves with the full text; streams via onToken. */
  chat(messages: ChatTurn[], opts?: ChatOptions): Promise<string>;
  /** One-shot completion, used by structured generators. */
  complete(prompt: string, opts?: ChatOptions): Promise<string>;
}

export class NoProvider implements AIProvider {
  readonly id = 'none' as const;
  readonly label = 'Not connected';
  async chat(): Promise<string> {
    throw new AINotConfiguredError();
  }
  async complete(): Promise<string> {
    throw new AINotConfiguredError();
  }
}

export class AINotConfiguredError extends Error {
  constructor() {
    super('AI is not connected. Add an API key in Settings to enable AI features.');
    this.name = 'AINotConfiguredError';
  }
}

export interface ProviderConfig {
  provider: 'claude' | 'openai' | 'none';
  apiKey?: string;
  model: string;
}

export async function getProviderConfig(): Promise<ProviderConfig> {
  const s = await db.settings.get('app');
  if (!s) return { provider: 'none', model: '' };
  return {
    provider: s.aiProvider,
    apiKey: s.apiKeyObscured ? reveal(s.apiKeyObscured) : undefined,
    model: s.aiModel,
  };
}

export async function getProvider(): Promise<AIProvider> {
  const cfg = await getProviderConfig();
  if (cfg.provider === 'claude' && cfg.apiKey) {
    return new ClaudeProvider(cfg.apiKey, cfg.model || 'claude-opus-4-8');
  }
  // OpenAI adapter can be plugged here later behind the same interface.
  return new NoProvider();
}

export async function isAIReady(): Promise<boolean> {
  const cfg = await getProviderConfig();
  return cfg.provider !== 'none' && !!cfg.apiKey;
}
