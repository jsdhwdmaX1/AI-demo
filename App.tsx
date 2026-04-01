import React,{useState} from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { FormSection } from './components/FormSection';
import { ChatSection } from './components/ChatSection';
import { useChat } from './hooks/useChat';

export default function App() {
  const {
    messages,
    isStreaming,
    isRecording,
    pendingImage,
    setPendingImage,
    sendMessage,
    startVoice,
    stopVoice,
  } = useChat();

  return (
  <SafeAreaProvider>
    <StatusBar barStyle="dark-content" backgroundColor="#F0F4FF" />
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {/* Top 30%: Form */}
        <View style={styles.formArea}>
          <FormSection />
        </View>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Bottom 70%: AI Chat */}
        <View style={styles.chatArea}>
          <ChatSection
            messages={messages}
            isStreaming={isStreaming}
            isRecording={isRecording}
            pendingImage={pendingImage}
            onSend={sendMessage}
            onStartVoice={startVoice}
            onStopVoice={stopVoice}
            onSetPendingImage={(base64) => setPendingImage(base64)}
            onClearImage={() => setPendingImage(null)}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F0F4FF',
  },
  container: {
    flex: 1,
  },
  formArea: {
    height: 248,
    minHeight: 0,
  },
  divider: {
    height: 4,
    backgroundColor: '#DDE8FF',
  },
  chatArea: {
    flex: 7,
    minHeight: 0,
  },
});
