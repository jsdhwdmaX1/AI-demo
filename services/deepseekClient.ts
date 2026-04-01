import Constants from 'expo-constants';
import { Message, ToolCall } from '../types';

// 直接写死 API Key（不依赖环境变量）
const DEEPSEEK_API_KEY = 'sk-ef1eb3b829ef44ab9a68f8de58ebc685';
const QWEN_API_KEY = 'sk-cgutqwjriudqelnjhygyfplakyjvwxwmapllsnirhzkkxdhu';

const DEEPSEEK_BASE_URL = 'https://api.deepseek.com';
// 硅基流动 OpenAI 兼容接口
const QWEN_BASE_URL = 'https://api.siliconflow.cn/v1';

export interface StreamCallbacks {
  onToken: (token: string) => void;
  onToolCall: (toolCalls: ToolCall[]) => void;
  onDone: () => void;
  onError: (error: Error) => void;
}

/** 判断消息列表中是否包含图片 */
function hasImageContent(messages: Message[]): boolean {
  return messages.some(
    (m) =>
      Array.isArray(m.content) && m.content.some((p) => p.type === 'image_url')
  );
}

/**
 * 为 DeepSeek（纯文本）构建消息：将图片内容块转为文字提示
 */
function buildDeepSeekMessages(messages: Message[]) {
  return messages.map((m) => {
    let content: unknown = m.content;
    if (Array.isArray(m.content)) {
      const textParts = m.content.filter((p) => p.type === 'text');
      const hasImage = m.content.some((p) => p.type === 'image_url');
      const texts = textParts.map((p) => p.text ?? '').join(' ').trim();
      if (hasImage) {
        content = texts
          ? `${texts}\n[用户附带了一张图片]`
          : '[用户发送了一张图片]';
      } else {
        content = texts || '';
      }
    }
    const base: Record<string, unknown> = { role: m.role, content };
    if (m.tool_call_id) base.tool_call_id = m.tool_call_id;
    if (m.tool_calls) base.tool_calls = m.tool_calls;
    return base;
  });
}

/**
 * 为 Qwen-VL（视觉）构建消息：保留图片 base64，格式与 OpenAI Vision 一致
 * Qwen-VL 不支持 Function Calling，因此 tool/assistant-with-tool_calls 消息需要转换
 */
function buildQwenMessages(messages: Message[]) {
  const result: Array<{ role: string; content: unknown }> = [];

  for (const m of messages) {
    // 跳过工具结果消息（Qwen-VL 不支持 tool role）
    if (m.role === 'tool') continue;

    // assistant 消息有 tool_calls → 转为普通文字（简化处理）
    if (m.role === 'assistant' && m.tool_calls) {
      const text = typeof m.content === 'string' ? m.content : '';
      if (text) result.push({ role: 'assistant', content: text });
      continue;
    }

    // 普通消息直接传递（包含 image_url 数组）
    let content: unknown = m.content;
    if (Array.isArray(m.content)) {
      // 确保 image_url 在前，text 在后（Qwen-VL 推荐格式）
      const imgParts = m.content.filter((p) => p.type === 'image_url');
      const txtParts = m.content.filter((p) => p.type === 'text');
      content = [...imgParts, ...txtParts];
    }
    result.push({ role: m.role, content });
  }
  return result;
}

/** 通用 SSE 流式解析（DeepSeek / Qwen 格式相同） */
async function parseStream(
  response: Response,
  callbacks: StreamCallbacks
): Promise<void> {
  if (!response.body) {
    console.error('[parseStream] 响应体为空，状态码:', response.status, response.statusText);
    const errMsg = `无响应体 (HTTP ${response.status}: ${response.statusText})`;
    callbacks.onError(new Error(errMsg));
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  const collectedToolCalls: { [index: number]: ToolCall } = {};
  let toolCallFired = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      if (trimmed === 'data: [DONE]') {
        if (!toolCallFired && Object.keys(collectedToolCalls).length > 0) {
          toolCallFired = true;
          callbacks.onToolCall(Object.values(collectedToolCalls));
        } else {
          callbacks.onDone();
        }
        return;
      }

      if (!trimmed.startsWith('data: ')) continue;

      try {
        const json = JSON.parse(trimmed.slice(6));
        const choice = json.choices?.[0];
        if (!choice) continue;
        const delta = choice.delta;
        if (!delta) continue;

        if (delta.content) callbacks.onToken(delta.content);

        if (delta.tool_calls) {
          for (const tc of delta.tool_calls) {
            const idx: number = tc.index ?? 0;
            if (!collectedToolCalls[idx]) {
              collectedToolCalls[idx] = {
                id: tc.id ?? '',
                type: 'function',
                function: { name: tc.function?.name ?? '', arguments: '' },
              };
            } else {
              if (tc.id) collectedToolCalls[idx].id = tc.id;
              if (tc.function?.name)
                collectedToolCalls[idx].function.name += tc.function.name;
            }
            if (tc.function?.arguments)
              collectedToolCalls[idx].function.arguments += tc.function.arguments;
          }
        }

        if (choice.finish_reason === 'tool_calls' && !toolCallFired) {
          toolCallFired = true;
          callbacks.onToolCall(Object.values(collectedToolCalls));
        }
        if (choice.finish_reason === 'stop') {
          callbacks.onDone();
          return;
        }
      } catch {
        // Skip malformed chunks
      }
    }
  }
  callbacks.onDone();
}

