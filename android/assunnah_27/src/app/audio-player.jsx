import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Image, PanResponder, Share, StyleSheet, Text, TouchableOpacity, View, useColorScheme } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/theme';
import { formatTime, useAudioPlayerContext } from '../context/AudioPlayerContext';
import { useAuth } from '../context/AuthContext';
import { addDiary } from '../services/diary-service';
import { getImageUri } from '../utils/image';

export default function AudioPlayerScreen() {
  const router = useRouter();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { token } = useAuth();
  const { current, isPlaying, isBuffering, currentTime, duration, playbackRate, rateOptions, play, closePlayer, seekTo, seekBy, setPlaybackRate, download, saveToDevice, downloaded, downloadProgress, isDownloading, error } = useAudioPlayerContext();
  const [barWidth, setBarWidth] = useState(0);
  const scrubTo = useCallback((locationX) => {
    if (barWidth && duration) seekTo((Math.max(0, Math.min(locationX, barWidth)) / barWidth) * duration);
  }, [barWidth, duration, seekTo]);
  const scrubResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event) => scrubTo(event.nativeEvent.locationX),
    onPanResponderMove: (event) => scrubTo(event.nativeEvent.locationX),
    onPanResponderRelease: (event) => scrubTo(event.nativeEvent.locationX),
  }), [scrubTo]);

  if (!current) {
    return <View style={[styles.empty, { backgroundColor: colors.background }]}><Ionicons name="headset-outline" size={48} color={colors.textMuted} /><Text style={[styles.emptyText, { color: colors.textSecondary }]}>কোনো ইবারত চালু নেই</Text><TouchableOpacity onPress={() => router.back()}><Text style={[styles.backText, { color: colors.primary }]}>ফিরে যান</Text></TouchableOpacity></View>;
  }

  const saveDiary = async () => {
    if (!token) return Alert.alert('লগইন প্রয়োজন', 'Diary-তে রাখতে আগে লগইন করুন।');
    await addDiary(token, { title: `ইবারত: ${current.title}`, content: [current.kitab, current.range_display, current.ustad && `উস্তাদ: ${current.ustad}`, current.qari && `কারী: ${current.qari}`].filter(Boolean).join('\n'), tag: 'ইবারত', emoji: '🎧' });
    Alert.alert('সংরক্ষিত হয়েছে', 'ইবারতটি Diary-তে রাখা হয়েছে।');
  };

  const share = () => Share.share({ message: `${current.title}\n${current.kitab}\n${current.range_display || ''}\n${current.ustad || current.qari || ''}` });
  const cycleRate = () => setPlaybackRate(rateOptions[(rateOptions.indexOf(playbackRate) + 1) % rateOptions.length]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}><TouchableOpacity onPress={() => router.back()} style={styles.iconButton}><Ionicons name="arrow-back" size={22} color={colors.text} /></TouchableOpacity><Text style={[styles.topTitle, { color: colors.text }]}>ইবারত Player</Text><TouchableOpacity onPress={closePlayer} style={styles.iconButton}><Ionicons name="close" size={21} color={colors.text} /></TouchableOpacity></View>
      <View style={styles.content}>
        {current.thumbnail_url ? <Image source={{ uri: getImageUri(current.thumbnail_url) }} style={styles.cover} /> : <View style={[styles.cover, styles.fallback]}><Ionicons name="book-outline" size={70} color="#fff" /></View>}
        <Text style={[styles.title, { color: colors.text }]}>{current.title}</Text>
        <Text style={[styles.kitab, { color: colors.textSecondary }]}>{current.kitab}</Text>
        {!!current.range_display && <Text style={[styles.range, { color: colors.primary }]}>{current.range_display}</Text>}
        {!!(current.ustad || current.qari) && <Text style={[styles.meta, { color: colors.textMuted }]}>{current.ustad || current.qari}</Text>}
        <View onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)} style={styles.progressArea} {...scrubResponder.panHandlers}>
          <View style={[styles.track, { backgroundColor: colors.cardBorder }]}><View style={[styles.fill, { width: `${duration ? (currentTime / duration) * 100 : 0}%`, backgroundColor: colors.primary }]} /><View style={[styles.scrubThumb, { left: `${duration ? Math.min(100, (currentTime / duration) * 100) : 0}%`, backgroundColor: colors.primary }]} /></View>
          <View style={styles.timeRow}><Text style={[styles.time, { color: colors.textSecondary }]}>{formatTime(currentTime)}</Text><Text style={[styles.time, { color: colors.textSecondary }]}>{formatTime(duration)}</Text></View>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.controls}><TouchableOpacity onPress={() => seekBy(-10)} style={styles.smallControl}><Ionicons name="play-back" size={23} color={colors.text} /><Text style={[styles.controlLabel, { color: colors.textSecondary }]}>১০</Text></TouchableOpacity><TouchableOpacity onPress={() => play(current)} style={[styles.mainControl, { backgroundColor: colors.primary }]}><Ionicons name={isBuffering ? 'ellipsis-horizontal' : isPlaying ? 'pause' : 'play'} size={30} color="#fff" /></TouchableOpacity><TouchableOpacity onPress={() => seekBy(10)} style={styles.smallControl}><Ionicons name="play-forward" size={23} color={colors.text} /><Text style={[styles.controlLabel, { color: colors.textSecondary }]}>১০</Text></TouchableOpacity></View>
        <View style={[styles.actions, { borderColor: colors.cardBorder }]}><TouchableOpacity onPress={cycleRate} style={styles.action}><Ionicons name="speedometer-outline" size={19} color={colors.primary} /><Text style={[styles.actionText, { color: colors.text }]}>গতি {playbackRate}x</Text></TouchableOpacity><TouchableOpacity onPress={() => (downloaded[current.id] ? saveToDevice(current) : download(current))} disabled={Boolean(isDownloading[current.id])} style={styles.action}><Ionicons name={isDownloading[current.id] ? 'cloud-download-outline' : downloaded[current.id] ? 'save-outline' : 'download-outline'} size={19} color={colors.primary} /><Text style={[styles.actionText, { color: colors.text }]}>{isDownloading[current.id] ? `ডাউনলোড ${Math.round((downloadProgress[current.id] || 0) * 100)}%` : downloaded[current.id] ? 'ফোনে সংরক্ষণ' : 'Download'}</Text></TouchableOpacity><TouchableOpacity onPress={share} style={styles.action}><Ionicons name="share-social-outline" size={19} color={colors.primary} /><Text style={[styles.actionText, { color: colors.text }]}>Share</Text></TouchableOpacity><TouchableOpacity onPress={saveDiary} style={styles.action}><Ionicons name="bookmark-outline" size={19} color={colors.primary} /><Text style={[styles.actionText, { color: colors.text }]}>Diary</Text></TouchableOpacity></View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: { paddingTop: 56, paddingHorizontal: 16, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topTitle: { fontSize: 17, fontWeight: '900' },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(100,116,139,0.12)' },
  content: { alignItems: 'center', paddingHorizontal: 22, paddingTop: 18 },
  cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: 24, marginBottom: 22 },
  fallback: { backgroundColor: '#334155', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 21, fontWeight: '900', textAlign: 'center', lineHeight: 29 },
  kitab: { fontSize: 14, marginTop: 7 },
  range: { fontSize: 12, fontWeight: '800', textAlign: 'center', marginTop: 8 },
  meta: { fontSize: 12, marginTop: 5 },
  progressArea: { width: '100%', marginTop: 28 },
  track: { height: 6, borderRadius: 5, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
  scrubThumb: { position: 'absolute', top: -5, marginLeft: -8, width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#fff' },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 },
  time: { fontSize: 11, fontWeight: '700' },
  error: { color: '#DC2626', fontSize: 11, marginTop: 8 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 30, marginTop: 22 },
  smallControl: { width: 45, height: 50, alignItems: 'center', justifyContent: 'center' },
  controlLabel: { fontSize: 9, fontWeight: '800', marginTop: -5 },
  mainControl: { width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center', elevation: 5 },
  actions: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', gap: 9, borderTopWidth: 1, marginTop: 30, paddingTop: 18 },
  action: { alignItems: 'center', minWidth: 68, gap: 5 },
  actionText: { fontSize: 10, fontWeight: '800' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyText: { fontSize: 14 },
  backText: { fontWeight: '800' },
});
