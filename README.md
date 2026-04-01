# CustomerFormApp — AI 助手表单演示

基于 **Expo SDK 55 + React Native** 构建的客户信息录入 App，集成 DeepSeek 大模型 AI 助手，支持流式输出、Function Calling、图片识别和语音输入。

---

## 功能特性

| 功能 | 说明 |
|------|------|
| 表单填写 | 姓名、电话、邮箱三字段，可手动填写 |
| AI 基础聊天 | 与 AI 自然对话，流式输出效果 |
| Function Calling | AI 可自动读取 / 填写表单字段 |
| 图片识别 | 上传名片等图片，AI 自动提取信息填表 |
| 语音输入 | 按麦克风录音，自动转文字发送给 AI |

---

## 快速开始

### 1. 克隆项目 & 安装依赖

```bash
cd CustomerFormApp
npm install
```

### 2. 配置 API Key

```bash
# 复制示例文件
cp .env.example .env
```

编辑 `.env`，填入真实的 Key：

```env
# 必填 — DeepSeek 聊天 / Function Calling / 图片识别
EXPO_PUBLIC_DEEPSEEK_API_KEY=sk-your_deepseek_key_here

# 可选 — 语音识别（Whisper），不填则语音功能不可用
EXPO_PUBLIC_OPENAI_API_KEY=sk-your_openai_key_here
```

- DeepSeek API Key 获取：https://platform.deepseek.com/api_keys
- OpenAI API Key 获取：https://platform.openai.com/api-keys

### 3. 启动开发服务器

```bash
# 启动 Expo Go 调试（手机扫码）
npm start

# 直接连接 Android 设备 / 模拟器
npm run android

# 直接连接 iOS 模拟器（仅 macOS）
npm run ios
```

扫描二维码后在 **Expo Go App** 中预览（iOS / Android 均可）。

---

## 打包 APK（Android）

> 需要先安装并登录 EAS CLI。

```bash
# 安装 EAS CLI
npm install -g eas-cli

# 登录 Expo 账号
eas login

# 初始化 EAS 项目（首次）
eas build:configure

# 构建 APK（Preview 版，可直接安装）
eas build -p android --profile preview
```

构建完成后，EAS 控制台会提供 APK 下载链接，直接安装到 Android 手机即可。

如需本地构建（需要 Android Studio + JDK）：

```bash
# 生成 Android 原生代码
npx expo prebuild --platform android

# 使用 Gradle 构建 APK
cd android
./gradlew assembleRelease
```

---

## 项目结构

```
CustomerFormApp/
├── App.tsx                  # 入口，上30% 表单 + 下70% AI 聊天
├── components/
│   ├── FormSection.tsx      # 客户信息表单 UI
│   ├── ChatSection.tsx      # AI 聊天区域容器
│   ├── MessageBubble.tsx    # 消息气泡（含流式光标动画）
│   └── ChatInput.tsx        # 输入框（语音 / 图片 / 发送）
├── hooks/
│   └── useChat.ts           # 聊天逻辑 Hook（流式 + 工具调用）
├── store/
│   └── formStore.ts         # Zustand 表单状态
├── services/
│   ├── deepseekClient.ts    # DeepSeek 流式 API 客户端
│   └── whisperService.ts    # 录音 + Whisper 转文字
├── constants/
│   └── aiTools.ts           # Function Calling 工具定义
└── types/
    └── index.ts             # TypeScript 类型
```

---

## AI 助手使用示例

在下方聊天区输入：

- `"帮我填写表单，我叫李明，电话 138xxxx0000，邮箱 li@example.com"`
  → AI 自动调用工具填写所有字段
- `"查看一下表单现在填了什么"`
  → AI 调用 read_form 工具读取并展示
- 上传名片图片 → AI 识别图中姓名、电话、邮箱并自动填表
- 点击麦克风录音 → 松开后自动识别语音并发送

---

## 技术栈

- **Expo SDK 55** (Managed Workflow)
- **React Native 0.83** + TypeScript
- **DeepSeek API** (`deepseek-chat`，支持 Vision + Function Calling)
- **OpenAI Whisper API**（语音转文字）
- **Zustand**（状态管理）
- **expo-av**（录音）
- **expo-image-picker**（图片选择）
