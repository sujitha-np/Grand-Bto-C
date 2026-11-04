import React, { useState } from 'react';
import {
  Image,
  ImageProps,
  ImageSourcePropType,
  ImageStyle,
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
  const [isLoading, setIsLoading] = useState(true);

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

  const fullUrl = getFullImageUrl(uri);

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
        fadeDuration={fadeDuration}
        onLoad={e => {
          setIsLoading(false);
          onLoad?.(e);
        }}
        onError={e => {
          setIsLoading(false);
          setHasError(true);
          onError?.(e);
        }}
        {...restProps}
      />
      {isLoading && showLoader && (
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
