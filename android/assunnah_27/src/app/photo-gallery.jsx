import { StyleSheet, Text, View, SectionList, FlatList, useColorScheme, TouchableOpacity, Modal, StatusBar, Image, Alert, Platform, useWindowDimensions, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Asset } from 'expo-asset';
import { Image as ExpoImage } from 'expo-image';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/theme';
import { useEffect, useRef, useState } from 'react';
import { API_ENDPOINTS } from '../constants/api';
import { useAuth } from '../context/AuthContext';

const getImageSource = (source) => (
  typeof source === 'string' ? { uri: source } : source
);

// These entries remain bundled so the gallery remains useful offline.
const LOCAL_GALLERY_NAMES = new Set([
  'মাদ্রাসা ১', 'মাদ্রাসা ২', 'মাদ্রাসা ৪', 'মাদ্রাসা ৭', 'মাদ্রাসা ৮', 'মাদ্রাসা ১০', 'মাদ্রাসা ১১',
  'ড্রোন দৃশ্য ২', 'ড্রোন দৃশ্য ৬', 'ড্রোন দৃশ্য ১৪', 'ড্রোন দৃশ্য ১৯', 'ড্রোন দৃশ্য ২৫', 'ড্রোন দৃশ্য ২৬', 'ড্রোন দৃশ্য ২৭',
  'ক্যাম্পাস স্মৃতি ২', 'ক্যাম্পাস স্মৃতি ৬', 'ক্যাম্পাস স্মৃতি ১০', 'ক্যাম্পাস স্মৃতি ১৭', 'ক্যাম্পাস স্মৃতি ২৪',
  'ক্যাম্পাস স্মৃতি ৩১', 'ক্যাম্পাস স্মৃতি ৩৮', 'ক্যাম্পাস স্মৃতি ৪৩', 'ক্যাম্পাস স্মৃতি ৪৭', 'ক্যাম্পাস স্মৃতি ৫০',
]);

