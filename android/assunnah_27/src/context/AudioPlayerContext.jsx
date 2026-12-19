import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, Image, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View, useColorScheme } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { File as ExpoFile } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePathname, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/theme';
import { getImageUri } from '../utils/image';

const AudioPlayerContext = createContext(null);
const RATE_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

const fileName = (url) => {
  if (!url) return '';
  const clean = decodeURIComponent(url.split('?')[0]);
  return clean.substring(clean.lastIndexOf('/') + 1) || `recitation-${Date.now()}.mp3`;
};

export function AudioPlayerProvider({ children }) {
  const playerRef = useRef(null);
  const playRef = useRef(null);
  const queueRef = useRef([]);
  const downloadTasksRef = useRef({});
  const [current, setCurrent] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [error, setError] = useState(null);
  const [downloaded, setDownloaded] = useState({});
  const [downloadProgress, setDownloadProgress] = useState({});
  const [isDownloading, setIsDownloading] = useState({});
  const [miniVisible, setMiniVisible] = useState(true);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true }).catch(() => {});
    return () => {
      playerRef.current?.pause();
      playerRef.current?.release();
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getAllKeys().then(async (keys) => {
      const downloadKeys = keys.filter((key) => key.startsWith('@hadith_download_'));
      const entries = await AsyncStorage.multiGet(downloadKeys);
      const verified = {};
      await Promise.all(entries.map(async ([key, value]) => {
        try {
          const saved = value ? JSON.parse(value) : null;
          const info = saved?.uri ? await FileSystem.getInfoAsync(saved.uri) : null;
          if (saved?.uri && saved?.size > 0 && info?.exists && Number(info.size || 0) === Number(saved.size)) {
            verified[key.replace('@hadith_download_', '')] = saved.uri;
          }
        } catch (_error) {}
      }));
      if (mounted && Object.keys(verified).length) setDownloaded(verified);
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  const stop = useCallback(() => {
    playerRef.current?.pause();
    playerRef.current?.release();
    playerRef.current = null;
    setIsPlaying(false);
    setIsBuffering(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  const getLocalUri = useCallback(async (item) => {
    const remote = item?.media_url;
    if (!remote) return null;
    const name = fileName(remote);
    const uri = `${FileSystem.documentDirectory}hadith-recitations/${name}`;
    try {
      const info = await FileSystem.getInfoAsync(uri);
      const marker = await AsyncStorage.getItem(`@hadith_download_${item.id}`);
      const saved = marker ? JSON.parse(marker) : null;
      const savedSize = Number(saved?.size || 0);
      if (info.exists && saved?.mediaUrl === remote && savedSize > 0 && Number(info.size || 0) === savedSize) {
        setDownloaded((prev) => ({ ...prev, [item.id]: uri }));
        return uri;
      }
    } catch (_error) {}
    return remote;
  }, []);

  const play = useCallback(async (item, queue = []) => {
    if (!item?.media_url || item.media_type !== 'audio') return;
    if (current?.id === item.id && playerRef.current) {
      setMiniVisible(true);
      if (isPlaying) {
        playerRef.current.pause();
        setIsPlaying(false);
      } else {
        playerRef.current.play();
        setIsPlaying(true);
      }
      return;
    }
    stop();
    setError(null);
    queueRef.current = queue.filter((entry) => entry.media_type === 'audio');
    setCurrent(item);
    setMiniVisible(true);
    try {
      const uri = downloaded[item.id] || await getLocalUri(item);
      const player = createAudioPlayer({ uri }, { updateInterval: 250 });
      playerRef.current = player;
      player.setPlaybackRate(playbackRate);
      player.setActiveForLockScreen?.(true, {
        title: item.title,
        artist: item.qari || item.ustad || 'আস-সুন্নাহ',
        albumTitle: item.kitab || 'হাদিস ইবারত',
      });
      player.addListener('playbackStatusUpdate', (status) => {
        setIsPlaying(Boolean(status.playing));
        setIsBuffering(Boolean(status.isBuffering));
        setCurrentTime(Number(status.currentTime || 0));
        setDuration(Number(status.duration || 0));
        if (status.error) setError(status.error);
        if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration)) {
          const index = queueRef.current.findIndex((entry) => entry.id === item.id);
          const next = index >= 0 ? queueRef.current[index + 1] : null;
          if (next) playRef.current?.(next, queueRef.current);
        }
      });
      const initialStatus = player.currentStatus;
      if (initialStatus) {
        setIsBuffering(Boolean(initialStatus.isBuffering));
        setDuration(Number(initialStatus.duration || 0));
      }
      player.play();
      setIsPlaying(true);
    } catch (_error) {
      setError('এই অডিওটি চালু করা যাচ্ছে না।');
      setIsPlaying(false);
    }
  }, [current, downloaded, getLocalUri, isPlaying, playbackRate, stop]);

  const closePlayer = useCallback(() => {
    stop();
    queueRef.current = [];
    setCurrent(null);
    setError(null);
    setMiniVisible(false);
  }, [stop]);

  useEffect(() => {
    playRef.current = play;
  }, [play]);

  const seekTo = useCallback((seconds) => {
    if (!playerRef.current || !Number.isFinite(seconds)) return;
    playerRef.current.seekTo(Math.max(0, Math.min(seconds, duration || seconds)));
    setCurrentTime(Math.max(0, Math.min(seconds, duration || seconds)));
  }, [duration]);

  const seekBy = useCallback((seconds) => seekTo(currentTime + seconds), [currentTime, seekTo]);

  const setPlaybackRate = useCallback((rate) => {
    const next = RATE_OPTIONS.includes(rate) ? rate : 1;
    setPlaybackRateState(next);
    if (playerRef.current) playerRef.current.setPlaybackRate(next);
  }, []);

  const download = useCallback(async (item) => {
    if (!item?.media_url) return null;
    if (!FileSystem.documentDirectory) {
      Alert.alert('Download ব্যর্থ', 'এই ডিভাইসে ফাইল সংরক্ষণের জায়গা পাওয়া যায়নি।');
      return null;
    }
    const dir = `${FileSystem.documentDirectory}hadith-recitations/`;
    const uri = `${dir}${fileName(item.media_url)}`;
    if (downloadTasksRef.current[item.id]) return downloadTasksRef.current[item.id];

    const taskPromise = (async () => {
    try {
      const dirInfo = await FileSystem.getInfoAsync(dir);
      if (!dirInfo.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });

      const existing = await FileSystem.getInfoAsync(uri);
      const marker = await AsyncStorage.getItem(`@hadith_download_${item.id}`);
      const saved = marker ? JSON.parse(marker) : null;
      const savedSize = Number(saved?.size || 0);
      if (existing.exists && saved?.mediaUrl === item.media_url && savedSize > 0 && Number(existing.size || 0) === savedSize) {
        setDownloaded((prev) => ({ ...prev, [item.id]: uri }));
        setDownloadProgress((prev) => ({ ...prev, [item.id]: 1 }));
        return uri;
      }
      if (existing.exists) await FileSystem.deleteAsync(uri, { idempotent: true });

      setIsDownloading((prev) => ({ ...prev, [item.id]: true }));
      setDownloadProgress((prev) => ({ ...prev, [item.id]: 0 }));
      const resumable = FileSystem.createDownloadResumable(
        item.media_url,
        uri,
        {},
        (progress) => {
          const total = Number(progress.totalBytesExpectedToWrite || 0);
          const written = Number(progress.totalBytesWritten || 0);
          if (total > 0) setDownloadProgress((prev) => ({ ...prev, [item.id]: written / total }));
        },
      );
      const result = await resumable.downloadAsync();
      if (!result || (result.status && result.status !== 200 && result.status !== 206)) {
        throw new Error(`Download failed: ${result?.status || 'no response'}`);
      }
      const verified = await FileSystem.getInfoAsync(uri);
      if (!verified.exists || Number(verified.size || 0) <= 0) throw new Error('Downloaded file is empty');
      const finalSize = Number(verified.size || 0);
      setDownloaded((prev) => ({ ...prev, [item.id]: uri }));
      setDownloadProgress((prev) => ({ ...prev, [item.id]: 1 }));
      await AsyncStorage.setItem(`@hadith_download_${item.id}`, JSON.stringify({ uri, size: finalSize, mediaUrl: item.media_url }));
      return uri;
    } catch (_error) {
      Alert.alert('Download ব্যর্থ', 'আবার চেষ্টা করুন।');
      return null;
    } finally {
      setIsDownloading((prev) => ({ ...prev, [item.id]: false }));
      delete downloadTasksRef.current[item.id];
    }
    })();
    downloadTasksRef.current[item.id] = taskPromise;
    return taskPromise;
  }, []);

  const saveToDevice = useCallback(async (item) => {
    if (!item?.media_url) return false;
    try {
      const localUri = downloaded[item.id] || await download(item);
      if (!localUri) return false;
      const extension = /\.mp3(?:$|\?)/i.test(item.media_url) ? '.mp3' : '.m4a';
      const safeTitle = String(item.title || `hadith-${item.id}`).replace(/[^a-zA-Z0-9\u0980-\u09FF_-]/g, '_').slice(0, 48);
      const name = `${safeTitle || `hadith-${item.id}`}-${Date.now()}${extension}`;
      const mimeType = item.media_url.toLowerCase().includes('.mp3') ? 'audio/mpeg' : 'audio/mp4';

      if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
        const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permission.granted) return false;
        const destination = await FileSystem.StorageAccessFramework.createFileAsync(permission.directoryUri, name, mimeType);
        try {
          const savedFile = await ExpoFile.downloadFileAsync(item.media_url, new ExpoFile(destination), { idempotent: true });
          if (!savedFile.exists || Number(savedFile.size || 0) <= 0) throw new Error('Saved file is empty');
        } catch (copyError) {
          await FileSystem.deleteAsync(destination, { idempotent: true }).catch(() => {});
          throw copyError;
        }
        Alert.alert('সংরক্ষণ সম্পন্ন', 'ফাইলটি নির্বাচিত folder-এ সংরক্ষণ হয়েছে।');
        return true;
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(localUri, { mimeType, dialogTitle: 'অডিও সংরক্ষণ করুন' });
        return true;
      }
      Alert.alert('সংরক্ষণ করা যাচ্ছে না', 'এই ডিভাইসে file save/share সুবিধা পাওয়া যায়নি।');
    } catch (_error) {
      Alert.alert('সংরক্ষণ ব্যর্থ', 'ফাইলটি ফোনে সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।');
    }
    return false;
  }, [download, downloaded]);

  const value = { current, isPlaying, isBuffering, currentTime, duration, playbackRate, error, downloaded, downloadProgress, isDownloading, miniVisible, rateOptions: RATE_OPTIONS, play, stop, closePlayer, seekTo, seekBy, setPlaybackRate, download, saveToDevice, dismissMini: () => setMiniVisible(false), restoreMini: () => setMiniVisible(true) };
  return <AudioPlayerContext.Provider value={value}>{children}</AudioPlayerContext.Provider>;
}

