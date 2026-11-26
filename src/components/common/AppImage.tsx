import React, { useEffect, useState } from 'react';
import {
  Image,
  ImageProps,
  ImageSourcePropType,
  ImageStyle,
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
  ActivityIndicator,
} from 'react-native';
import { getFullImageUrl } from '../../utils/imagePrefetch';
import { useTheme } from '../../hooks/useTheme';

export interface AppImageProps extends Omit<ImageProps, 'source'> {
  uri?: string | null;
  source?: ImageSourcePropType;
  style?: StyleProp<ImageStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  fallbackSource?: ImageSourcePropType;
  showLoader?: boolean;
  placeholderColor?: string;
}

const AppImage: React.FC<AppImageProps> = ({
  uri,
  source: directSource,
  style,
  containerStyle,
  fallbackSource,
  showLoader = false,
  placeholderColor,
  resizeMode = 'cover',
  fadeDuration = 0,
  onError,
  onLoad,
  ...restProps
}) => {
  const colors = useTheme();
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(showLoader);
  const fullUrl = directSource ? null : getFullImageUrl(uri);

  useEffect(() => {
    setHasError(false);
    if (showLoader) {
      setIsLoading(true);
    }
  }, [fullUrl, showLoader]);

  // If a direct source is provided, use it
  if (directSource) {
    return (
      <Image
        source={directSource}
        style={style}
        resizeMode={resizeMode}
        fadeDuration={fadeDuration}
        {...restProps}
      />
    );
  }

  if (!fullUrl || hasError) {
    if (fallbackSource) {
      return (
        <Image
          source={fallbackSource}
          style={style}
          resizeMode={resizeMode}
          fadeDuration={fadeDuration}
          {...restProps}
        />
      );
    }
    return (
      <View
        style={[
          styles.placeholderContainer,
          { backgroundColor: placeholderColor || colors.card || '#F0F0F2' },
          style as any,
          containerStyle,
        ]}
      />
    );
  }

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: placeholderColor || colors.card || '#F0F0F2' },
        containerStyle,
      ]}
    >
      <Image
        source={{
          uri: fullUrl,
          cache: 'force-cache',
        }}
        style={style}
        resizeMode={resizeMode}
        resizeMethod={Platform.OS === 'android' ? 'resize' : 'auto'}
        fadeDuration={fadeDuration}
        onLoad={e => {
          if (showLoader) {
            setIsLoading(false);
          }
          onLoad?.(e);
        }}
        onError={e => {
          if (showLoader) {
            setIsLoading(false);
          }
          setHasError(true);
          onError?.(e);
        }}
        {...restProps}
      />
      {showLoader && isLoading && (
        <View style={styles.loaderOverlay} pointerEvents="none">
          <ActivityIndicator size="small" color={colors.primary || '#FF8A00'} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  placeholderContainer: {
    overflow: 'hidden',
  },
  loaderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(240, 240, 242, 0.4)',
  },
});

export default React.memo(AppImage);
