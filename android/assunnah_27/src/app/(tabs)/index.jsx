import React, { useState, useEffect, useRef, useCallback } from 'react';
import { StyleSheet, Text, View, ScrollView, FlatList, useColorScheme, useWindowDimensions, TouchableOpacity, ImageBackground, Animated, ActivityIndicator, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, DESIGN_VARIANT } from '../../constants/theme';
import { 
  calculatePrayerTimes, 
  calculateFullPrayerData, 
  getPrayerTimingStatus, 
  formatRemainingTime, 
  toBanglaDigits, 
  fetchCurrentLocation, 
  getHijriDate 
} from '../../services/prayer-service';
import TopNavbar from '../../components/TopNavbar';
import AcquaintanceCarousel from '../../components/AcquaintanceCarousel';
import FavoriteUstadsSection from '../../components/FavoriteUstadsSection';
import PrayerCheckModal from '../../components/PrayerCheckModal';
import acquaintanceService from '../../services/acquaintance-service';
import diaryService from '../../services/diary-service';
import articleService from '../../services/article-service';
import statsService, { toBengaliNumber } from '../../services/stats-service';
import { getPrayerStats, getPrayerHistory } from '../../services/prayer-tracker-service';
import { AMOL_CHAPTERS } from '../../data/dailyAmol';
import { useAuth } from '../../context/AuthContext';
import { getImageUri } from '../../utils/image';
import { stripMarkdown } from '../../utils/socialEmbed';
import HadithRecitationCarousel from '../../components/HadithRecitationCarousel';

const AnimatedImageBackground = Animated.createAnimatedComponent(ImageBackground);
const HOME_DUAS = AMOL_CHAPTERS.flatMap((chapter) => (
  (chapter.items || [])
    .filter((item) => item.arabic)
    .map((item) => ({
      ...item,
      chapterTitle: chapter.title,
    }))
));

function PrayerLineChart({ data, colors, width = 300 }) {
  const chartWidth = width;
  const chartHeight = 150;
  const left = 22;
  const top = 12;
  const plotWidth = chartWidth - left - 8;
  const plotHeight = chartHeight - top - 28;
  const pointX = (index) => left + (data.length > 1 ? (index / (data.length - 1)) * plotWidth : plotWidth / 2);
  const pointY = (count) => top + plotHeight - (count / 5) * plotHeight;

  return (
    <View style={styles.lineChartWrap}>
      <View style={[styles.lineChart, { width: chartWidth }]}>
        {[0, 1, 2, 3, 4, 5].map((value) => <View key={value} style={[styles.chartGridLine, { top: pointY(value), backgroundColor: colors.cardBorder }]} />)}
        {data.slice(0, -1).map((from, index) => {
          const to = data[index + 1];
          const x1 = pointX(index);
          const y1 = pointY(from.count);
          const x2 = pointX(index + 1);
          const y2 = pointY(to.count);
          const length = Math.sqrt(((x2 - x1) ** 2) + ((y2 - y1) ** 2));
          const angle = `${Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI)}deg`;
          return <View key={`line-${index}`} style={[styles.chartLine, { width: length, left: x1, top: y1, backgroundColor: colors.primary, transform: [{ rotate: angle }] }]} />;
        })}
        {data.map((item, index) => (
          <View key={item.date} style={[styles.chartPointGlow, { left: pointX(index) - 9, top: pointY(item.count) - 9, backgroundColor: `${colors.primary}20` }]}>
            <View style={[styles.chartPoint, { backgroundColor: colors.primary, borderColor: colors.card }]} />
          </View>
        ))}
        <View style={styles.chartLabelsRow}>{data.map((item) => <Text key={item.date} style={[styles.chartLabel, { color: colors.textMuted }]}>{item.label}</Text>)}</View>
      </View>
      <View style={styles.chartScale}>{[5, 4, 3, 2, 1, 0].map((value) => <Text key={value} style={[styles.chartScaleText, { color: colors.textMuted }]}>{value}</Text>)}</View>
    </View>
  );
}

