export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export type AiTool = 'resume_parse' | 'resume_adapt' | 'cover_letter';

export interface LlmRequest {
  tool: AiTool;
  messages: LlmMessage[];
  temperature?: number;
  maxTokens?: number;
}

export interface LlmResponse {
  content: string;
  provider: string;
  model: string;
  promptTokens?: number;
  completionTokens?: number;
}

export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  complete(request: LlmRequest): Promise<LlmResponse>;
}

export const LLM_PROVIDER = Symbol('LLM_PROVIDER');

export const SYSTEM_RULES =
  'Ты помощник по карьере. Не придумывай факты, которых нет во входных данных: ' +
  'не добавляй навыки, компании, дипломы и достижения. Пиши по-русски, кратко и по делу. ' +
  'Возвращай только запрошенный результат, без пояснений о том, как ты это сделал.';
