import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Animated,
  Platform,
} from 'react-native';
import { Message } from '../types';

interface Props {
  message: Message;
  isStreaming?: boolean;
}

function getTextContent(content: Message['content']): string {
  if (typeof content === 'string') return content;
  return content
    .filter((p) => p.type === 'text')
    .map((p) => p.text ?? '')
    .join('');
}

function getImageUri(message: Message): string | null {
  if (message.imageUri) return message.imageUri;
  if (Array.isArray(message.content)) {
    const imgPart = message.content.find((p) => p.type === 'image_url');
    return imgPart?.image_url?.url ?? null;
  }
  return null;
}

function StreamingCursor({ visible }: { visible: boolean }) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [visible, opacity]);

  if (!visible) return null;
  return (
    <Animated.View style={[styles.cursor, { opacity }]} />
  );
}

export function MessageBubble({ message, isStreaming }: Props) {
  const isUser = message.role === 'user';
  // Hide system and tool messages from the UI
  if (message.role === 'system' || message.role === 'tool') return null;

  const text = getTextContent(message.content);
  const imageUri = getImageUri(message);
  const showCursor = isStreaming && message.role === 'assistant';
  const isEmpty = text.trim() === '' && !imageUri;

  if (message.role === 'assistant' && isEmpty && !isStreaming) return null;

  return (
    <View style={[styles.row, isUser ? styles.rowUser : styles.rowAI]}>
      {/* AI avatar */}
      {!isUser && (
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>AI</Text>
        </View>
      )}

      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAI]}>
        {/* Image preview in user message */}
        {imageUri && (
          <Image
            source={{ uri: imageUri }}
            style={styles.messageImage}
            resizeMode="cover"
          />
        )}

        {/* Text content */}
        {(text.length > 0 || (isEmpty && isStreaming)) && (
          <View style={styles.textRow}>
            <Text style={[styles.messageText, isUser ? styles.textUser : styles.textAI]}>
              {text}
            </Text>
            <StreamingCursor visible={!!showCursor} />
          </View>
        )}

        {/* Streaming placeholder */}
        {isEmpty && isStreaming && (
          <View style={styles.textRow}>
            <StreamingCursor visible />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginVertical: 6,
    marginHorizontal: 12,
    alignItems: 'flex-end',
  },
  rowUser: {
    justifyContent: 'flex-end',
  },
  rowAI: {
    justifyContent: 'flex-start',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#4A90E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 2,
  },
  avatarText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  bubble: {
    maxWidth: '78%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  bubbleUser: {
    backgroundColor: '#4A90E2',
    borderBottomRightRadius: 4,
  },
  bubbleAI: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
  },
  textRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
  },
  messageText: {
    fontSize: 15,
    lineHeight: 22,
    flexShrink: 1,
  },
  textUser: {
    color: '#FFFFFF',
  },
  textAI: {
    color: '#1A2340',
  },
  messageImage: {
    width: 180,
    height: 130,
    borderRadius: 10,
    marginBottom: 6,
  },
  cursor: {
    width: 2,
    height: 16,
    backgroundColor: '#4A90E2',
    borderRadius: 1,
    marginLeft: 2,
    marginBottom: 2,
  },
});
