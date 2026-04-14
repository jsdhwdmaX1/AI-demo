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

  // 在本地执行工具调用并返回结果字符串
  const executeTool = useCallback((toolCall: ToolCall): string => {
    const { name, arguments: argsStr } = toolCall.function;
    // 直接从 store 读取最新表单状态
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
   * 核心：发送消息并运行 AI 流式循环（自动处理工具调用）
   */
  const sendMessage = useCallback(
    async (text: string, imageBase64?: string | null) => {
      if (isStreaming || !text.trim()) return;
      setIsStreaming(true);
      setPendingImage(null);

      // 构建用户消息内容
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

      // 使用本地可变副本，避免 React 异步状态问题
      // 直接计算，不依赖 setState 更新函数的时序
      let localMessages: Message[] = [...messages, userMsg];
      setMessages(localMessages);

      // ----- 支持工具调用的流式循环 -----
      let continueLoop = true;
      while (continueLoop) {
        continueLoop = false;

        const aiMsgId = uid();
        const aiPlaceholder: Message = { id: aiMsgId, role: 'assistant', content: '' };
        localMessages = [...localMessages, aiPlaceholder];
        setMessages([...localMessages]);

        // 发给 API 的消息：系统消息 + 除空占位外的全部消息
        const apiMessages = [
          SYSTEM_MESSAGE,
          ...localMessages.filter((m) => m.id !== aiMsgId),
        ];

        let pendingToolCalls: ToolCall[] = [];
        let streamErr: Error | null = null;

        await new Promise<void>((resolve) => {
          streamChat(apiMessages, AI_TOOLS, {
            onToken: (token) => {
              // 用新 token 更新占位消息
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
          // 将 tool_calls 挂到助手消息上
          localMessages = localMessages.map((m) =>
            m.id === aiMsgId ? { ...m, tool_calls: pendingToolCalls } : m
          );

          // 逐个执行工具并追加结果消息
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
          // 继续循环：带上工具结果再请求一次
          continueLoop = true;
        }
      }

      setIsStreaming(false);
    },
    [isStreaming, messages, executeTool]
  );

  // ---- 语音录制 ----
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
