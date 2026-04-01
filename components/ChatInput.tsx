import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
  Platform,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

interface Props {
  onSend: (text: string, imageBase64?: string | null) => void;
  onStartVoice: () => void;
  onStopVoice: () => Promise<string>;
  isStreaming: boolean;
  isRecording: boolean;
  pendingImage: string | null;
  onSetPendingImage: (base64: string) => void;
  onClearImage: () => void;
}

export function ChatInput({
  onSend,
  onStartVoice,
  onStopVoice,
  isStreaming,
  isRecording,
  pendingImage,
  onSetPendingImage,
  onClearImage,
}: Props) {
  const [inputText, setInputText] = useState('');
  const recordingPulse = useRef(new Animated.Value(1)).current;

  const hasText = inputText.trim().length > 0;

  // Pulsing animation when recording
  useEffect(() => {
    if (isRecording) {
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(recordingPulse, { toValue: 1.3, duration: 600, useNativeDriver: true }),
          Animated.timing(recordingPulse, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      );
      anim.start();
      return () => anim.stop();
    } else {
      recordingPulse.setValue(1);
    }
  }, [isRecording, recordingPulse]);

  const handleSend = () => {
    const text = inputText.trim();
    if (!text && !pendingImage) return;
    if (isStreaming) return;
    // When image-only: use a descriptive prompt; AI will acknowledge the image
    const sendText = text || (pendingImage ? '请描述并分析这张图片中的内容' : '');
    onSend(sendText, pendingImage);
    setInputText('');
  };

  const handleVoicePress = async () => {
    if (isRecording) {
      const transcribed = await onStopVoice();
      if (transcribed) {
        setInputText((prev) => (prev ? prev + ' ' + transcribed : transcribed));
      }
    } else {
      await onStartVoice();
    }
  };

  const handleImagePick = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      if (asset.base64) {
        onSetPendingImage(asset.base64);
      }
    }
  };

  return (
    <View style={styles.container}>
      {/* Image preview strip */}
      {pendingImage && (
        <View style={styles.imagePreviewRow}>
          <Image
            source={{ uri: `data:image/jpeg;base64,${pendingImage}` }}
            style={styles.imagePreview}
            resizeMode="cover"
          />
          <TouchableOpacity style={styles.removeImageBtn} onPress={onClearImage}>
            <Ionicons name="close-circle" size={20} color="#FF5A5F" />
          </TouchableOpacity>
        </View>
      )}

      {/* Input row */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.textInput}
          value={inputText}
          onChangeText={setInputText}
          placeholder={isRecording ? '正在录音...' : '输入消息，或使用语音/图片...'}
          placeholderTextColor={isRecording ? '#FF5A5F' : '#B0BEC5'}
          multiline
          maxLength={1000}
          editable={!isRecording}
          onSubmitEditing={hasText ? handleSend : undefined}
        />

        {/* Right-side actions */}
        <View style={styles.actions}>
          {hasText || pendingImage ? (
            // Send button
            <TouchableOpacity
              style={[styles.sendBtn, isStreaming && styles.sendBtnDisabled]}
              onPress={handleSend}
              disabled={isStreaming}
              activeOpacity={0.8}
            >
              {isStreaming ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="send" size={18} color="#fff" />
              )}
            </TouchableOpacity>
          ) : (
            // Voice + Image icons
            <>
              <Animated.View style={{ transform: [{ scale: recordingPulse }] }}>
                <TouchableOpacity
                  style={[styles.iconBtn, isRecording && styles.iconBtnRecording]}
                  onPress={handleVoicePress}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={isRecording ? 'stop-circle' : 'mic-outline'}
                    size={22}
                    color={isRecording ? '#FF5A5F' : '#4A90E2'}
                  />
                </TouchableOpacity>
              </Animated.View>

              <TouchableOpacity
                style={styles.iconBtn}
                onPress={handleImagePick}
                activeOpacity={0.7}
                disabled={isRecording}
              >
                <Ionicons
                  name="image-outline"
                  size={22}
                  color={isRecording ? '#CBD5E0' : '#4A90E2'}
                />
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  imagePreviewRow: {
    flexDirection: 'row',
    marginBottom: 8,
    alignItems: 'center',
  },
  imagePreview: {
    width: 60,
    height: 60,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  removeImageBtn: {
    position: 'absolute',
    top: -6,
    left: 48,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    backgroundColor: '#F7F9FF',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: '#1A2340',
    borderWidth: 1,
    borderColor: '#E2EAFF',
    marginRight: 8,
    textAlignVertical: 'center',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F0F4FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnRecording: {
    backgroundColor: '#FFE8E8',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#4A90E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#A0BEE8',
  },
});
