import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View, useColorScheme, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/theme';
import { getHadithRecitations } from '../services/hadith-recitation-service';
import { addDiary } from '../services/diary-service';
import { useAuth } from '../context/AuthContext';
import { getImageUri } from '../utils/image';
import { useAudioPlayerContext } from '../context/AudioPlayerContext';

const toBn = (value) => String(value ?? '').replace(/[0-9]/g, (digit) => '০১২৩৪৫৬৭৮৯'[digit]);

export default function HadithRecitationCarousel() {
  const router = useRouter();
  const { token } = useAuth();
  const isDark = useColorScheme() === 'dark';
  const colors = Colors[isDark ? 'dark' : 'light'];
  const { width: screenWidth } = useWindowDimensions();
  const scrollRef = useRef(null);
  const [items, setItems] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const { current, isPlaying, play } = useAudioPlayerContext();

  useEffect(() => {
    let mounted = true;
    getHadithRecitations({ featured: true }).then(async (data) => {
      const visibleItems = data.length ? data : await getHadithRecitations();
      if (mounted) setItems(visibleItems.slice(0, 8));
    });
    return () => { mounted = false; };
  }, []);

  const cardWidth = Math.max(250, Math.min(screenWidth - 64, 390));
  const pageWidth = cardWidth + 10;

  useEffect(() => {
    if (items.length < 2) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((currentIndex) => {
        const nextIndex = (currentIndex + 1) % items.length;
        scrollRef.current?.scrollTo({ x: nextIndex * pageWidth, animated: true });
        return nextIndex;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [items.length, pageWidth]);

  if (!items.length) return null;

  const playItem = (item) => {
    if (item.media_type !== 'audio' || !item.media_url) {
      router.push({ pathname: '/hadith-recitation', params: { id: item.id } });
      return;
    }
    play(item, items);
  };

  const saveToDiary = async (item) => {
    if (!token) {
      Alert.alert('লগইন প্রয়োজন', 'ইবারতটি Diary-তে রাখতে আগে লগইন করুন।');
      return;
    }
    try {
      await addDiary(token, {
        title: `ইবারত: ${item.title}`,
        content: [item.kitab, item.range_display, item.ustad && `উস্তাদ: ${item.ustad}`, item.qari && `কারী: ${item.qari}`].filter(Boolean).join('\n'),
        tag: 'ইবারত',
        emoji: '🎧',
      });
      Alert.alert('সংরক্ষিত হয়েছে', 'ইবারতটি আপনার Diary-তে রাখা হয়েছে।');
    } catch (_error) {
      Alert.alert('সংরক্ষণ করা যায়নি', 'আবার চেষ্টা করুন।');
    }
  };

  return (
    <View style={[styles.block, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>হাদিস ইবারত</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>কিতাব ও বাব অনুযায়ী পাঠ</Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/hadith-recitation')}>
          <Text style={[styles.seeAll, { color: colors.primary }]}>সব দেখুন</Text>
        </TouchableOpacity>
      </View>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled={false}
        snapToInterval={pageWidth}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cardRow}
        onMomentumScrollEnd={(event) => {
          const index = Math.round(event.nativeEvent.contentOffset.x / pageWidth);
          setActiveIndex(Math.max(0, Math.min(index, items.length - 1)));
        }}
      >
        {items.map((item, index) => (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.9}
            style={[styles.item, { width: cardWidth, borderColor: index === activeIndex ? colors.primary : colors.cardBorder }]}
            onPress={() => { setActiveIndex(index); router.push({ pathname: '/hadith-recitation', params: { id: item.id } }); }}
          >
            <View style={styles.thumbnailWrap}>
              {item.thumbnail_url ? <Image source={{ uri: getImageUri(item.thumbnail_url) }} style={styles.thumbnail} /> : <View style={[styles.thumbnail, styles.fallbackThumb]}><Ionicons name="book-outline" size={34} color="#fff" /></View>}
              <TouchableOpacity onPress={(event) => { event.stopPropagation(); setActiveIndex(index); playItem(item); }} style={styles.playButton}><Ionicons name={current?.id === item.id && isPlaying ? 'pause' : item.media_type === 'video' ? 'videocam' : 'play'} size={19} color="#fff" /></TouchableOpacity>
              {item.duration_seconds ? <Text style={styles.duration}>{Math.floor(item.duration_seconds / 60)}:{String(item.duration_seconds % 60).padStart(2, '0')}</Text> : null}
            </View>
            <View style={styles.content}>
              <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={2}>{item.title}</Text>
              <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={1}>{item.kitab}</Text>
              {!!item.range_display && <Text style={[styles.range, { color: colors.primary }]} numberOfLines={2}>{item.range_display}</Text>}
              {!!(item.ustad || item.qari) && <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>{item.ustad || item.qari}</Text>}
              <TouchableOpacity onPress={(event) => { event.stopPropagation(); saveToDiary(item); }} style={styles.diaryButton}><Ionicons name="bookmark-outline" size={13} color={colors.primary} /><Text style={[styles.diaryText, { color: colors.primary }]}>Diary-তে রাখুন</Text></TouchableOpacity>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <Text style={[styles.counter, { color: colors.textMuted }]}>{toBn(activeIndex + 1)} / {toBn(items.length)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { borderRadius: 22, borderWidth: 1, marginTop: 18, marginBottom: 4, paddingVertical: 15, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginBottom: 12 },
  title: { fontSize: 17, fontWeight: '900' },
  subtitle: { fontSize: 11, marginTop: 2 },
  seeAll: { fontSize: 11, fontWeight: '800' },
  cardRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 10 },
  item: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  thumbnailWrap: { aspectRatio: 16 / 9, backgroundColor: '#0f172a', position: 'relative' },
  thumbnail: { width: '100%', height: '100%' },
  fallbackThumb: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#334155' },
  playButton: { position: 'absolute', left: 12, bottom: 12, width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,23,42,0.82)' },
  duration: { position: 'absolute', right: 8, bottom: 8, color: '#fff', fontSize: 10, fontWeight: '800', backgroundColor: 'rgba(15,23,42,0.75)', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  content: { padding: 12 },
  itemTitle: { fontSize: 14, fontWeight: '900', lineHeight: 19 },
  meta: { fontSize: 11, marginTop: 4 },
  range: { fontSize: 10, fontWeight: '800', marginTop: 6, lineHeight: 15 },
  diaryButton: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 9 },
  diaryText: { fontSize: 10, fontWeight: '800' },
  counter: { alignSelf: 'center', fontSize: 10, fontWeight: '700', marginTop: 10 },
});
