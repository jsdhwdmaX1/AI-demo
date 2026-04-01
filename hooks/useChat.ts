import { useState, useCallback } from 'react';
import { Alert } from 'react-native';
import { Message, ToolCall } from '../types';
import { AI_TOOLS, SYSTEM_PROMPT } from '../constants/aiTools';
import { streamChat } from '../services/deepseekClient';
import {
  startRecording,
  stopRecordingAndTranscribe,
  cancelRecording,
} from '../services/whisperService';
import { useFormStore } from '../store/formStore';

const SYSTEM_MESSAGE: Message = {
  id: '__system__',
  role: 'system',
  content: SYSTEM_PROMPT,
};

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [pendingImage, setPendingImage] = useState<string | null>(null);

  // Execute a tool call locally and return the result string
  const executeTool = useCallback((toolCall: ToolCall): string => {
    const { name, arguments: argsStr } = toolCall.function;
    // Get latest form state directly from the store
    const store = useFormStore.getState();
    try {
      const args = JSON.parse(argsStr || '{}');

      if (name === 'read_form') {
        return JSON.stringify({
          name: store.name || '(未填写)',
          phone: store.phone || '(未填写)',
          email: store.email || '(未填写)',
        });
      }

      if (name === 'update_form_field') {
        const { field, value } = args as { field: 'name' | 'phone' | 'email'; value: string };
        const validFields = ['name', 'phone', 'email'];
        if (!validFields.includes(field)) {
          return JSON.stringify({ error: `无效字段: ${field}` });
        }
        store.updateField(field, value);
        const fieldNames: Record<string, string> = {
          name: '姓名',
          phone: '电话',
          email: '邮箱',
        };
        return JSON.stringify({
          success: true,
          message: `${fieldNames[field] ?? field} 已成功更新为：${value}`,
        });
      }

      return JSON.stringify({ error: `未知工具: ${name}` });
    } catch (e) {
      return JSON.stringify({ error: `工具执行失败: ${String(e)}` });
    }
  }, []);

  /**
   * Core: send a message and run the AI stream loop (handles tool calls automatically)
   */
  const sendMessage = useCallback(
    async (text: string, imageBase64?: string | null) => {
      if (isStreaming || !text.trim()) return;
      setIsStreaming(true);
      setPendingImage(null);

      // Build user message content
      const userContent: Message['content'] = imageBase64
        ? [
            { type: 'text', text: text.trim() },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
          ]
        : text.trim();

      const userMsg: Message = {
        id: uid(),
        role: 'user',
        content: userContent,
        imageUri: imageBase64 ? `data:image/jpeg;base64,${imageBase64}` : undefined,
      };

      // We maintain a local mutable copy to avoid React async state issues
      // Compute directly (don't rely on setState updater timing)
      let localMessages: Message[] = [...messages, userMsg];
      setMessages(localMessages);

      // ----- Tool-call aware streaming loop -----
      let continueLoop = true;
      while (continueLoop) {
        continueLoop = false;

        const aiMsgId = uid();
        const aiPlaceholder: Message = { id: aiMsgId, role: 'assistant', content: '' };
        localMessages = [...localMessages, aiPlaceholder];
        setMessages([...localMessages]);

        // Messages sent to API: system + all except the empty placeholder
        const apiMessages = [
          SYSTEM_MESSAGE,
          ...localMessages.filter((m) => m.id !== aiMsgId),
        ];

        let pendingToolCalls: ToolCall[] = [];
        let streamErr: Error | null = null;

        await new Promise<void>((resolve) => {
          streamChat(apiMessages, AI_TOOLS, {
            onToken: (token) => {
              // Update the placeholder message with the new token
              localMessages = localMessages.map((m) =>
                m.id === aiMsgId
                  ? { ...m, content: (m.content as string) + token }
                  : m
              );
              setMessages([...localMessages]);
            },
            onToolCall: (toolCalls) => {
              pendingToolCalls = toolCalls;
            },
            onDone: () => resolve(),
            onError: (err) => {
              streamErr = err;
              resolve();
            },
          });
        });

        if (streamErr) {
          localMessages = localMessages.map((m) =>
            m.id === aiMsgId
              ? { ...m, content: `⚠️ 错误：${streamErr!.message}` }
              : m
          );
          setMessages([...localMessages]);
          break;
        }

        if (pendingToolCalls.length > 0) {
          // Attach tool_calls to the assistant message
          localMessages = localMessages.map((m) =>
            m.id === aiMsgId ? { ...m, tool_calls: pendingToolCalls } : m
          );

          // Execute each tool and append results
          for (const tc of pendingToolCalls) {
            const resultStr = executeTool(tc);
            const toolMsg: Message = {
              id: uid(),
              role: 'tool',
              content: resultStr,
              tool_call_id: tc.id,
            };
            localMessages = [...localMessages, toolMsg];
          }

          setMessages([...localMessages]);
          // Continue loop: send another request with tool results
          continueLoop = true;
        }
      }

      setIsStreaming(false);
    },
    [isStreaming, messages, executeTool]
  );

  // ---- Voice recording ----
  const startVoice = useCallback(async () => {
    if (isRecording) return;
    try {
      await startRecording();
      setIsRecording(true);
    } catch (e) {
      Alert.alert('录音失败', e instanceof Error ? e.message : String(e));
    }
  }, [isRecording]);

  const stopVoice = useCallback(async (): Promise<string> => {
    if (!isRecording) return '';
    try {
      const text = await stopRecordingAndTranscribe();
      setIsRecording(false);
      return text;
    } catch (e) {
      setIsRecording(false);
      Alert.alert('语音识别失败', e instanceof Error ? e.message : String(e));
      return '';
    }
  }, [isRecording]);

  const abortVoice = useCallback(() => {
    cancelRecording();
    setIsRecording(false);
  }, []);

  return {
    messages,
    isStreaming,
    isRecording,
    pendingImage,
    setPendingImage,
    sendMessage,
    startVoice,
    stopVoice,
    abortVoice,
  };
}
