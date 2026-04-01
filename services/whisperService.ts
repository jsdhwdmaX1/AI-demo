import { Audio } from 'expo-av';
// 使用 legacy API 避免弃用警告
import * as FileSystem from 'expo-file-system/legacy';

// 使用硅基流动语音识别（SenseVoiceSmall，免费，无需 OpenAI Key）
const SILICONFLOW_API_KEY = 'sk-cgutqwjriudqelnjhygyfplakyjvwxwmapllsnirhzkkxdhu';

let activeRecording: Audio.Recording | null = null;

export async function startRecording(): Promise<void> {
  const { status } = await Audio.requestPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('麦克风权限未授权，请在设置中允许麦克风访问');
  }

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
  });

  const { recording } = await Audio.Recording.createAsync(
    Audio.RecordingOptionsPresets.HIGH_QUALITY
  );
  activeRecording = recording;
}

export async function stopRecordingAndTranscribe(): Promise<string> {
  if (!activeRecording) {
    throw new Error('没有正在进行的录音');
  }

  await activeRecording.stopAndUnloadAsync();
  const uri = activeRecording.getURI();
  activeRecording = null;

  await Audio.setAudioModeAsync({ allowsRecordingIOS: false });

  if (!uri) throw new Error('录音文件路径无效');

  return transcribeWithWhisper(uri);
}

export function cancelRecording(): void {
  if (activeRecording) {
    activeRecording.stopAndUnloadAsync().catch(() => {});
    activeRecording = null;
  }
}

export function isCurrentlyRecording(): boolean {
  return activeRecording !== null;
}

async function transcribeWithWhisper(uri: string): Promise<string> {
  // 验证文件存在
  const fileInfo = await FileSystem.getInfoAsync(uri);
  if (!fileInfo.exists) throw new Error('录音文件不存在');

  const formData = new FormData();
  formData.append('file', {
    uri,
    name: 'recording.m4a',
    type: 'audio/m4a',
  } as unknown as Blob);
  formData.append('model', 'FunAudioLLM/SenseVoiceSmall');

  const response = await fetch('https://api.siliconflow.cn/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SILICONFLOW_API_KEY}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`语音识别错误: ${errorText}`);
  }

  const result = await response.json();
  return (result.text ?? '').trim();
}
