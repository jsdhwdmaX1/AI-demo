export type MessageRole = 'user' | 'assistant' | 'tool' | 'system';

export interface ContentPart {
  type: 'text' | 'image_url';
  text?: string;
  image_url?: { url: string };
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface Message {
  id: string;
  role: MessageRole;
  content: string | ContentPart[];
  tool_call_id?: string;
  tool_calls?: ToolCall[];
  imageUri?: string;
}

export interface FormData {
  name: string;
  phone: string;
  email: string;
}