const CARD_GAP = 12;
const imageCategories = [
  {
    id: 1,
    title: 'মাদ্রাসা ক্যাম্পাস',
    icon: 'business-outline',
    color: '#2563EB',
    images: [
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/madrasa1.jpg'), file: require('../../assets/expo.icon/Assets/images/madrasa1.jpg'), name: 'মাদ্রাসা ১' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/madrasa2.jpg'), file: require('../../assets/expo.icon/Assets/images/madrasa2.jpg'), name: 'মাদ্রাসা ২' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/madrasa4.jpg'), file: require('../../assets/expo.icon/Assets/images/madrasa4.jpg'), name: 'মাদ্রাসা ৪' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/madrasa7.jpg'), file: require('../../assets/expo.icon/Assets/images/madrasa7.jpg'), name: 'মাদ্রাসা ৭' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/madrasa8.jpg'), file: require('../../assets/expo.icon/Assets/images/madrasa8.jpg'), name: 'মাদ্রাসা ৮' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/madrasa10.jpg'), file: require('../../assets/expo.icon/Assets/images/madrasa10.jpg'), name: 'মাদ্রাসা ১০' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/madrasa11.jpg'), file: require('../../assets/expo.icon/Assets/images/madrasa11.jpg'), name: 'মাদ্রাসা ১১' },
    ],
  },
  {
    id: 7,
    title: 'ড্রোন ভিউ ও এরিয়াল ক্যাম্পাস',
    icon: 'airplane-outline',
    color: '#0284C7',
    images: [
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dji_0286.jpg'), file: require('../../assets/expo.icon/Assets/images/dji_0286.jpg'), name: 'ড্রোন দৃশ্য ২' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dji_0296.jpg'), file: require('../../assets/expo.icon/Assets/images/dji_0296.jpg'), name: 'ড্রোন দৃশ্য ৬' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dji_0304.jpg'), file: require('../../assets/expo.icon/Assets/images/dji_0304.jpg'), name: 'ড্রোন দৃশ্য ১৪' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dji_0312.jpg'), file: require('../../assets/expo.icon/Assets/images/dji_0312.jpg'), name: 'ড্রোন দৃশ্য ১৯' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dji_0318.jpg'), file: require('../../assets/expo.icon/Assets/images/dji_0318.jpg'), name: 'ড্রোন দৃশ্য ২৫' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dji_0341.jpg'), file: require('../../assets/expo.icon/Assets/images/dji_0341.jpg'), name: 'ড্রোন দৃশ্য ২৬' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dji_0350.jpg'), file: require('../../assets/expo.icon/Assets/images/dji_0350.jpg'), name: 'ড্রোন দৃশ্য ২৭' },
    ],
  },
  {
    id: 8,
    title: 'জামিয়া অ্যালবাম ও স্মৃতিচারণ',
    icon: 'camera-outline',
    color: '#059669',
    images: [
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/jamia_album_02.jpg'), file: require('../../assets/expo.icon/Assets/images/jamia_album_02.jpg'), name: 'ক্যাম্পাস স্মৃতি ২' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/jamia_album_06.jpg'), file: require('../../assets/expo.icon/Assets/images/jamia_album_06.jpg'), name: 'ক্যাম্পাস স্মৃতি ৬' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/jamia_album_10.jpg'), file: require('../../assets/expo.icon/Assets/images/jamia_album_10.jpg'), name: 'ক্যাম্পাস স্মৃতি ১০' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/jamia_album_17.jpg'), file: require('../../assets/expo.icon/Assets/images/jamia_album_17.jpg'), name: 'ক্যাম্পাস স্মৃতি ১৭' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/jamia_album_24.jpg'), file: require('../../assets/expo.icon/Assets/images/jamia_album_24.jpg'), name: 'ক্যাম্পাস স্মৃতি ২৪' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/jamia_album_31.jpg'), file: require('../../assets/expo.icon/Assets/images/jamia_album_31.jpg'), name: 'ক্যাম্পাস স্মৃতি ৩১' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/jamia_album_38.jpg'), file: require('../../assets/expo.icon/Assets/images/jamia_album_38.jpg'), name: 'ক্যাম্পাস স্মৃতি ৩৮' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/jamia_album_43.jpg'), file: require('../../assets/expo.icon/Assets/images/jamia_album_43.jpg'), name: 'ক্যাম্পাস স্মৃতি ৪৩' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/jamia_album_47.jpg'), file: require('../../assets/expo.icon/Assets/images/jamia_album_47.jpg'), name: 'ক্যাম্পাস স্মৃতি ৪৭' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/jamia_album_50.jpg'), file: require('../../assets/expo.icon/Assets/images/jamia_album_50.jpg'), name: 'ক্যাম্পাস স্মৃতি ৫০' },
    ],
  },
  {
    id: 2,
    title: 'দারস ও শিক্ষা',
    icon: 'school-outline',
    color: '#9333EA',
    images: [
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dars.jpg'), file: require('../../assets/expo.icon/Assets/images/dars.jpg'), name: 'দারস' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dars_adab_01.jpg'), file: require('../../assets/expo.icon/Assets/images/dars_adab_01.jpg'), name: 'আদব দারস' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dars_daura_01.jpg'), file: require('../../assets/expo.icon/Assets/images/dars_daura_01.jpg'), name: 'দওরা দারস ১' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dars_daura_2.jpg'), file: require('../../assets/expo.icon/Assets/images/dars_daura_2.jpg'), name: 'দওরা দারস ২' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dars_daura_3.jpg'), file: require('../../assets/expo.icon/Assets/images/dars_daura_3.jpg'), name: 'দওরা দারস ৩' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dars_daura_4.jpg'), file: require('../../assets/expo.icon/Assets/images/dars_daura_4.jpg'), name: 'দওরা দারস ৪' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dars_ifta_01.jpg'), file: require('../../assets/expo.icon/Assets/images/dars_ifta_01.jpg'), name: 'ইফতা দারস' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/dars_ulum_01.jpg'), file: require('../../assets/expo.icon/Assets/images/dars_ulum_01.jpg'), name: 'উলুম দারস' },
    ],
  },
  {
    id: 3,
    title: 'পরীক্ষা হল',
    icon: 'clipboard-outline',
    color: '#059669',
    images: [
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/exam_hall_01.jpg'), file: require('../../assets/expo.icon/Assets/images/exam_hall_01.jpg'), name: 'পরীক্ষা হল ১' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/exam_hall_02.jpg'), file: require('../../assets/expo.icon/Assets/images/exam_hall_02.jpg'), name: 'পরীক্ষা হল ২' },
    ],
  },
  {
    id: 4,
    title: 'বোর্ডিং',
    icon: 'bed-outline',
    color: '#D97706',
    images: [
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/boarding_01.jpg'), file: require('../../assets/expo.icon/Assets/images/boarding_01.jpg'), name: 'বোর্ডিং ১' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/boarding_02.jpg'), file: require('../../assets/expo.icon/Assets/images/boarding_02.jpg'), name: 'বোর্ডিং ২' },
    ],
  },
  {
    id: 5,
    title: 'মসজিদ',
    icon: 'moon-outline',
    color: '#EC4899',
    images: [
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/masjid.png'), file: require('../../assets/expo.icon/Assets/images/masjid.png'), name: 'মসজিদ' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/masjid1.png'), file: require('../../assets/expo.icon/Assets/images/masjid1.png'), name: 'মসজিদ ১' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/masjid2.png'), file: require('../../assets/expo.icon/Assets/images/masjid2.png'), name: 'মসজিদ ২' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/masjid3.png'), file: require('../../assets/expo.icon/Assets/images/masjid3.png'), name: 'মসজিদ ৩' },
    ],
  },
  {
    id: 6,
    title: 'অন্যান্য',
    icon: 'images-outline',
    color: '#DC2626',
    images: [
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/1.jpg'), file: require('../../assets/expo.icon/Assets/images/1.jpg'), name: 'ছবি ১' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/2.jpg'), file: require('../../assets/expo.icon/Assets/images/2.jpg'), name: 'ছবি ২' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/3.jpg'), file: require('../../assets/expo.icon/Assets/images/3.jpg'), name: 'ছবি ৩' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/4.jpg'), file: require('../../assets/expo.icon/Assets/images/4.jpg'), name: 'ছবি ৪' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/44.jpg'), file: require('../../assets/expo.icon/Assets/images/44.jpg'), name: 'ছবি ৪৪' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/hefz.png'), file: require('../../assets/expo.icon/Assets/images/hefz.png'), name: 'হিফজ' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/muallim.png'), file: require('../../assets/expo.icon/Assets/images/muallim.png'), name: 'মুআল্লিম' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/staf.jpg'), file: require('../../assets/expo.icon/Assets/images/staf.jpg'), name: 'স্টাফ' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/staf1.png'), file: require('../../assets/expo.icon/Assets/images/staf1.png'), name: 'স্টাফ পিএনজি' },
      { thumb: require('../../assets/expo.icon/Assets/images/thumbs/office_01.jpg'), file: require('../../assets/expo.icon/Assets/images/office_01.jpg'), name: 'অফিস' },
    ],
  },
];
const chunkArray = (items, size) => {
  const result = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
};