export function useAudioPlayerContext() {
  const value = useContext(AudioPlayerContext);
  if (!value) throw new Error('useAudioPlayerContext must be used inside AudioPlayerProvider');
  return value;
}

export function AudioMiniPlayer() {
  const router = useRouter();
  const pathname = usePathname();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const { current, isPlaying, isBuffering, currentTime, duration, play, closePlayer, miniVisible } = useAudioPlayerContext();
  if (!current || !miniVisible || pathname === '/audio-player') return null;
  return (
    <Pressable onPress={() => router.push('/audio-player')} style={[styles.mini, { backgroundColor: colors.card, borderColor: colors.primary }]}>
      {current.thumbnail_url ? <Image source={{ uri: getImageUri(current.thumbnail_url) }} style={styles.miniImage} /> : <View style={[styles.miniImage, styles.miniFallback]}><Ionicons name="book-outline" size={18} color="#fff" /></View>}
      <View style={styles.miniText}><Text style={[styles.miniTitle, { color: colors.text }]} numberOfLines={1}>{current.title}</Text><Text style={[styles.miniMeta, { color: colors.textSecondary }]}>{isBuffering ? 'Buffering...' : `${formatTime(currentTime)} / ${formatTime(duration)}`}</Text></View>
      <TouchableOpacity onPress={(event) => { event.stopPropagation(); play(current); }} style={styles.miniButton}><Ionicons name={isPlaying ? 'pause' : 'play'} size={19} color={colors.primary} /></TouchableOpacity>
      <TouchableOpacity onPress={(event) => { event.stopPropagation(); closePlayer(); }} style={styles.miniClose}><Ionicons name="close" size={17} color={colors.textMuted} /></TouchableOpacity>
      <View style={[styles.miniProgress, { width: `${duration ? Math.min(100, (currentTime / duration) * 100) : 0}%`, backgroundColor: colors.primary }]} />
    </Pressable>
  );
}

export function formatTime(value) {
  const seconds = Math.max(0, Math.floor(Number(value) || 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  mini: { position: 'absolute', left: 10, right: 10, bottom: 84, minHeight: 62, borderRadius: 18, borderWidth: 1, padding: 8, flexDirection: 'row', alignItems: 'center', zIndex: 10000, elevation: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.15, shadowRadius: 12 },
  miniImage: { width: 46, height: 46, borderRadius: 12 },
  miniFallback: { backgroundColor: '#334155', justifyContent: 'center', alignItems: 'center' },
  miniText: { flex: 1, marginHorizontal: 9 },
  miniTitle: { fontSize: 12, fontWeight: '900' },
  miniMeta: { fontSize: 10, marginTop: 3 },
  miniButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  miniClose: { width: 28, height: 38, alignItems: 'center', justifyContent: 'center' },
  miniProgress: { position: 'absolute', left: 0, bottom: 0, height: 2, borderBottomLeftRadius: 18 },
});
