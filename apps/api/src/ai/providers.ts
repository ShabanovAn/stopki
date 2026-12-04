import { Inject, Injectable } from '@nestjs/common';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import type { LlmProvider, LlmRequest, LlmResponse } from './provider.types';

interface ChatCompletionResponse {
  choices?: Array<{
    message?: { content?: string; reasoning_content?: string };
    finish_reason?: string;
  }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

/** Любой OpenAI-совместимый эндпоинт: OpenAI, LM Studio, Ollama, vLLM. */
@Injectable()
export class OpenAiProvider implements LlmProvider {
  readonly name = 'openai';
  readonly model: string;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.model = env.AI_MODEL;
  }

  async complete(request: LlmRequest): Promise<LlmResponse> {
    const response = await fetch(`${this.env.AI_BASE_URL.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.env.AI_API_KEY ?? ''}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: request.messages,
        temperature: request.temperature ?? 0.4,
        max_tokens: request.maxTokens ?? this.env.AI_MAX_OUTPUT_TOKENS,
      }),
      signal: AbortSignal.timeout(this.env.AI_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`AI-провайдер ответил HTTP ${response.status}`);
    }

    const data = (await response.json()) as ChatCompletionResponse;
    const content = data.choices?.[0]?.message?.content;

    if (typeof content !== 'string' || content.trim().length === 0) {
      const finish = data.choices?.[0]?.finish_reason ?? 'unknown';
      const hasReasoning = Boolean(data.choices?.[0]?.message?.reasoning_content);
      throw new Error(
        `AI-провайдер вернул пустой ответ (finish=${finish}, reasoning=${hasReasoning})`,
      );
    }

    return {
      content,
      provider: this.name,
      model: this.model,
      promptTokens: data.usage?.prompt_tokens,
      completionTokens: data.usage?.completion_tokens,
    };
  }
}

/**
 * Детерминированная заглушка для локальной разработки и тестов.
 * В production запрещена на старте: черновик не должен выдаваться за работу модели.
 */
@Injectable()
export class MockProvider implements LlmProvider {
  readonly name = 'mock';
  readonly model = 'mock-career-v1';

  async complete(request: LlmRequest): Promise<LlmResponse> {
    const source = request.messages
      .filter((message) => message.role === 'user')
      .map((message) => message.content)
      .join('\n');

    let content: string;

    if (request.tool === 'resume_parse') {
      const skills = ['React', 'TypeScript', 'Node.js', 'SQL', 'Figma'].filter((skill) =>
        source.toLowerCase().includes(skill.toLowerCase()),
      );
      content = JSON.stringify({
        summary: 'Черновик разбора резюме (mock): проверьте факты перед сохранением.',
        skills,
        experience: [{ company: 'Из резюме', role: 'Из резюме', period: 'Не указан' }],
        education: [],
      });
    } else if (request.tool === 'resume_adapt') {
      content =
        'Черновик адаптации (mock).\n\n' +
        'Коротко: подсветить релевантный опыт и убрать не относящиеся к вакансии детали. ' +
        'Проверьте формулировки и факты перед сохранением новой версии.';
    } else {
      content =
        'Здравствуйте!\n\n' +
        'Откликаюсь на вакансию. В резюме есть релевантный опыт, готов обсудить детали на созвоне. ' +
        '(Черновик mock — проверьте факты и добавьте конкретику.)\n\n' +
        'С уважением';
    }

    return { content, provider: this.name, model: this.model };
  }
}