/**
 * 主入口：有图片 → 走 Qwen-VL-Max；纯文字 → 走 DeepSeek
 */
export async function streamChat(
  messages: Message[],
  tools: unknown[],
  callbacks: StreamCallbacks
): Promise<void> {
  const useVision = hasImageContent(messages);

  if (useVision) {
    await streamQwen(messages, callbacks);
  } else {
    await streamDeepSeek(messages, tools, callbacks);
  }
}

/** DeepSeek 请求（文字 + Function Calling）- 非流式 */
async function streamDeepSeek(
  messages: Message[],
  tools: unknown[],
  callbacks: StreamCallbacks
): Promise<void> {
  if (!DEEPSEEK_API_KEY) {
    callbacks.onError(new Error('未配置 DEEPSEEK_API_KEY'));
    return;
  }
  console.log('[DeepSeek] 发起请求，消息数:', messages.length);
  try {
    const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: buildDeepSeekMessages(messages),
        tools,
        tool_choice: 'auto',
        stream: false,
        max_tokens: 2048,
      }),
    });
    console.log('[DeepSeek] 响应状态:', response.status, response.statusText);
    if (!response.ok) {
      const errText = await response.text();
      console.error('[DeepSeek] 失败:', response.status, errText);
      callbacks.onError(new Error(`DeepSeek 错误 ${response.status}: ${errText || response.statusText}`));
      return;
    }
    
    const data = await response.json();
    console.log('[DeepSeek] 响应数据:', JSON.stringify(data).slice(0, 200));
    
    const choice = data.choices?.[0];
    if (!choice) {
      callbacks.onError(new Error('DeepSeek 返回空 choices'));
      return;
    }
    
    const message = choice.message;
    if (message?.content) {
      callbacks.onToken(message.content);
    }
    
    if (message?.tool_calls) {
      callbacks.onToolCall(message.tool_calls);
    }
    
    callbacks.onDone();
  } catch (error) {
    console.error('[DeepSeek] 异常:', error);
    callbacks.onError(error instanceof Error ? error : new Error(String(error)));
  }
}

/** Qwen-VL 请求（支持图片，不支持 Function Calling）- 非流式 */
async function streamQwen(
  messages: Message[],
  callbacks: StreamCallbacks
): Promise<void> {
  if (!QWEN_API_KEY) {
    callbacks.onError(
      new Error(
        '未配置 EXPO_PUBLIC_QWEN_API_KEY，图片识别需要硅基流动 API Key\n请在 .env 文件中添加：EXPO_PUBLIC_QWEN_API_KEY=your_key'
      )
    );
    return;
  }
  console.log('[Qwen-VL] 发起视觉请求，消息数:', messages.length);
  try {
    const response = await fetch(`${QWEN_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${QWEN_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'Qwen/Qwen2-VL-72B-Instruct',
        messages: buildQwenMessages(messages),
        stream: false,
        max_tokens: 2048,
      }),
    });
    console.log('[Qwen-VL] 响应状态:', response.status);
    if (!response.ok) {
      const errText = await response.text();
      console.error('[Qwen-VL] 失败:', errText);
      callbacks.onError(new Error(`Qwen-VL 错误 ${response.status}: ${errText}`));
      return;
    }
    
    const data = await response.json();
    console.log('[Qwen-VL] 响应数据:', JSON.stringify(data).slice(0, 200));
    
    const choice = data.choices?.[0];
    if (!choice) {
      callbacks.onError(new Error('Qwen-VL 返回空 choices'));
      return;
    }
    
    const message = choice.message;
    if (message?.content) {
      callbacks.onToken(message.content);
    }
    
    callbacks.onDone();
  } catch (error) {
    console.error('[Qwen-VL] 异常:', error);
    callbacks.onError(error instanceof Error ? error : new Error(String(error)));
  }
}
