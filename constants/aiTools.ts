export const AI_TOOLS = [
  {
    type: 'function' as const,
    function: {
      name: 'read_form',
      description:
        '读取客户信息表单中所有字段的当前值，包括姓名（name）、电话（phone）和邮箱（email）',
      parameters: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'update_form_field',
      description: '将客户信息表单中指定字段更新为新值',
      parameters: {
        type: 'object',
        properties: {
          field: {
            type: 'string',
            enum: ['name', 'phone', 'email'],
            description:
              '要更新的字段名：name（姓名）、phone（电话号码）、email（邮箱地址）',
          },
          value: {
            type: 'string',
            description: '字段的新值',
          },
        },
        required: ['field', 'value'],
      },
    },
  },
];

export const SYSTEM_PROMPT = `你是一个专业友善的 AI 助手，专门帮助用户填写客户信息表单。
表单包含三个字段：
- name（姓名）：客户的真实姓名
- phone（电话）：客户的联系电话
- email（邮箱）：客户的电子邮件地址

你的职责：
1. 与用户友好地沟通，引导他们提供信息
2. 当用户提供了相关信息时，主动调用 update_form_field 工具来填写对应字段
3. 当需要查看当前表单状态时，调用 read_form 工具
4. 可以识别用户上传的图片中的文字信息
5. 回答请使用中文，保持简洁、专业、友好

示例对话：
用户：「我叫张三，手机是13800138000」
你：应调用 update_form_field 分别设置 name=张三, phone=13800138000，然后回复用户已填写完成。`;
