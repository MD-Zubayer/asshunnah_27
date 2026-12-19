import { useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { Colors } from '../constants/theme';
import { API_ENDPOINTS } from '../constants/api';

const FIELD_LABELS = {
  name: 'নাম', designation: 'পদবী', department: 'বিভাগ', serial: 'সিরিয়াল',
  father: 'পিতার নাম', dakhila: 'দাখিলা নম্বর', address: 'ঠিকানা', mobile: 'মোবাইল',
  village: 'গ্রাম', post: 'ডাকঘর', thana: 'থানা/উপজেলা', district: 'জেলা',
  bloodGroup: 'রক্তের গ্রুপ', studyPeriod: 'শিক্ষাকাল', other: 'অন্যান্য',
};

export default function DataCorrectionModal({ visible, onClose, onSubmitted, recordType, recordKey, recordLabel, snapshot = {} }) {
  const { token } = useAuth();
  const colors = Colors.light;
  const fields = Object.keys(snapshot).length ? Object.keys(snapshot) : ['other'];
  const [suggestions, setSuggestions] = useState({});
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const reset = () => {
    setSuggestions({});
    setNote('');
  };

  const submit = async () => {
    const corrections = fields.map((fieldName) => {
      const currentValue = snapshot[fieldName] == null ? '' : String(snapshot[fieldName]);
      const suggestedValue = (suggestions[fieldName] || '').trim();
      return { fieldName, currentValue, suggestedValue };
    }).filter(({ currentValue, suggestedValue }) => suggestedValue && suggestedValue !== currentValue.trim());
    if (!corrections.length) return Alert.alert('তথ্য দিন', 'কমপক্ষে একটি field-এর সঠিক তথ্য লিখুন।');
    setSubmitting(true);
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeout = controller ? setTimeout(() => controller.abort(), 10000) : null;
    try {
      const request = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
        body: JSON.stringify({
          corrections: corrections.map(({ fieldName, currentValue, suggestedValue }) => ({
            record_type: recordType, record_key: recordKey, record_label: recordLabel || '',
            field_name: fieldName, current_value: currentValue, suggested_value: suggestedValue, note: note.trim(),
          })),
        }),
      };
      if (controller) request.signal = controller.signal;
      const response = await fetch(API_ENDPOINTS.DATA_CORRECTIONS_BULK, request);
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.corrections?.[0] || body?.detail || 'সংশোধন পাঠানো যায়নি।');
      corrections.forEach(({ fieldName, suggestedValue }) => onSubmitted?.({ recordType, recordKey, fieldName, suggestedValue }));
      onClose?.();
      reset();
      Alert.alert('ধন্যবাদ', body.message || 'সংশোধনের প্রস্তাব গ্রহণ করা হয়েছে।');
    } catch (error) {
      Alert.alert('সমস্যা হয়েছে', error.message || 'আবার চেষ্টা করুন।');
    } finally {
      if (timeout) clearTimeout(timeout);
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>ভুল তথ্য সংশোধন জানান</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={2}>{recordLabel}</Text>
            </View>
            <TouchableOpacity onPress={onClose} disabled={submitting}><Ionicons name="close-circle" size={26} color={colors.textSecondary} /></TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={[styles.label, { color: colors.text }]}>যে যে তথ্য ভুল, সেগুলো পূরণ করুন</Text>
            {fields.map((fieldName) => {
              const currentValue = snapshot[fieldName] == null ? '' : String(snapshot[fieldName]);
              return (
                <View key={fieldName}>
                  <Text style={[styles.fieldTitle, { color: colors.text }]}>{FIELD_LABELS[fieldName] || fieldName}</Text>
                  <Text style={[styles.current, { color: colors.textSecondary, borderColor: colors.cardBorder }]}>{currentValue || 'তথ্য নেই'}</Text>
                  <TextInput
                    value={suggestions[fieldName] || ''}
                    onChangeText={(value) => setSuggestions((current) => ({ ...current, [fieldName]: value }))}
                    placeholder={`সঠিক ${FIELD_LABELS[fieldName] || 'তথ্য'} লিখুন; ভুল না হলে খালি রাখুন`}
                    placeholderTextColor={colors.textSecondary}
                    style={[styles.input, { color: colors.text, borderColor: colors.cardBorder, backgroundColor: colors.inputBg }]}
                    multiline
                  />
                </View>
              );
            })}
            <Text style={[styles.label, { color: colors.text }]}>মন্তব্য (ঐচ্ছিক)</Text>
            <TextInput value={note} onChangeText={setNote} placeholder="প্রয়োজনে কারণ লিখুন" placeholderTextColor={colors.textSecondary} style={[styles.input, styles.noteInput, { color: colors.text, borderColor: colors.cardBorder, backgroundColor: colors.inputBg }]} multiline />
          </ScrollView>
          <TouchableOpacity onPress={submit} disabled={submitting} style={[styles.submit, { backgroundColor: colors.accentEmerald, opacity: submitting ? 0.6 : 1 }]}>
            <Text style={styles.submitText}>{submitting ? 'পাঠানো হচ্ছে...' : 'সব সংশোধন একসাথে পাঠান'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  card: { maxHeight: '88%', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18 },
  header: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '800' }, subtitle: { fontSize: 12, marginTop: 4 },
  label: { fontSize: 13, fontWeight: '700', marginTop: 12, marginBottom: 6 }, fieldTitle: { fontSize: 12, fontWeight: '800', marginTop: 10, marginBottom: 5 },
  current: { borderWidth: 1, borderRadius: 10, padding: 10, fontSize: 13 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 10, minHeight: 46, fontSize: 14, textAlignVertical: 'top' }, noteInput: { minHeight: 64 },
  submit: { marginTop: 14, borderRadius: 12, padding: 13, alignItems: 'center' }, submitText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
