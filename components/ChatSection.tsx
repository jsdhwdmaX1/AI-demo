import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ListRenderItemInfo,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Message } from '../types';
import { MessageBubble } from './MessageBubble';
import { ChatInput } from './ChatInput';

interface Props {
  messages: Message[];
  isStreaming: boolean;
  isRecording: boolean;
  pendingImage: string | null;
  onSend: (text: string, imageBase64?: string | null) => void;
  onStartVoice: () => void;
  onStopVoice: () => Promise<string>;
  onSetPendingImage: (base64: string) => void;
  onClearImage: () => void;
}

function WelcomeHint() {
  return (
    <View style={styles.welcomeWrap}>
      <View style={styles.welcomeCard}>
        <View style={styles.welcomeIconRow}>
          <Ionicons name="sparkles" size={20} color="#4A90E2" />
        </View>
        <Text style={styles.welcomeTitle}>你好！我是 AI 助手</Text>
        <Text style={styles.welcomeDesc}>
          你可以对我说：{'\n'}
          • "帮我填写表单，我叫张三"{'\n'}
          • "电话是 138xxxx0000"{'\n'}
          • "查看表单当前内容"{'\n'}
          • 发一张名片图片让我识别
        </Text>
      </View>
    </View>
  );
}

export function ChatSection({
  messages,
  isStreaming,
  isRecording,
  pendingImage,
  onSend,
  onStartVoice,
  onStopVoice,
  onSetPendingImage,
  onClearImage,
}: Props) {
  const flatListRef = useRef<FlatList<Message>>(null);

  // Visible messages exclude system and tool
  const visibleMessages = messages.filter(
    (m) => m.role !== 'system' && m.role !== 'tool'
  );

  // Scroll to bottom when messages change
  useEffect(() => {
    if (visibleMessages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 80);
    }
  }, [visibleMessages.length, isStreaming]);

  const renderItem = ({ item, index }: ListRenderItemInfo<Message>) => {
    const isLast = index === visibleMessages.length - 1;
    const isLastAI = isLast && item.role === 'assistant' && isStreaming;
    return <MessageBubble message={item} isStreaming={isLastAI} />;
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.statusDot} />
          <Text style={styles.headerTitle}>AI 助手</Text>
        </View>
        <Text style={styles.headerSub}>
          {isStreaming ? '正在思考...' : isRecording ? '录音中...' : 'DeepSeek 驱动'}
        </Text>
      </View>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={visibleMessages}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        extraData={isStreaming}
        contentContainerStyle={styles.messageList}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<WelcomeHint />}
        onContentSizeChange={() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }}
      />

      {/* Input */}
      <ChatInput
        onSend={onSend}
        onStartVoice={onStartVoice}
        onStopVoice={onStopVoice}
        isStreaming={isStreaming}
        isRecording={isRecording}
        pendingImage={pendingImage}
        onSetPendingImage={onSetPendingImage}
        onClearImage={onClearImage}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F9FF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2FF',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#48BB78',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A2340',
  },
  headerSub: {
    fontSize: 12,
    color: '#718096',
  },
  messageList: {
    paddingTop: 8,
    paddingBottom: 8,
    flexGrow: 1,
  },
  welcomeWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  welcomeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    borderWidth: 1,
    borderColor: '#E2EAFF',
    alignItems: 'center',
  },
  welcomeIconRow: {
    marginBottom: 8,
  },
  welcomeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A2340',
    marginBottom: 10,
  },
  welcomeDesc: {
    fontSize: 13,
    color: '#4A5568',
    lineHeight: 22,
    textAlign: 'left',
    alignSelf: 'stretch',
  },
});
