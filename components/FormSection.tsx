import React from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFormStore } from '../store/formStore';

interface FieldRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (text: string) => void;
  keyboardType?: 'default' | 'phone-pad' | 'email-address';
  autoCapitalize?: 'none' | 'sentences' | 'words';
}

function FieldRow({
  icon,
  label,
  value,
  placeholder,
  onChangeText,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
}: FieldRowProps) {
  return (
    <View style={styles.fieldRow}>
      <View style={styles.fieldIcon}>
        <Ionicons name={icon} size={18} color="#4A90E2" />
      </View>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.fieldInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#B0BEC5"
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
      />
    </View>
  );
}

export function FormSection() {
  const { name, phone, email, updateField } = useFormStore();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerIconWrap}>
          <Ionicons name="person-circle-outline" size={22} color="#4A90E2" />
        </View>
        <Text style={styles.headerTitle}>客户信息录入</Text>
        <View style={styles.headerBadge}>
          <Text style={styles.headerBadgeText}>AI 辅助</Text>
        </View>
      </View>

      {/* Form card */}
      <View style={styles.card}>
        <FieldRow
          icon="person-outline"
          label="姓名"
          value={name}
          placeholder="请输入客户姓名"
          onChangeText={(v) => updateField('name', v)}
          autoCapitalize="words"
        />
        <View style={styles.divider} />
        <FieldRow
          icon="call-outline"
          label="电话"
          value={phone}
          placeholder="请输入联系电话"
          onChangeText={(v) => updateField('phone', v)}
          keyboardType="phone-pad"
          autoCapitalize="none"
        />
        <View style={styles.divider} />
        <FieldRow
          icon="mail-outline"
          label="邮箱"
          value={email}
          placeholder="请输入电子邮箱"
          onChangeText={(v) => updateField('email', v)}
          keyboardType="email-address"
          autoCapitalize="none"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F4FF',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerIconWrap: {
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1A2340',
    flex: 1,
  },
  headerBadge: {
    backgroundColor: '#E8F1FF',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#C5D8FF',
  },
  headerBadgeText: {
    fontSize: 11,
    color: '#4A90E2',
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 4,
    ...Platform.select({
      ios: {
        shadowColor: '#4A90E2',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    minHeight: 52,
  },
  fieldIcon: {
    width: 28,
    alignItems: 'center',
  },
  fieldLabel: {
    width: 40,
    fontSize: 14,
    fontWeight: '600',
    color: '#4A5568',
    marginLeft: 4,
  },
  fieldInput: {
    flex: 1,
    fontSize: 14,
    color: '#1A2340',
    paddingLeft: 12,
    paddingVertical: 0,
    height: 36,
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F4FF',
    marginLeft: 36,
  },
});
