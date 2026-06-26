import type { AIProvider, ChatOptions, ChatTurn } from './provider';

/**
 * Claude (Anthropic) adapter — direct browser calls.
 *
 * The key is supplied by the user and stored locally; it is sent only to
 * Anthropic's API. `anthropic-dangerous-direct-browser-access` enables the
 * browser CORS path so no backend is required (true to the local-first design).
 */
const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';

export class ClaudeProvider implements AIProvider {
  readonly id = 'claude' as const;
  readonly label = 'Claude';

  constructor(
    private apiKey: string,
    private model: string,
  ) {}

  async chat(messages: ChatTurn[], opts: ChatOptions = {}): Promise<string> {
    const body = {
      model: this.model,
      max_tokens: opts.maxTokens ?? 1400,
      temperature: opts.temperature ?? 0.4,
      system: opts.system,
      stream: true,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    };

    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': API_VERSION,
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify(body),
      signal: opts.signal,
    });

    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => '');
      throw new Error(humanError(res.status, text));
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let full = '';
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const evt = JSON.parse(payload);
          if (evt.type === 'content_block_delta' && evt.delta?.type === 'text_delta') {
            full += evt.delta.text;
            opts.onToken?.(evt.delta.text);
          }
        } catch {
          /* ignore partial frames */
        }
      }
    }
    return full;
  }

  async complete(prompt: string, opts: ChatOptions = {}): Promise<string> {
    return this.chat([{ role: 'user', content: prompt }], { ...opts, temperature: opts.temperature ?? 0.3 });
  }
}

function humanError(status: number, body: string): string {
  if (status === 401) return 'Your API key was rejected. Check it in Settings.';
  if (status === 429) return 'Rate limit reached. Wait a moment and try again.';
  if (status === 529 || status === 503) return 'The AI service is briefly overloaded. Try again shortly.';
  if (status === 400 && body.includes('model')) return 'That model name is not available for your key. Pick another in Settings.';
  return `AI request failed (${status}). ${body.slice(0, 140)}`;
}