export default function HomeScreen() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const colors = Colors[isDark ? 'dark' : 'light'];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();

  const getUserName = (userObj) => {
    if (!userObj) return 'ব্যবহারকারী';
    const { first_name, last_name, email } = userObj;
    return first_name || last_name ? `${first_name || ''} ${last_name || ''}`.trim() : email ? email.split('@')[0] : 'ব্যবহারকারী';
  };

  const [gregorianStr, setGregorianStr] = useState('');
  const [hijriStr, setHijriStr] = useState('');
  const currentLocRef = useRef({ latitude: 23.8103, longitude: 90.4125 });
  const [prayerInfo, setPrayerInfo] = useState({
    currentName: 'আসর',
    currentTime: '৩:৪৫ PM',
    progress: 0.5,
    percent: 50,
    percentText: '৫০',
    remaining: '১৫ মি বাকি',
    nextName: 'মাগরিব',
    nextTime: '৫:১২ PM',
    nextRemaining: '',
  });
  const [acquaintances, setAcquaintances] = useState([]);
  const [recentDiaries, setRecentDiaries] = useState([]);
  const [popularArticles, setPopularArticles] = useState([]);
  const [userStats, setUserStats] = useState(null);
  const [showPrayerModal, setShowPrayerModal] = useState(false);
  const [localPrayerStats, setLocalPrayerStats] = useState({ today: 0, streak: 0 });
  const [prayerHistory, setPrayerHistory] = useState([]);
  const [diaryIndex, setDiaryIndex] = useState(0);
  const [duaIndex, setDuaIndex] = useState(0);
  const [homeDuas, setHomeDuas] = useState(HOME_DUAS);
  const diaryCarouselRef = useRef(null);
  const duaCarouselRef = useRef(null);
  const { token } = useAuth();

  // AI Summary States
  const [summaryLoading, setSummaryLoading] = useState({});
  const [articleSummaries, setArticleSummaries] = useState({});
  const [showSummaries, setShowSummaries] = useState({});

  const handleToggleSummary = async (articleId) => {
    if (articleSummaries[articleId]) {
      setShowSummaries(prev => ({ ...prev, [articleId]: !prev[articleId] }));
      return;
    }
    setSummaryLoading(prev => ({ ...prev, [articleId]: true }));
    setShowSummaries(prev => ({ ...prev, [articleId]: true }));
    try {
      const res = await articleService.getArticleSummary(token, articleId);
      setArticleSummaries(prev => ({ ...prev, [articleId]: res.summary }));
    } catch (e) {
      console.error('Error fetching summary:', e);
      setArticleSummaries(prev => ({ ...prev, [articleId]: 'সারসংক্ষেপ তৈরি করতে সমস্যা হয়েছে।' }));
    } finally {
      setSummaryLoading(prev => ({ ...prev, [articleId]: false }));
    }
  };

  // Hero background slideshow — মাদ্রাসার ছবি আগে, তারপর পানির ছবি
  const heroImages = [
    require('../../../assets/expo.icon/Assets/images/hero_bg_6.jpeg'),
    require('../../../assets/expo.icon/Assets/images/hero_bg_7.jpeg'),
    require('../../../assets/expo.icon/Assets/images/hero_bg_8.jpeg'),
    require('../../../assets/expo.icon/Assets/images/hero_bg_9.jpeg'),
    require('../../../assets/expo.icon/Assets/images/hero_bg_10.jpeg'),
    require('../../../assets/expo.icon/Assets/images/hero_water_bg.jpg'),
    require('../../../assets/expo.icon/Assets/images/hero_bg_2.jpg'),
    require('../../../assets/expo.icon/Assets/images/hero_bg_3.jpg'),
    require('../../../assets/expo.icon/Assets/images/hero_bg_4.jpg'),
    require('../../../assets/expo.icon/Assets/images/hero_bg_5.jpg'),
  ];
  const [currentHeroIndex, setCurrentHeroIndex] = useState(0);
  const heroFadeAnim = useRef(new Animated.Value(1)).current;

  // require() images are bundled locally, no prefetch needed

  useEffect(() => {
    const interval = setInterval(() => {
      // Fade out
      Animated.timing(heroFadeAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }).start(() => {
        // Change image at lowest opacity
        setCurrentHeroIndex((prev) => (prev + 1) % heroImages.length);
        // Fade in
        Animated.timing(heroFadeAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }).start();
      });
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const prayerNames = {
      fajr: 'ফজর',
      sunrise: 'সূর্যোদয় (মাকরূহ)',
      chast: 'চাশত (নফল)',
      zawal: 'জাওয়াল (মাকরূহ)',
      dhuhr: 'যোহর',
      asr: 'আসর',
      sunset: 'সূর্যাস্ত (মাকরূহ)',
      maghrib: 'মাগরিব',
      isha: 'এশা',
    };

    const defaultLoc = {
      latitude: 23.8103,
      longitude: 90.4125,
      city: 'ঢাকা',
    };

    const updateTimes = (lat, lon) => {
      const fullData = calculateFullPrayerData(lat, lon, 'bn');
      const pTimes = calculatePrayerTimes(lat, lon, 'bn');

      const currentKey = pTimes.currentWaqtKey;
      const nextKey = pTimes.nextPrayerKey;

      const currentTime = pTimes[currentKey] || pTimes.fajr;
      const nextTime = pTimes[nextKey] || pTimes.nextPrayerTime;

      // Accurate active waqt status & progress
      const activeWindow = fullData.prayerWindows[currentKey];
      const status = activeWindow ? getPrayerTimingStatus(activeWindow, new Date()) : null;

      let progress = 0;
      let percent = 0;
      let remainingStr = '';

      if (status && status.status === 'active') {
        percent = Math.min(100, Math.max(0, status.percent));
        progress = percent / 100;
        remainingStr = `${formatRemainingTime(status.remainingMinutes)} বাকি`;
      } else {
        const remainingMin = pTimes.remainingMinutes;
        remainingStr = remainingMin < 60
          ? `${toBengaliNumber(remainingMin)} মি বাকি`
          : `${toBengaliNumber(Math.floor(remainingMin / 60))} ঘ ${toBengaliNumber(remainingMin % 60)} মি বাকি`;
        progress = 0;
        percent = 0;
      }

      const nextRemainingStr = pTimes.remainingMinutes > 0
        ? `${formatRemainingTime(pTimes.remainingMinutes)} পরে`
        : '';

      setPrayerInfo({
        currentName: prayerNames[currentKey] || 'আসর',
        currentTime: currentTime,
        progress: progress,
        percent: percent,
        percentText: toBanglaDigits(percent),
        remaining: remainingStr,
        nextName: prayerNames[nextKey] || 'মাগরিব',
        nextTime: nextTime,
        nextRemaining: nextRemainingStr,
      });
    };

    async function loadLiveData() {
      const now = new Date();

      // Gregorian Date
      const options = { day: 'numeric', month: 'long', year: 'numeric' };
      setGregorianStr(now.toLocaleDateString('bn-BD', options));

      // Hijri Date
      setHijriStr(getHijriDate(now));

      // 1. First, try to load from cache
      let cachedLoc = null;
      try {
        const saved = await AsyncStorage.getItem('prayer_location');
        if (saved) {
          cachedLoc = JSON.parse(saved);
        }
      } catch (err) {
        console.log('Error reading cached location:', err);
      }

      const activeLoc = cachedLoc || defaultLoc;
      currentLocRef.current = activeLoc;
      updateTimes(activeLoc.latitude, activeLoc.longitude);

      // 2. Query live location in the background
      try {
        const liveLoc = await fetchCurrentLocation();
        if (liveLoc && liveLoc.latitude && liveLoc.longitude) {
          currentLocRef.current = liveLoc;
          updateTimes(liveLoc.latitude, liveLoc.longitude);
          // Save to cache
          await AsyncStorage.setItem('prayer_location', JSON.stringify({
            latitude: liveLoc.latitude,
            longitude: liveLoc.longitude,
            city: liveLoc.city || 'ঢাকা',
          }));
        }
      } catch (err) {
        console.log('Error updating live location:', err);
      }
    }

    loadLiveData();
    loadAcquaintances();
    loadRecentDiaries();
    loadPopularArticles();
    loadUserStats();
    getPrayerStats().then((pStats) => {
      setLocalPrayerStats({ today: pStats.today, streak: pStats.streak });
    }).catch((e) => {
      console.log('[Home] Failed to load prayer stats:', e.message);
    });
    getPrayerHistory(7).then(setPrayerHistory).catch((e) => console.log('[Home] Failed to load prayer history:', e.message));

    acquaintanceService.shouldShowReminder().then((shouldShow) => {
      if (shouldShow) {
        setTimeout(() => {
          router.push('/select-acquaintances');
        }, 1000);
      }
    }).catch((e) => console.log('[Home] reminder error:', e));

    const prayerTimer = setInterval(() => {
      if (currentLocRef.current) {
        updateTimes(currentLocRef.current.latitude, currentLocRef.current.longitude);
      }
    }, 30000);

    return () => clearInterval(prayerTimer);
  }, []);

  // Load user stats for progress cards
  const loadUserStats = async () => {
    try {
      const stats = await statsService.getUserStats(token);
      if (stats) {
        setUserStats(stats);
      }
    } catch (e) {
      console.log('[Home] Failed to load user stats:', e.message);
    }
  };

  // Load real-time prayer tracker stats
  const loadPrayerStats = async () => {
    try {
      const pStats = await getPrayerStats();
      setLocalPrayerStats({ today: pStats.today, streak: pStats.streak });
    } catch (e) {
      console.log('[Home] Failed to load prayer stats:', e.message);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadPrayerStats();
      getPrayerHistory(7).then(setPrayerHistory).catch(() => {});
      loadUserStats();
      loadAcquaintances();
    }, [token])
  );

  useEffect(() => {
    if (recentDiaries.length > 1) {
      const timer = setInterval(() => setDiaryIndex((current) => {
        const next = (current + 1) % recentDiaries.length;
        diaryCarouselRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      }), 5000);
      return () => clearInterval(timer);
    }
    return undefined;
  }, [recentDiaries.length]);

  useEffect(() => {
    if (homeDuas.length > 1) {
      const timer = setInterval(() => setDuaIndex((current) => {
        const next = (current + 1) % homeDuas.length;
        duaCarouselRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      }), 5000);
      return () => clearInterval(timer);
    }
    return undefined;
  }, [homeDuas.length]);

  // Load selected acquaintances
  const loadAcquaintances = async () => {
    const { selected } = await acquaintanceService.getSelectedAcquaintances();
    setAcquaintances(selected || []);
  };

  // Load recent diary entries
  const loadRecentDiaries = async () => {
    try {
      const diaries = await diaryService.getDiaries(token);
      if (diaries && diaries.length > 0) {
        setRecentDiaries(diaries.slice(0, 3)); // Show only 3 recent
      }
    } catch (e) {
      console.log('[Home] Failed to load diaries:', e.message);
    }
  };

  // Load popular articles (most liked)
  const loadPopularArticles = async () => {
    try {
      const result = await articleService.getArticles(token);
      if (result && result.results && result.results.length > 0) {
        // Sort by reaction_count and take top 3
        const sorted = [...result.results].sort((a, b) => (b.reaction_count || 0) - (a.reaction_count || 0));
        setPopularArticles(sorted.slice(0, 3));
      }
    } catch (e) {
      console.log('[Home] Failed to load articles:', e.message);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Navbar with Profile */}
      <TopNavbar />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingTop: 8, paddingBottom: 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Dynamic Futuristic Hero Card with Auto-Sliding Backgrounds */}
        <View style={[styles.heroOuterWrapper, DESIGN_VARIANT === 'refresh' && styles.refreshHeroOuter]}>
          <View style={[styles.heroCard, DESIGN_VARIANT === 'refresh' && styles.refreshHeroCard]}>
            {/* Animated Background Image — শুধু বর্তমান ইমেজ render, ghost effect নেই */}
            <AnimatedImageBackground
              key={currentHeroIndex}
              source={heroImages[currentHeroIndex]}
              style={[
                styles.heroBgImage,
                { opacity: heroFadeAnim },
              ]}
              imageStyle={styles.heroImageStyle}
              resizeMode="cover"
            />

            {/* Dark overlay for content readability */}
            <View style={[styles.heroOverlay, DESIGN_VARIANT === 'refresh' && styles.refreshHeroOverlay]}>
              <View style={styles.heroTopRow}>
                <View style={styles.heroZapBadge}>
                  <Image
                    source={require('../../../assets/expo.icon/Assets/images/icon.png')}
                    style={{ width: 40, height: 40, borderRadius: 10 }}
                    resizeMode="contain"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroBalanceLabel}>আজকের মূল প্রতিপাদ্য</Text>
                  <Text style={styles.heroBalanceValue}>আস-সুন্নাহ <Text style={styles.heroBalanceSub}>ডিজিটাল প্ল্যাটফর্ম</Text></Text>
                </View>
              </View>

              <Text style={{ color: '#CBD5E1', fontSize: 12, marginTop: 6, lineHeight: 16 }}>
                কুরআন ও সুন্নাহর সঠিক শিক্ষায় জীবনকে গড়ুন এবং দৈনন্দিন আমল রক্ষা করুন।
              </Text>

              <View style={styles.heroDivider} />

              {/* Date Row */}
              <View style={styles.dateRow}>
                <View style={styles.heroMetaItem}>
                  <View style={styles.heroMetaIconRow}>
                    <Ionicons name="calendar-outline" size={12} color="#60A5FA" />
                    <Text style={styles.heroMetaLabel}>তারিখ</Text>
                  </View>
                  <Text style={styles.heroMetaValueSmall}>{gregorianStr || 'আজকের তারিখ'}</Text>
                </View>

                <View style={styles.heroMetaItem}>
                  <View style={styles.heroMetaIconRow}>
                    <Ionicons name="moon-outline" size={12} color="#F472B6" />
                    <Text style={styles.heroMetaLabel}>হিজরী</Text>
                  </View>
                  <Text style={styles.heroMetaValueSmall}>{hijriStr || 'হিজরী তারিখ'}</Text>
                </View>
              </View>

              {/* Prayer Times Section - Current & Next */}
              <View style={styles.prayerSection}>
                {/* Current Prayer with Progress */}
                <View style={styles.prayerCard}>
                  <View style={styles.prayerHeader}>
                    <Ionicons name="radio-button-on" size={10} color="#34D399" />
                    <Text style={styles.prayerLabel}>বর্তমান ওয়াক্ত</Text>
                  </View>
                  <Text style={styles.prayerName}>{prayerInfo.currentName}</Text>
                  <Text style={styles.prayerTime}>{prayerInfo.currentTime}</Text>

                  {/* Progress Bar (Line Graph) */}
                  <View style={styles.progressContainer}>
                    <View style={styles.progressBarBg}>
                      <View
                        style={[
                          styles.progressBarFill,
                          { width: `${Math.max(3, Math.min(100, (prayerInfo.progress || 0) * 100))}%` },
                        ]}
                      />
                    </View>
                    <View style={styles.progressInfoRow}>
                      <Text style={styles.progressPercentText}>{prayerInfo.percentText}% সম্পন্ন</Text>
                      <Text style={styles.progressText}>{prayerInfo.remaining}</Text>
                    </View>
                  </View>
                </View>

                {/* Next Prayer */}
                <View style={styles.prayerCardNext}>
                  <View style={styles.prayerHeader}>
                    <Ionicons name="arrow-forward" size={10} color="#60A5FA" />
                    <Text style={styles.prayerLabelNext}>পরবর্তী ওয়াক্ত</Text>
                  </View>
                  <Text style={styles.prayerNameNext}>{prayerInfo.nextName}</Text>
                  <Text style={styles.prayerTimeNext}>{prayerInfo.nextTime}</Text>
                  {!!prayerInfo.nextRemaining && (
                    <Text style={styles.prayerNextRemainingText}>{prayerInfo.nextRemaining}</Text>
                  )}
                </View>
              </View>

              {/* Dot Indicators */}
              <View style={styles.heroDotsRow}>
                {heroImages.map((_, index) => (
                  <View
                    key={index}
                    style={[
                      styles.heroDot,
                      index === currentHeroIndex ? styles.heroDotActive : styles.heroDotInactive,
                    ]}
                  />
                ))}
              </View>
            </View>
          </View>
        </View>

        {/* Acquaintance Carousel */}
        <AcquaintanceCarousel acquaintances={acquaintances} />

        {/* Favorite Ustads Showcase */}
        <FavoriteUstadsSection />

        {/* Quick Stats Grid - Tailwind Glassmorphic Card Style */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>আপনার অগ্রগতি</Text>

        <LinearGradient
          colors={isDark ? ['#102A43', '#0F172A'] : ['#F0FDF9', '#FFFFFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.progressChartCard, { borderColor: colors.cardBorder }]}
        >
          <View style={styles.progressChartHeader}>
            <View style={styles.progressChartHeadingRow}>
              <View style={[styles.progressChartIcon, { backgroundColor: `${colors.primary}18` }]}>
                <Ionicons name="trending-up" size={19} color={colors.primary} />
              </View>
              <View>
                <Text style={[styles.progressChartTitle, { color: colors.text }]}>সালাতের অগ্রগতি</Text>
                <Text style={[styles.progressChartSubtitle, { color: colors.textSecondary }]}>গত ৭ দিনের বাস্তব হিসাব</Text>
              </View>
            </View>
            <View style={[styles.progressChartValuePill, { backgroundColor: `${colors.primary}18` }]}>
              <Text style={[styles.progressChartValue, { color: colors.primary }]}>{toBengaliNumber(localPrayerStats.today)}/৫</Text>
              <Text style={[styles.progressChartValueLabel, { color: colors.textSecondary }]}>আজ</Text>
            </View>
          </View>
          <View style={[styles.chartPanel, { backgroundColor: isDark ? 'rgba(2, 6, 23, 0.28)' : 'rgba(255,255,255,0.72)', borderColor: `${colors.primary}18` }]}>
            <PrayerLineChart width={Math.max(220, screenWidth - 72)} data={prayerHistory.length ? prayerHistory : Array.from({ length: 7 }, (_, index) => ({ date: `empty-${index}`, label: '', count: 0 }))} colors={colors} />
          </View>
          <View style={styles.progressChartFooter}>
            <View style={styles.progressChartStreak}><Ionicons name="flame" size={14} color="#F59E0B" /><Text style={[styles.progressChartFooterText, { color: colors.textSecondary }]}>স্ট্রীক: {toBengaliNumber(localPrayerStats.streak)} দিন</Text></View>
            <TouchableOpacity onPress={() => setShowPrayerModal(true)}><Text style={[styles.progressChartLink, { color: colors.primary }]}>বিস্তারিত দেখুন</Text></TouchableOpacity>
          </View>
        </LinearGradient>

        <View style={styles.statsGrid}>
          {/* Card 1: Blue Glow - Diary Stats */}
          <View style={[styles.statOuterCard, { backgroundColor: colors.blueCardBg, borderColor: colors.blueCardBorder }]}>
            <View style={[styles.statInnerCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <View style={[styles.statIconBadge, { backgroundColor: 'rgba(37, 99, 235, 0.12)', borderColor: 'rgba(37, 99, 235, 0.25)' }]}>
                <Ionicons name="book-outline" size={22} color="#2563EB" />
              </View>
              <Text style={[styles.statCardTitle, { color: colors.textSecondary }]}>ডায়েরি</Text>
              <Text style={[styles.statCardValue, { color: colors.text }]}>
                {toBengaliNumber(userStats?.diary?.total || 0)} টি
              </Text>
              <View style={[styles.statSubPill, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                <Text style={[styles.statSubPillText, { color: colors.textSecondary }]}>
                  এই সপ্তাহে: {toBengaliNumber(userStats?.diary?.weekly || 0)}
                </Text>
              </View>
            </View>
          </View>

          {/* Card 2: Purple Glow - Article Stats */}
          <View style={[styles.statOuterCard, { backgroundColor: colors.purpleCardBg, borderColor: colors.purpleCardBorder }]}>
            <View style={[styles.statInnerCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <View style={[styles.statIconBadge, { backgroundColor: 'rgba(147, 51, 234, 0.12)', borderColor: 'rgba(147, 51, 234, 0.25)' }]}>
                <Ionicons name="document-text-outline" size={22} color="#9333EA" />
              </View>
              <Text style={[styles.statCardTitle, { color: colors.textSecondary }]}>আর্টিকেল</Text>
              <Text style={[styles.statCardValue, { color: colors.text }]}>
                {toBengaliNumber(userStats?.article?.read || 0)} টি পড়া
              </Text>
              <View style={[styles.statSubPill, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                <Text style={[styles.statSubPillText, { color: colors.textSecondary }]}>
                  লাইক: {toBengaliNumber(userStats?.article?.liked || 0)}
                </Text>
              </View>
            </View>
          </View>

          {/* Card 3: Emerald Glow - Interactive Prayer Stats */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setShowPrayerModal(true)}
            style={[styles.statOuterCard, { backgroundColor: colors.emeraldCardBg, borderColor: colors.emeraldCardBorder }]}
          >
            <View style={[styles.statInnerCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <View style={[styles.statIconBadge, { backgroundColor: 'rgba(5, 150, 105, 0.12)', borderColor: 'rgba(5, 150, 105, 0.25)' }]}>
                <Ionicons name="time-outline" size={22} color="#059669" />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <Text style={[styles.statCardTitle, { color: colors.textSecondary }]}>সালাত</Text>
                <Ionicons name="chevron-forward" size={13} color={colors.textMuted} />
              </View>
              <Text style={[styles.statCardValue, { color: colors.text }]}>
                {toBengaliNumber(localPrayerStats.today || userStats?.prayer?.today || 0)}/৫ ওয়াক্ত
              </Text>
              <View style={[styles.statSubPill, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                <Text style={[styles.statSubPillText, { color: colors.textSecondary }]}>
                  স্ট্রীক: {toBengaliNumber(localPrayerStats.streak || userStats?.prayer?.streak || 0)} দিন
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          {/* Card 4: Amber Glow - Social Stats */}
          <View style={[styles.statOuterCard, { backgroundColor: colors.amberCardBg, borderColor: colors.amberCardBorder }]}>
            <View style={[styles.statInnerCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <View style={[styles.statIconBadge, { backgroundColor: 'rgba(217, 119, 6, 0.12)', borderColor: 'rgba(217, 119, 6, 0.25)' }]}>
                <Ionicons name="people-outline" size={22} color="#D97706" />
              </View>
              <Text style={[styles.statCardTitle, { color: colors.textSecondary }]}>সামাজিক</Text>
              <Text style={[styles.statCardValue, { color: colors.text }]}>
                {toBengaliNumber(userStats?.social?.followers || 0)} ফলোয়ার
              </Text>
              <View style={[styles.statSubPill, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
                <Text style={[styles.statSubPillText, { color: colors.textSecondary }]}>
                  ফলোয়িং: {toBengaliNumber(userStats?.social?.following || 0)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <HadithRecitationCarousel />

        {recentDiaries.length > 0 ? (
          <View style={[styles.carouselBlock, { backgroundColor: colors.card, borderColor: colors.cardBorder }] }>
            <View style={styles.carouselHeader}><Text style={[styles.carouselTitle, { color: colors.text }]}>ডায়েরি</Text></View>
            <FlatList
              ref={diaryCarouselRef}
              data={recentDiaries}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(event) => setDiaryIndex(Math.round(event.nativeEvent.contentOffset.x / (screenWidth - 52)))}
              getItemLayout={(_, index) => ({ length: screenWidth - 52, offset: (screenWidth - 52) * index, index })}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item: diary }) => (
                <TouchableOpacity style={[styles.carouselItem, { width: screenWidth - 52 }]} onPress={() => router.push({ pathname: '/diary-detail', params: { id: diary.id, title: diary.title, content: diary.content, tag: diary.tag, emoji: diary.emoji, date_display: diary.date_display } })}>
                  <Text style={styles.carouselEmoji}>{diary.emoji || '📝'}</Text>
                  <Text style={[styles.carouselItemTitle, { color: colors.text }]} numberOfLines={1}>{diary.title}</Text>
                  <Text style={[styles.carouselItemText, { color: colors.textSecondary }]} numberOfLines={3}>{diary.content}</Text>
                  <Text style={[styles.carouselItemDate, { color: colors.textMuted }]}>{diary.date_display || diary.created_at}</Text>
                </TouchableOpacity>
              )}
            />
            <View style={styles.carouselDots}>{recentDiaries.map((diary, index) => <View key={diary.id} style={[styles.carouselDot, { backgroundColor: index === diaryIndex ? colors.primary : colors.cardBorder }]} />)}</View>
          </View>
        ) : null}

        {false && <>
        {/* পুরোনো ডায়েরি তালিকা */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>📔 সর্বশেষ ডায়েরি</Text>

        {recentDiaries.length > 0 ? (
          recentDiaries.map((diary) => {
            const tagColor = diary.tag === 'আমল' ? '#2563EB' :
              diary.tag === 'নামাজ' ? '#9333EA' :
                diary.tag === 'কুরআন' ? '#059669' :
                  diary.tag === 'দোয়া' ? '#D97706' :
                    diary.tag === 'ইলম' ? '#EC4899' : '#6B7280';
            return (
              <TouchableOpacity
                key={diary.id}
                activeOpacity={0.85}
                onPress={() => router.push({ pathname: '/diary-detail', params: { id: diary.id, title: diary.title, content: diary.content, tag: diary.tag, emoji: diary.emoji, date_display: diary.date_display } })}
                style={[styles.streamCard, { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1 }]}
              >
                <View style={[styles.streamStripe, { backgroundColor: tagColor }]} />
                <View style={styles.streamCardContent}>
                  <View style={styles.streamTopRow}>
                    <View style={styles.streamTitleGroup}>
                      <Text style={{ fontSize: 18 }}>{diary.emoji || '📝'}</Text>
                      <Text style={[styles.streamTitle, { color: colors.text }]} numberOfLines={1}>{diary.title}</Text>
                    </View>
                    <Text style={[styles.streamTime, { color: colors.textMuted }]}>{diary.date_display}</Text>
                  </View>
                  <View style={[styles.streamMetaRow, { backgroundColor: colors.inputBg }]}>
                    <Ionicons name="document-text-outline" size={14} color={tagColor} />
                    <Text style={[styles.streamTokenText, { color: colors.textSecondary, flex: 1 }]} numberOfLines={2}>
                      {diary.content}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        ) : (
          <View style={[styles.emptyMiniCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Text style={{ fontSize: 24 }}>📔</Text>
            <Text style={[styles.emptyMiniText, { color: colors.textSecondary }]}>এখনো কোনো ডায়েরি লেখা হয়নি</Text>
          </View>
        )}
        </>}

        {false && <>
        {/* পুরোনো আজকের হাদীস section */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>📖 আজকের হাদীস</Text>
        <View style={[styles.dailyCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={[styles.dailyCardIcon, { backgroundColor: 'rgba(5, 150, 105, 0.1)', borderColor: 'rgba(5, 150, 105, 0.2)' }]}>
            <Ionicons name="book-outline" size={24} color="#059669" />
          </View>
          <View style={styles.dailyCardContent}>
            <Text style={[styles.dailyCardTitle, { color: colors.text }]} numberOfLines={2}>
              রাসূলুল্লাহ (সাঃ) বলেছেন: "তোমাদের মধ্যে সর্বোত্তম সেই ব্যক্তি যে কুরআন শিক্ষা করে এবং অন্যকে শিক্ষা দেয়।"
            </Text>
            <Text style={[styles.dailyCardSource, { color: colors.textSecondary }]}>- সহীহ বুখারী</Text>
          </View>
          <TouchableOpacity
            style={[styles.dailyCardBtn, { backgroundColor: colors.emeraldCardBg, borderColor: colors.emeraldCardBorder }]}
            onPress={() => router.push('/muhaddisin')}
          >
            <Ionicons name="arrow-forward" size={16} color="#059669" />
            <Text style={[styles.dailyCardBtnText, { color: '#059669' }]}>বিস্তারিত</Text>
          </TouchableOpacity>
        </View>
        </>}

        <View style={[styles.carouselBlock, { backgroundColor: colors.card, borderColor: colors.cardBorder }] }>
          <View style={styles.carouselHeader}><Text style={[styles.carouselTitle, { color: colors.text }]}>দোয়া</Text></View>
          <FlatList
            ref={duaCarouselRef}
            data={homeDuas}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(event) => setDuaIndex(Math.round(event.nativeEvent.contentOffset.x / (screenWidth - 52)))}
            getItemLayout={(_, index) => ({ length: screenWidth - 52, offset: (screenWidth - 52) * index, index })}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item: dua }) => (
                <TouchableOpacity style={[styles.carouselItem, { width: screenWidth - 52 }]} onPress={() => router.push('/doya')}>
                <Ionicons name="hand-left-outline" size={22} color="#2563EB" />
                <Text style={[styles.carouselItemTitle, { color: colors.text }]} numberOfLines={1}>{dua.title}</Text>
                <Text style={[styles.carouselArabic, { color: colors.text }]} numberOfLines={2}>{dua.arabic}</Text>
                <Text style={[styles.carouselItemText, { color: colors.textSecondary }]} numberOfLines={2}>{dua.meaning}</Text>
              </TouchableOpacity>
            )}
          />
          <View style={styles.carouselDots}>
            <Text style={[styles.carouselPageText, { color: colors.textMuted }]}>{toBengaliNumber(duaIndex + 1)} / {toBengaliNumber(homeDuas.length)}</Text>
          </View>
        </View>

        {false && <>
        {/* পুরোনো hardcoded দোয়া */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>🤲 আজকের দোয়া</Text>
        <View style={[styles.dailyCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={[styles.dailyCardIcon, { backgroundColor: 'rgba(37, 99, 235, 0.1)', borderColor: 'rgba(37, 99, 235, 0.2)' }]}>
            <Ionicons name="hand-left-outline" size={24} color="#2563EB" />
          </View>
          <View style={styles.dailyCardContent}>
            <Text style={[styles.dailyCardTitle, { color: colors.text }]} numberOfLines={2}>
              ঘুম থেকে ওঠার দোয়া: আলহামদু লিল্লা-হিল্লাযী আহ্ইয়া-না- বা'দা মা- আমা-তানা- ওয়া ইলাইহিন্ নুশূ-র।
            </Text>
            <Text style={[styles.dailyCardSource, { color: colors.textSecondary }]}>অর্থ: সকল প্রশংসা সেই আল্লাহর জন্য, যিনি আমাদেরকে মৃত্যুর পর জীবন দান করেছেন।</Text>
          </View>
          <TouchableOpacity
            style={[styles.dailyCardBtn, { backgroundColor: colors.blueCardBg, borderColor: colors.blueCardBorder }]}
            onPress={() => router.push('/doya')}
          >
            <Ionicons name="arrow-forward" size={16} color="#2563EB" />
            <Text style={[styles.dailyCardBtnText, { color: '#2563EB' }]}>বিস্তারিত</Text>
          </TouchableOpacity>
        </View>
        </>}

        {/* জনপ্রিয় আর্টিকেল / বার */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>🔥 জনপ্রিয় আর্টিকেল</Text>

        {popularArticles.length > 0 ? (
          popularArticles.map((article) => (
            <TouchableOpacity
              key={article.id}
              activeOpacity={0.9}
              onPress={() => router.push({ pathname: '/article-detail', params: { id: article.id } })}
              style={[styles.articleCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
            >
              {/* User Profile Header */}
              {article.user && (
                <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 0.5, borderBottomColor: colors.cardBorder }}>
                  {article.user.profile_image ? (
                    <Image source={{ uri: getImageUri(article.user.profile_image) }} style={{ width: 36, height: 36, borderRadius: 18, marginRight: 8 }} />
                  ) : (
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryBg, justifyContent: 'center', alignItems: 'center', marginRight: 8 }}>
                      <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 14 }}>
                        {getUserName(article.user).charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View>
                    <Text style={{ fontWeight: '700', fontSize: 14, color: colors.text }}>
                      {getUserName(article.user)}
                    </Text>
                    {article.created_at && (
                      <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 1 }}>
                        {new Date(article.created_at).toLocaleDateString('bn-BD')}
                      </Text>
                    )}
                  </View>
                </View>
              )}
              {/* Article Image - বড় */}
              {article.image && (
                <ImageBackground
                  source={{ uri: getImageUri(article.image) }}
                  style={styles.articleCardImage}
                  imageStyle={{ borderRadius: 0 }}
                  resizeMode="cover"
                >
                  <View style={styles.articleImageOverlay}>
                    <View style={styles.articleLikeBadge}>
                      <Ionicons name="heart" size={14} color="#fff" />
                      <Text style={styles.articleLikeText}>
                        {articleService.formatCount(article.reaction_count || 0)}
                      </Text>
                    </View>
                  </View>
                </ImageBackground>
              )}

              {/* Article Content */}
              <View style={styles.articleCardContent}>
                {/* Stats Row - না থাকলে image এর উপরে দেখাও */}
                {!article.image && (
                  <View style={styles.articleStatsTop}>
                    <View style={styles.articleLikeBadgeSmall}>
                      <Ionicons name="heart" size={12} color="#EF4444" />
                      <Text style={[styles.articleStatsText, { color: colors.textSecondary }]}>
                        {articleService.formatCount(article.reaction_count || 0)}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Header Row with Content Preview & AI Sparkles Icon */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                  <Text style={[styles.articleCardTitle, { color: colors.text, flex: 1, marginRight: 8 }]} numberOfLines={2}>
                    {stripMarkdown(article.content) || 'আর্টিকেল'}
                  </Text>
                  <TouchableOpacity 
                    onPress={() => handleToggleSummary(article.id)}
                    style={{ padding: 6, borderRadius: 20, backgroundColor: isDark ? 'rgba(99, 102, 241, 0.2)' : 'rgba(99, 102, 241, 0.08)' }}
                  >
                    <Ionicons 
                      name={showSummaries[article.id] ? "sparkles" : "sparkles-outline"} 
                      size={16} 
                      color="#6366F1" 
                    />
                  </TouchableOpacity>
                </View>

                {/* AI Summary Card */}
                {showSummaries[article.id] && (
                  <View style={{
                    marginTop: 4,
                    marginBottom: 8,
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: isDark ? 'rgba(99, 102, 241, 0.12)' : 'rgba(99, 102, 241, 0.05)',
                    borderLeftWidth: 3,
                    borderLeftColor: '#6366F1',
                  }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                      <Ionicons name="sparkles" size={12} color="#6366F1" style={{ marginRight: 4 }} />
                      <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#6366F1', letterSpacing: 0.5 }}>DEEPSEEK AI SUMMARY</Text>
                    </View>
                    {summaryLoading[article.id] ? (
                      <ActivityIndicator size="small" color="#6366F1" style={{ alignSelf: 'flex-start', marginTop: 4 }} />
                    ) : (
                      <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 18 }}>
                        {articleSummaries[article.id]}
                      </Text>
                    )}
                  </View>
                )}

                {/* Bottom Stats */}
                <View style={[styles.articleStatsRow, { borderTopColor: colors.cardBorder }]}>
                  <View style={styles.articleStatsLeft}>
                    <View style={styles.articleStatItem}>
                      <Ionicons name="heart-outline" size={14} color="#EF4444" />
                      <Text style={[styles.articleStatText, { color: colors.textMuted }]}>
                        {articleService.formatCount(article.reaction_count || 0)}
                      </Text>
                    </View>
                    <View style={styles.articleStatItem}>
                      <Ionicons name="chatbubble-outline" size={14} color="#2563EB" />
                      <Text style={[styles.articleStatText, { color: colors.textMuted }]}>
                        {articleService.formatCount(article.comment_count || 0)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.articleStatItem}>
                    <Ionicons name="eye-outline" size={14} color="#059669" />
                    <Text style={[styles.articleStatText, { color: colors.textMuted }]}>
                      {articleService.formatCount(article.view_count || 0)}
                    </Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))
        ) : (
          <View style={[styles.emptyMiniCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Text style={{ fontSize: 24 }}>📰</Text>
            <Text style={[styles.emptyMiniText, { color: colors.textSecondary }]}>এখনো কোনো আর্টিকেল নেই</Text>
          </View>
        )}

        {/* Prayer Check Modal */}
        <PrayerCheckModal
          visible={showPrayerModal}
          onClose={() => setShowPrayerModal(false)}
          onUpdate={({ today, streak }) => {
            setLocalPrayerStats({ today, streak });
          }}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    borderLeftWidth: 6,
    borderLeftColor: '#EC4899', // Matching border-l-8 border-pink-500 from code snippet
    marginHorizontal: 16,
    borderRadius: 4,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitleGroup: {
    flex: 1,
  },
  greeting: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  userName: {
    fontSize: 22,
    fontWeight: '900',
    marginTop: 2,
    fontStyle: 'italic',
    letterSpacing: -0.5,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#EC4899',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  heroOuterWrapper: {
    borderRadius: 24,
    marginBottom: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  refreshHeroOuter: {
    shadowColor: '#064735',
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 6,
  },
  heroCard: {
    borderRadius: 24,
    height: 320,
    position: 'relative',
    overflow: 'hidden',
  },
  refreshHeroCard: {
    borderRadius: 28,
  },
  heroBgImage: {
    borderRadius: 24,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroImageStyle: {
    borderRadius: 24,
  },
  heroOverlay: {
    padding: 16,
    paddingTop: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderRadius: 24,
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
  refreshHeroOverlay: {
    backgroundColor: 'rgba(4, 50, 37, 0.60)',
  },
  heroDotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    gap: 5,
  },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  heroDotActive: {
    backgroundColor: '#FFFFFF',
    width: 20,
    borderRadius: 3.5,
  },
  heroDotInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  heroZapBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBalanceLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#94A3B8',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  heroBalanceValue: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  heroBalanceSub: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginVertical: 10,
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  heroMetaItem: {
    flexDirection: 'column',
  },
  heroMetaIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  heroMetaLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  heroMetaValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroBadgeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  heroBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#34D399',
  },
  // Prayer Section Styles
  prayerSection: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  prayerCard: {
    flex: 1,
    backgroundColor: 'rgba(52, 211, 153, 0.1)',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.2)',
  },
  prayerCardNext: {
    flex: 1,
    backgroundColor: 'rgba(96, 165, 250, 0.1)',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.2)',
  },
  prayerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  prayerLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#34D399',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  prayerLabelNext: {
    fontSize: 9,
    fontWeight: '700',
    color: '#60A5FA',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  prayerName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  prayerNameNext: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  prayerTime: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
    marginBottom: 6,
  },
  prayerTimeNext: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  progressContainer: {
    marginTop: 6,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#34D399',
    borderRadius: 3,
  },
  progressInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressPercentText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#CBD5E1',
  },
  progressText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#34D399',
  },
  prayerNextRemainingText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#60A5FA',
    marginTop: 6,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  heroMetaValueSmall: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    marginTop: 20,
    marginBottom: 12,
    fontStyle: 'italic',
    textTransform: 'uppercase',
    letterSpacing: -0.3,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 8,
  },
  statOuterCard: {
    width: '47%',
    borderRadius: 28,
    padding: 4,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 5,
  },
  statInnerCard: {
    borderRadius: 24,
    padding: 15,
    minHeight: 142,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  statIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statCardTitle: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  statCardValue: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  progressChartCard: {
    borderRadius: 26,
    borderWidth: 1,
    padding: 15,
    marginBottom: 18,
    shadowColor: '#0f766e',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4,
    overflow: 'hidden',
  },
  progressChartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressChartHeadingRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  progressChartIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  progressChartTitle: { fontSize: 16, fontWeight: '900' },
  progressChartSubtitle: { fontSize: 11, marginTop: 2 },
  progressChartValue: { fontSize: 20, fontWeight: '900' },
  progressChartValuePill: { alignItems: 'center', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  progressChartValueLabel: { fontSize: 9, fontWeight: '700', marginTop: -2 },
  chartPanel: { borderRadius: 18, borderWidth: 1, paddingTop: 8, paddingRight: 4, marginTop: 14, overflow: 'hidden' },
  lineChartWrap: { flexDirection: 'row', height: 160 },
  lineChart: { width: 300, height: 150, position: 'relative' },
  chartGridLine: { position: 'absolute', left: 22, right: 8, height: 1, opacity: 0.7 },
  chartLine: { position: 'absolute', height: 3, borderRadius: 3, transformOrigin: 'left center' },
  chartPointGlow: { position: 'absolute', width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  chartPoint: { width: 9, height: 9, borderRadius: 5, borderWidth: 2 },
  chartLabelsRow: { position: 'absolute', left: 22, right: 8, bottom: 0, flexDirection: 'row', justifyContent: 'space-between' },
  chartLabel: { fontSize: 8 },
  chartScale: { height: 150, justifyContent: 'space-between', paddingVertical: 3 },
  chartScaleText: { fontSize: 9 },
  progressChartFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  progressChartStreak: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  progressChartFooterText: { fontSize: 11, fontWeight: '700' },
  progressChartLink: { fontSize: 11, fontWeight: '800' },
  carouselBlock: { borderRadius: 18, borderWidth: 1, marginTop: 8, marginBottom: 18, overflow: 'hidden' },
  carouselHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 2 },
  carouselTitle: { fontSize: 16, fontWeight: '900' },
  carouselItem: { width: 330, padding: 14, minHeight: 132 },
  carouselEmoji: { fontSize: 20, marginBottom: 3 },
  carouselItemTitle: { fontSize: 15, fontWeight: '800', marginBottom: 5 },
  carouselItemText: { fontSize: 12, lineHeight: 19 },
  carouselArabic: { fontSize: 16, lineHeight: 25, marginVertical: 4, textAlign: 'right' },
  carouselItemDate: { fontSize: 10, marginTop: 7 },
  carouselDots: { flexDirection: 'row', justifyContent: 'center', gap: 5, paddingBottom: 10 },
  carouselDot: { width: 6, height: 6, borderRadius: 3 },
  carouselPageText: { fontSize: 10, fontWeight: '700' },
  statSubPill: {
    marginTop: 10,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  statSubPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  streamCard: {
    borderRadius: 18,
    marginBottom: 12,
    overflow: 'hidden',
    flexDirection: 'row',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
  },
  streamStripe: {
    width: 5,
    height: '100%',
  },
  streamCardContent: {
    flex: 1,
    padding: 14,
  },
  streamTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  streamTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  streamTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  streamTypeBadge: {
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: 'hidden',
  },
  streamTime: {
    fontSize: 11,
    fontWeight: '600',
  },
  streamMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 12,
  },
  streamTokenText: {
    fontSize: 12,
    fontWeight: '600',
  },
  streamTokenDivider: {
    width: 1,
    height: 14,
    backgroundColor: 'rgba(148, 163, 184, 0.3)',
  },
  streamLikeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(236, 72, 153, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  streamLikeCount: {
    fontSize: 11,
    fontWeight: '700',
  },
  streamImage: {
    width: '100%',
    height: 120,
    borderRadius: 10,
    marginBottom: 10,
  },
  emptyMiniCard: {
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    marginBottom: 12,
  },
  emptyMiniText: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
    textAlign: 'center',
  },
  // Article Card - Facebook style বড় কার্ড
  articleCard: {
    borderRadius: 16,
    marginBottom: 14,
    overflow: 'hidden',
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  articleCardImage: {
    width: '100%',
    height: 200,
  },
  articleImageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    padding: 12,
    backgroundColor: 'rgba(0,0,0,0.15)',
  },
  articleLikeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  articleLikeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  articleCardContent: {
    padding: 14,
  },
  articleStatsTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  articleLikeBadgeSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  articleStatsText: {
    fontSize: 12,
    fontWeight: '600',
  },
  articleCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 22,
    marginBottom: 12,
  },
  articleStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  articleStatsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  articleStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  articleStatText: {
    fontSize: 12,
    fontWeight: '600',
  },
  // Daily Card (আজকের হাদীস / আজকের দোয়া)
  dailyCard: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dailyCardIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dailyCardContent: {
    flex: 1,
  },
  dailyCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
    marginBottom: 4,
  },
  dailyCardSource: {
    fontSize: 11,
    fontWeight: '600',
    fontStyle: 'italic',
  },
  dailyCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  dailyCardBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
