import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

// 读取 .env 文件
function loadEnv() {
  const envPath = resolve(__dirname, '.env');
  if (!existsSync(envPath)) return {};
  
  const content = readFileSync(envPath, 'utf-8');
  const result = {};
  
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const [key, ...valueParts] = trimmed.split('=');
    if (key && key.startsWith('EXPO_PUBLIC_')) {
      result[key] = valueParts.join('=').trim();
    }
  });
  
  return result;
}

const env = loadEnv();

export default {
  expo: {
    name: 'CustomerFormApp',
    slug: 'CustomerFormApp',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#ffffff',
    },
    ios: {
      supportsTablet: true,
      infoPlist: {
        NSMicrophoneUsageDescription: 'AI 语音识别功能需要访问麦克风',
        NSPhotoLibraryUsageDescription: 'AI 图片识别功能需要访问相册',
        NSCameraUsageDescription: 'AI 图片识别功能需要访问相机',
      },
    },
    android: {
      adaptiveIcon: {
        backgroundColor: '#E6F4FE',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
      package: 'com.customerformapp.ai',
      permissions: [
        'android.permission.RECORD_AUDIO',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
      ],
    },
    web: {
      favicon: './assets/favicon.png',
    },
    extra: {
      deepseekApiKey: env.EXPO_PUBLIC_DEEPSEEK_API_KEY || '',
      qwenApiKey: env.EXPO_PUBLIC_QWEN_API_KEY || '',
      openaiApiKey: env.EXPO_PUBLIC_OPENAI_API_KEY || '',
      eas: {
        projectId: '18f7fc58-3530-4b66-9a1d-3331010cd0d1',
      },
    },
  },
};