function GalleryImage({ source, title }) {
  return (
    <View style={styles.imageCardContent}>
      <Image
        source={getImageSource(source)}
        style={styles.galleryImage}
        resizeMode="cover"
      />
      {title ? (
        <View style={styles.imageTitleOverlay}>
          <Text style={styles.imageTitleText} numberOfLines={2}>{title}</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function GalleryScreen() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const colors = Colors[isDark ? 'dark' : 'light'];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { token } = useAuth();
  const canManageGallery = true;

  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [modalVisible, setModalVisible] = useState(false);
  const [remoteImages, setRemoteImages] = useState([]);
  const [managedTitles, setManagedTitles] = useState({});
  const [titleModalVisible, setTitleModalVisible] = useState(false);
  const [titleTarget, setTitleTarget] = useState(null);
  const [titleDraft, setTitleDraft] = useState('');
  const tapCounts = useRef({});

  useEffect(() => {
    let active = true;
    fetch(API_ENDPOINTS.GALLERY_REMOTE)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('Gallery request failed'))))
      .then((payload) => {
        if (active && Array.isArray(payload.images)) setRemoteImages(payload.images);
        if (active && Array.isArray(payload.titles)) {
          setManagedTitles(Object.fromEntries(payload.titles.map((item) => [item.image_key, item])));
        }
      })
      .catch(() => {
        // Offline users still get the bundled gallery.
      });
    return () => { active = false; };
  }, []);

  const selectImageAt = (index, images) => {
    const image = images[index];
    if (!image) return;
    setSelectedIndex(index);
    setSelectedImage(image);
  };

  const openImage = (image) => {
    const index = galleryImages.findIndex((item) => item === image || item.name === image.name);
    selectImageAt(index >= 0 ? index : 0, galleryImages);
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setSelectedImage(null);
    setSelectedIndex(0);
  };

  const recordTitleTap = (image) => {
    const key = image.image_key || image.name || 'photo';
    const nextCount = (tapCounts.current[key] || 0) + 1;
    tapCounts.current[key] = nextCount;
    setTimeout(() => { tapCounts.current[key] = 0; }, 1800);
    if (nextCount === 5) {
      tapCounts.current[key] = 0;
      setTitleTarget(image);
      setTitleDraft(image.title || managedTitles[key]?.title || '');
      setModalVisible(false);
      setTitleModalVisible(true);
      return true;
    }
    return false;
  };

  const handleGalleryImagePress = (image) => {
    if (canManageGallery) recordTitleTap(image);
    openImage(image);
  };

  const saveGalleryTitle = async () => {
    if (!titleTarget || !titleDraft.trim()) {
      Alert.alert('Title প্রয়োজন', 'ছবির title লিখুন।');
      return;
    }
    try {
      const key = titleTarget.image_key || titleTarget.name;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Token ${token}`;
      const response = await fetch(API_ENDPOINTS.GALLERY_TITLES, {
        method: 'POST',
        headers,
        body: JSON.stringify({ image_key: key, title: titleDraft.trim(), category_id: titleTarget.category_id || 6 }),
      });
      if (!response.ok) throw new Error('save failed');
      setManagedTitles((current) => ({ ...current, [key]: { image_key: key, title: titleDraft.trim() } }));
      setTitleModalVisible(false);
      Alert.alert('সংরক্ষণ হয়েছে', 'ছবির title backend-এ সংরক্ষণ হয়েছে।');
    } catch (_error) {
      Alert.alert('সমস্যা হয়েছে', 'Title সংরক্ষণ করা যায়নি।');
    }
  };

  const getFullImageUri = async (source) => {
    if (typeof source === 'number') {
      const asset = Asset.fromModule(source);
      await asset.downloadAsync();
      return asset.localUri || asset.uri;
    }
    return source;
  };

  const shareSelectedImage = async () => {
    if (!selectedImage) return;
    try {
      const uri = await getFullImageUri(selectedImage.file || selectedImage.thumb);
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('শেয়ার করা যাচ্ছে না', 'এই ডিভাইসে শেয়ার সুবিধা পাওয়া যায়নি।');
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: selectedImage.name || 'ছবি শেয়ার করুন' });
    } catch (_error) {
      Alert.alert('সমস্যা হয়েছে', 'ছবিটি শেয়ার করা যায়নি।');
    }
  };

  const downloadSelectedImage = async () => {
    if (!selectedImage) return;
    try {
      const uri = await getFullImageUri(selectedImage.file || selectedImage.thumb);
      if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
        const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permission.granted) return;
        const safeName = (selectedImage.name || 'jamiya-photo').replace(/[^\u0980-\u09FF\w-]+/g, '-');
        const destination = await FileSystem.StorageAccessFramework.createFileAsync(
          permission.directoryUri,
          `${safeName}.jpg`,
          'image/jpeg',
        );
        const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
        await FileSystem.writeAsStringAsync(destination, base64, { encoding: FileSystem.EncodingType.Base64 });
        Alert.alert('ডাউনলোড সম্পন্ন', 'ছবিটি নির্বাচিত folder-এ সংরক্ষণ হয়েছে।');
        return;
      }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: 'ছবি সংরক্ষণ করুন' });
      }
    } catch (_error) {
      Alert.alert('সমস্যা হয়েছে', 'ছবিটি সংরক্ষণ করা যায়নি।');
    }
  };

  const remoteByCategory = remoteImages.reduce((result, image) => {
    const key = String(image.category_id);
    result[key] = result[key] || [];
    result[key].push({ ...image, file: image.file, thumb: image.thumb || image.file });
    return result;
  }, {});

  const gallerySections = imageCategories.map((category) => {
    const localImages = [1, 7, 8].includes(category.id)
      ? category.images.filter((image) => LOCAL_GALLERY_NAMES.has(image.name))
      : category.images;
    const images = [...localImages, ...(remoteByCategory[String(category.id)] || [])].map((image) => ({
      ...image,
      category_id: category.id,
      title: image.title || managedTitles[image.image_key || image.name]?.title || '',
    }));
    return { ...category, images, data: chunkArray(images, 2) };
  });
  const galleryImages = gallerySections.flatMap((section) => section.images);

  const renderImageRow = ({ item: rowImages, section, index }) => (
    <View style={styles.imageRow}>
      {rowImages.map((img, imgIndex) => (
        <TouchableOpacity
          key={`${section.id}-${index}-${imgIndex}`}
          activeOpacity={0.75}
          onPress={() => handleGalleryImagePress(img)}
          style={styles.imageCard}
        >
          <GalleryImage source={img.thumb || img.file} title={img.title} />
        </TouchableOpacity>
      ))}
      {rowImages.length === 1 && <View style={styles.emptyCard} />}
    </View>
  );

  const renderCategoryHeader = ({ section }) => (
    <View style={styles.categoryWrapper}>
      <View style={[styles.categoryHeader, { borderLeftColor: section.color }]}>
        <Ionicons name={section.icon} size={18} color={section.color} />
        <Text style={[styles.categoryTitle, { color: colors.text }]}>{section.title}</Text>
        <Text style={[styles.categoryCount, { color: colors.textMuted }]}>
          {section.images.length}টি
        </Text>
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 12, paddingBottom: 12 }]}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          style={[styles.backButton, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerTextContainer}>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>জামিয়াতুস সুন্নাহ</Text>
          <Text style={[styles.headerTitle, { color: colors.text }]}>ফটো গ্যালারি</Text>
        </View>
      </View>

      <SectionList
        style={styles.sectionList}
        sections={gallerySections}
        keyExtractor={(item, index) => `${item[0]?.name || 'row'}-${index}`}
        renderSectionHeader={renderCategoryHeader}
        renderItem={renderImageRow}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        scrollEnabled={!modalVisible}
        initialNumToRender={6}
        windowSize={5}
        maxToRenderPerBatch={6}
        removeClippedSubviews={true}
        ListHeaderComponent={
          <View>
            <View style={[styles.heroOuter, { backgroundColor: colors.blueCardBg, borderColor: colors.blueCardBorder }]}>
              <View style={[styles.heroInner, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <View style={[styles.heroIconContainer, { backgroundColor: `${colors.accentBlue}15`, borderColor: `${colors.accentBlue}30` }]}>
                  <Ionicons name="images" size={36} color={colors.accentBlue} />
                </View>
                <Text style={[styles.heroTitle, { color: colors.text }]}>ফটো গ্যালারি</Text>
                <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
                  {"জামিয়াতুস সুন্নাহ'র বিরল মুহূর্তের স্মৃতিচিত্র"}
                </Text>
              </View>
            </View>
          </View>
        }
        ListFooterComponent={
          <View>
            <View style={[styles.footerCard, { backgroundColor: colors.emeraldCardBg, borderColor: colors.emeraldCardBorder }]}>
              <View style={[styles.footerInner, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <Ionicons name="heart" size={20} color={colors.accentEmerald} />
                <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                  {"জামিয়াতুস সুন্নাহ'র স্মৃতিময় মুহূর্তগুলি ছবির মাধ্যমে উপভোগ করুন"}
                </Text>
              </View>
            </View>
            <View style={{ height: 60 }} />
          </View>
        }
      />

      {/* Full-Screen Image Modal */}
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeModal}
      >
        <View style={[styles.modalOverlay, { backgroundColor: isDark ? 'rgba(0,0,0,0.95)' : 'rgba(0,0,0,0.9)' }]}>
          {/* Modal Header */}
          <View style={[styles.modalHeader, { paddingTop: insets.top + 12 }]}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={closeModal}
              style={styles.modalCloseBtn}
            >
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <View style={styles.modalHeaderActions}>
              <TouchableOpacity activeOpacity={0.7} onPress={downloadSelectedImage} style={styles.modalActionBtn}>
                <Ionicons name="download-outline" size={21} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity activeOpacity={0.7} onPress={shareSelectedImage} style={styles.modalActionBtn}>
                <Ionicons name="share-social-outline" size={21} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Image carousel */}
          <View style={styles.modalImageContainer}>
            <FlatList
              data={galleryImages}
              style={{ flex: 1 }}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              initialScrollIndex={selectedIndex}
              getItemLayout={(_, index) => ({ length: screenWidth, offset: screenWidth * index, index })}
              keyExtractor={(item, index) => `${item.name || 'photo'}-${index}`}
              onMomentumScrollEnd={(event) => {
                const index = Math.round(event.nativeEvent.contentOffset.x / screenWidth);
                selectImageAt(index, galleryImages);
              }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  activeOpacity={1}
                  onPress={() => canManageGallery && recordTitleTap(item)}
                  style={styles.modalImageTouchArea}
                >
                  <ExpoImage
                    source={getImageSource(item.file || item.thumb)}
                    style={[styles.modalImage, { width: screenWidth, height: screenHeight - insets.top - insets.bottom - 150 }]}
                    contentFit="contain"
                    cachePolicy="memory-disk"
                  />
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={titleModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTitleModalVisible(false)}
      >
        <View style={styles.titleModalOverlay}>
          <View
            style={[styles.titleModalCard, { backgroundColor: colors.card }]}
          >
            <Text style={[styles.titleModalHeading, { color: colors.text }]}>ছবির title যোগ করুন</Text>
            <TextInput
              value={titleDraft}
              onChangeText={setTitleDraft}
              placeholder="যেমন: বার্ষিক মাহফিল"
              placeholderTextColor={colors.textMuted}
              style={[styles.titleInput, { color: colors.text, borderColor: colors.inputBorder, backgroundColor: colors.inputBg }]}
              autoFocus
            />
            <View style={styles.titleModalActions}>
              <TouchableOpacity onPress={() => setTitleModalVisible(false)} style={styles.titleCancelButton}>
                <Text style={[styles.titleCancelText, { color: colors.textSecondary }]}>বাতিল</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={saveGalleryTitle} style={[styles.titleSaveButton, { backgroundColor: colors.primary }]}>
                <Text style={styles.titleSaveText}>সংরক্ষণ</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  sectionList: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  heroOuter: {
    borderRadius: 24,
    padding: 3,
    borderWidth: 1,
    marginBottom: 16,
    elevation: 4,
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  heroInner: {
    borderRadius: 21,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
  },
  heroIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  heroSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
  categoryWrapper: {
    marginBottom: 14,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderLeftWidth: 4,
    paddingLeft: 10,
    marginBottom: 10,
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: '900',
    fontStyle: 'italic',
    flex: 1,
  },
  categoryCount: {
    fontSize: 12,
    fontWeight: '700',
  },
  categoryOuter: {
    borderRadius: 16,
    padding: 2,
    borderWidth: 1,
  },
  categoryInner: {
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
  },
  imageRow: {
    flexDirection: 'row',
    gap: CARD_GAP,
    marginBottom: 14,
  },
  emptyCard: {
    flex: 1,
  },
  imageCard: {
    flex: 1,
    height: 160,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: '#0F172A',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
  },
  imageCardContent: {
    width: '100%',
    height: '100%',
    position: 'relative',
    backgroundColor: '#0F172A',
  },
  imageTitleOverlay: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderRadius: 999,
  },
  imageTitleText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  galleryImage: {
    width: '100%',
    height: '100%',
  },
  footerCard: {
    borderRadius: 20,
    padding: 2.5,
    borderWidth: 1,
    marginTop: 8,
  },
  footerInner: {
    borderRadius: 17,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
  },
  footerText: {
    fontSize: 12,
    lineHeight: 20,
    fontWeight: '600',
    flex: 1,
    fontStyle: 'italic',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    width: '100%',
    position: 'absolute',
    top: 0,
    zIndex: 10,
  },
  modalCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeaderActions: {
    flexDirection: 'row',
    gap: 8,
  },
  modalActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalImageContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  modalImage: {
    flex: 0,
    minHeight: 240,
    borderRadius: 12,
  },
  modalImageTouchArea: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalFooter: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    position: 'absolute',
    bottom: 0,
  },
  modalFooterText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontWeight: '500',
  },
  titleModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  titleModalCard: {
    borderRadius: 18,
    padding: 18,
  },
  titleModalHeading: {
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 14,
  },
  titleInput: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    fontSize: 15,
  },
  titleModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  titleCancelButton: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  titleCancelText: {
    fontSize: 13,
    fontWeight: '800',
  },
  titleSaveButton: {
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  titleSaveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});
