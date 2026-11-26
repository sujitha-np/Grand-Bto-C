import React, { useRef, useEffect, useState } from 'react';
import {
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../hooks/useTheme';
import { fs, sw, sh } from '../../utils/responsive';
import { Department } from '../../services/api/department';
import {
  prefetchDepartmentsImages,
  getFullImageUrl,
  isDepartmentImageReady,
  subscribeDepartmentImageReady,
} from '../../utils/imagePrefetch';

interface CategoriesSectionProps {
  departments: Department[];
  onCategoryPress?: (index: number) => void;
  selectedDepartmentId?: number;
}

const COLORS = [
  '#FF8A00',
  '#FF6B00',
  '#FF7B00',
  '#FF9500',
  '#FF8A00',
  '#FF6B00',
  '#FF7B00',
  '#FF9500',
];

function CategoriesSection({
  departments,
  onCategoryPress,
  selectedDepartmentId,
}: CategoriesSectionProps) {
  const { t, i18n } = useTranslation();
  const colors = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const [, setImageTick] = useState(0);

  useEffect(() => {
    const unsubscribe = subscribeDepartmentImageReady(() => {
      setImageTick(prev => prev + 1);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (departments && departments.length > 0) {
      prefetchDepartmentsImages(departments);
    }
  }, [departments]);

  const scrollToItem = (index: number) => {
    const itemWidth = sw(96);
    const screenWidth = sw(375);
    const scrollPosition = index * itemWidth - screenWidth / 2 + itemWidth / 2;
    scrollRef.current?.scrollTo({
      x: Math.max(0, scrollPosition),
      y: 0,
      animated: true,
    });
  };

  const handlePress = (index: number) => {
    scrollToItem(index);
    onCategoryPress?.(index);
  };

  const getDepartmentName = (dept: Department) => {
    let name = '';
    if (dept.display_name && dept.display_name.trim() !== '') {
      name = dept.display_name;
    } else {
      const isArabic = i18n.language?.startsWith('ar');
      name = isArabic ? (dept.name_ar || dept.name_en) : (dept.name_en || dept.name_ar);
    }

    if (!name) return '';

    if (name.includes('\n')) return name;

    // Format Salad & Sandwiches (or variations) so "Salad &" is on line 1 and "Sandwiches" is on line 2
    if (/salad/i.test(name) && /sandwich/i.test(name)) {
      return name.replace(/salads?\s*(?:&|and)?\s*/i, 'Salad &\n');
    }

    return name;
  };

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>
        {t('home.whatYouFeelLikeOrdering')}
      </Text>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        style={styles.scrollView}
      >
        <View style={styles.categoryRow}>
          {departments.map((dept, i) => {
            const isSelected = selectedDepartmentId === dept.id;
            return (
              <TouchableOpacity
                key={dept.id}
                style={[
                  styles.categoryCard,
                  isSelected && styles.categoryCardSelected,
                ]}
                activeOpacity={0.8}
                onPress={() => handlePress(i)}
              >
                <View
                  style={[
                    styles.categoryImage,
                    { backgroundColor: COLORS[i % COLORS.length] },
                  ]}
                >
                  <Text style={styles.categoryImagePlaceholderText}>
                    {getDepartmentName(dept).charAt(0).toUpperCase()}
                  </Text>
                  {Boolean(dept.image) && isDepartmentImageReady(dept.image) && (
                    <Image
                      source={{
                        uri: getFullImageUrl(dept.image)!,
                        cache: 'force-cache',
                      }}
                      style={styles.categoryImageImg}
                      resizeMode="cover"
                      resizeMethod={Platform.OS === 'android' ? 'resize' : 'auto'}
                      fadeDuration={0}
                    />
                  )}
                </View>
                <Text
                  style={[
                    styles.categoryLabel,
                    isSelected && styles.categoryLabelSelected,
                  ]}
                >
                  {getDepartmentName(dept)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.spacer} />
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      paddingTop: sh(20),
    },
    sectionTitle: {
      fontSize: fs(18),
      marginBottom: sh(14),
      color: colors.text,
      fontFamily: colors.fontBold,
      paddingHorizontal: sw(20),
    },
    scrollContent: {
      paddingVertical: sh(4),
      paddingLeft: sw(20),
    },
    scrollView: {
      paddingRight: sw(20),
    },
    categoryRow: {
      flexDirection: 'row',
      gap: sw(20),
      marginRight: sw(20),
    },
    categoryCard: {
      alignItems: 'center',
      width: sw(76),
    },
    categoryCardSelected: {
      opacity: 0.8,
    },
    categoryImage: {
      width: sw(70),
      height: sw(70),
      borderRadius: sw(35),
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: sh(6),
      overflow: 'hidden',
      position: 'relative',
    },
    categoryImagePlaceholderText: {
      fontSize: fs(24),
      color: '#FFFFFF',
      fontFamily: colors.fontBold || 'System',
      fontWeight: '700',
    },
    categoryImageImg: {
      position: 'absolute',
      width: '100%',
      height: '100%',
    },
    categoryLabel: {
      fontSize: fs(12),
      textAlign: 'center',
      color: colors.text,
      fontFamily: colors.fontSemiBold,
      width: sw(86),
    },
    categoryLabelSelected: {
      fontFamily: colors.fontSemiBold,
      fontWeight: '800',
    },
    spacer: {
      width: sw(60),
    },
  });

export default React.memo(CategoriesSection);
