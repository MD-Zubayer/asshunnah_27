import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Image, StyleSheet, Text, TouchableOpacity, View, useColorScheme } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Colors } from '../constants/theme';
import { getHadithRecitations } from '../services/hadith-recitation-service';
import { getImageUri } from '../utils/image';
import { useAudioPlayerContext } from '../context/AudioPlayerContext';

function InlineVideo({ uri }) {
  const player = useVideoPlayer(uri, (videoPlayer) => {
    videoPlayer.loop = false;
  });
  return <VideoView player={player} style={styles.video} nativeControls contentFit="contain" />;
}

export default function HadithRecitationScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const requestedId = Array.isArray(id) ? id[0] : id;
  const colors = Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const listRef = useRef(null);
  const [items, setItems] = useState([]);
  const [selectedVideoId, setSelectedVideoId] = useState(null);
  const { current, isPlaying, play } = useAudioPlayerContext();

  useEffect(() => {
    let mounted = true;
    getHadithRecitations().then((data) => {
      if (!mounted) return;
      setItems(data);
      if (requestedId) {
        const index = data.findIndex((item) => String(item.id) === String(requestedId));
        if (index >= 0) setTimeout(() => listRef.current?.scrollToIndex({ index, animated: false }), 120);
      }
    });
    return () => { mounted = false; };
  }, [requestedId]);

  const toggleAudio = (item) => {
    if (item.media_type !== 'audio') {
      setSelectedVideoId((current) => (current === item.id ? null : item.id));
      return;
    }
    play(item, items);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={22} color={colors.text} /></TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={[styles.heading, { color: colors.text }]}>হাদিস ইবারত</Text><Text style={[styles.subheading, { color: colors.textSecondary }]}>কিতাব, বাব ও হাদিস নম্বর অনুযায়ী পাঠ</Text></View>
      </View>
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <TouchableOpacity activeOpacity={0.9} onPress={() => toggleAudio(item)} style={[styles.card, { backgroundColor: colors.card, borderColor: String(item.id) === String(requestedId) ? colors.primary : colors.cardBorder }]}>
            {selectedVideoId === item.id && item.media_type === 'video' ? <InlineVideo uri={item.media_url} /> : item.thumbnail_url ? <Image source={{ uri: getImageUri(item.thumbnail_url) }} style={styles.image} /> : <View style={[styles.image, styles.fallback]}><Ionicons name="book-outline" size={42} color="#fff" /></View>}
            {!(selectedVideoId === item.id && item.media_type === 'video') && <View style={styles.play}><Ionicons name={current?.id === item.id && isPlaying ? 'pause' : item.media_type === 'video' ? 'videocam' : 'play'} size={21} color="#fff" /></View>}
            <View style={styles.body}>
              <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>{item.kitab}{item.chapter_name ? ` • ${item.chapter_name}` : ''}</Text>
              {!!item.range_display && <Text style={[styles.range, { color: colors.primary }]}>{item.range_display}</Text>}
              {!!item.ustad && <Text style={[styles.meta, { color: colors.textMuted }]}>উস্তাদ: {item.ustad}</Text>}
              {!!item.qari && <Text style={[styles.meta, { color: colors.textMuted }]}>কারী: {item.qari}</Text>}
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={[styles.empty, { color: colors.textSecondary }]}>এখনো কোনো ইবারত প্রকাশিত হয়নি।</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 58, paddingBottom: 14 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(100,116,139,0.12)' },
  heading: { fontSize: 21, fontWeight: '900' },
  subheading: { fontSize: 11, marginTop: 2 },
  list: { padding: 16, paddingBottom: 40, gap: 14 },
  card: { borderRadius: 20, borderWidth: 1, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 3 },
  image: { width: '100%', height: 180 },
  video: { width: '100%', height: 220, backgroundColor: '#000' },
  fallback: { backgroundColor: '#334155', alignItems: 'center', justifyContent: 'center' },
  play: { position: 'absolute', top: 130, left: 16, width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,23,42,0.86)' },
  body: { padding: 15 },
  title: { fontSize: 16, fontWeight: '900', lineHeight: 22 },
  meta: { fontSize: 12, marginTop: 5, lineHeight: 18 },
  range: { fontSize: 11, fontWeight: '800', marginTop: 8, lineHeight: 17 },
  empty: { textAlign: 'center', marginTop: 80, fontSize: 13 },
});
