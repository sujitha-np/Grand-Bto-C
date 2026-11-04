import React, { useState, useEffect } from 'react';
import {
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../hooks/useTheme';
import { fs, sw, sh } from '../utils/responsive';
import { Images } from '../assets/images';
import InputField from '../components/common/InputField';
import CustomDatePicker from '../components/common/CustomDatePicker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCustomerProfile, useUpdateCustomerProfile } from '../hooks/queries';
import Button from '../components/common/Button';
import { BASE_URL } from '../constants/api';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';

const getGenderIcon = (g?: string) => {
  switch (g?.toLowerCase()) {
    case 'female':
      return Images.female;
    case 'male':
      return Images.male || Images.gender;
    case 'other':
      return Images.otherGender || Images.gender;
    default:
      return Images.gender;
  }
};

interface AccountInfoScreenProps {
  onBack: () => void;
}

function AccountInfoScreen({ onBack }: AccountInfoScreenProps) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const colors = useTheme();
  const styles = React.useMemo(
    () => createStyles(colors, insets),
    [colors, insets],
  );

  const [customerId, setCustomerId] = useState<string | undefined>();
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('male');
  const [dob, setDob] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [genderOpen, setGenderOpen] = useState(false);
  const [dobOpen, setDobOpen] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<{
    uri: string;
    name: string;
    type: string;
  } | null>(null);

  const handleTakePhoto = () => {
    launchCamera(
      {
        mediaType: 'photo',
        includeBase64: false,
        maxHeight: 500,
        maxWidth: 500,
        quality: 0.8,
      },
      response => {
        if (response.didCancel) {
          console.log('User cancelled camera');
        } else if (response.errorMessage) {
          console.log('Camera Error: ', response.errorMessage);
          Alert.alert('Error', response.errorMessage);
        } else if (response.assets && response.assets.length > 0) {
          const asset = response.assets[0];
          if (asset.uri) {
            setSelectedPhoto({
              uri: asset.uri,
              name: asset.fileName || 'profile.png',
              type: asset.type || 'image/png',
            });
          }
        }
      },
    );
  };

  const handleChooseFromLibrary = () => {
    launchImageLibrary(
      {
        mediaType: 'photo',
        includeBase64: false,
        maxHeight: 500,
        maxWidth: 500,
        quality: 0.8,
      },
      response => {
        if (response.didCancel) {
          console.log('User cancelled image picker');
        } else if (response.errorMessage) {
          console.log('ImagePicker Error: ', response.errorMessage);
          Alert.alert('Error', response.errorMessage);
        } else if (response.assets && response.assets.length > 0) {
          const asset = response.assets[0];
          if (asset.uri) {
            setSelectedPhoto({
              uri: asset.uri,
              name: asset.fileName || 'profile.png',
              type: asset.type || 'image/png',
            });
          }
        }
      },
    );
  };

  const handleAvatarPress = () => {
    if (!isEditing) return;

    Alert.alert(
      t('accountInfo.changePhotoTitle', 'Change Profile Photo'),
      t('accountInfo.changePhotoMessage', 'Select an option to update your profile photo'),
      [
        {
          text: t('accountInfo.takePhoto', 'Take Photo'),
          onPress: handleTakePhoto,
        },
        {
          text: t('accountInfo.chooseLibrary', 'Choose from Library'),
          onPress: handleChooseFromLibrary,
        },
        {
          text: t('common.cancel', 'Cancel'),
          style: 'cancel',
        },
      ],
    );
  };

  // Fetch customer profile
  const { data: profileData, isLoading } = useCustomerProfile(customerId);
  const profile = profileData?.data;

  // Update profile mutation
  const updateProfileMutation = useUpdateCustomerProfile();

  // Load customer ID from AsyncStorage
  useEffect(() => {
    const loadCustomerId = async () => {
      try {
        const storedCustomerId = await AsyncStorage.getItem('customerId');
        if (storedCustomerId) {
          setCustomerId(storedCustomerId);
        }
      } catch (error) {
        console.error('Error loading customerId:', error);
      }
    };
    loadCustomerId();
  }, []);

  // Populate fields when profile data is loaded
  useEffect(() => {
    if (profile) {
      setName(profile.name_en || '');
      setPhone(profile.mobile || '');
      setEmail(profile.email || '');
      setGender(profile.gender || 'male');
      setDob(profile.dob || '');
    }
  }, [profile]);

  const handleSave = () => {
    if (!customerId) return;

    if (!name.trim()) {
      setNameError(t('accountInfo.nameRequired', 'Name is required'));
      return;
    }

    updateProfileMutation.mutate(
      {
        customerId,
        profileData: {
          name_en: name.trim(),
          mobile: phone,
          email,
          gender,
          dob,
          ...(selectedPhoto ? { photo: selectedPhoto } : {}),
        },
      },
      {
        onSuccess: () => {
          setIsEditing(false);
          setSelectedPhoto(null);
          setNameError('');
          onBack();
        },
      },
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={colors.statusBar}
        backgroundColor={colors.background}
      />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={onBack}
            style={styles.backBtn}
            activeOpacity={0.7}
          >
            <Text style={styles.backIcon}>{'<'}</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t('accountInfo.title')}</Text>
        </View>
        <TouchableOpacity
          onPress={() => {
            if (isEditing) {
              setSelectedPhoto(null);
              setNameError('');
              if (profile) {
                setName(profile.name_en || '');
                setPhone(profile.mobile || '');
                setEmail(profile.email || '');
                setGender(profile.gender || 'male');
                setDob(profile.dob || '');
              }
            }
            setIsEditing(!isEditing);
          }}
          style={styles.editBtn}
          activeOpacity={0.7}
        >
          <Image
            source={Images.edit}
            style={styles.editIcon}
            resizeMode="contain"
          />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Profile Photo / Initial Circle */}
            <TouchableOpacity
              activeOpacity={isEditing ? 0.8 : 1}
              onPress={handleAvatarPress}
              style={styles.avatarWrapper}
              disabled={!isEditing}
            >
              <View style={styles.avatarContainer}>
                {selectedPhoto ? (
                  <Image
                    source={{ uri: selectedPhoto.uri }}
                    style={styles.avatarImage}
                    resizeMode="cover"
                  />
                ) : profile?.photo ? (
                  <Image
                    source={{
                      uri: profile.photo.startsWith('http')
                        ? profile.photo
                        : profile.photo.startsWith('/')
                        ? `${BASE_URL}${profile.photo}`
                        : `${BASE_URL}/${profile.photo}`,
                    }}
                    style={styles.avatarImage}
                    resizeMode="cover"
                  />
                ) : (
                  <Text style={styles.avatarInitial}>
                    {(name || email || 'U').trim().charAt(0).toUpperCase()}
                  </Text>
                )}
                {isEditing && (
                  <View style={styles.avatarEditBadge}>
                    <Image
                      source={Images.edit}
                      style={styles.avatarEditIcon}
                      resizeMode="contain"
                    />
                  </View>
                )}
              </View>
            </TouchableOpacity>

            {/* Name */}
            <InputField
              label={t('accountInfo.name')}
              placeholder={t('accountInfo.namePlaceholder')}
              value={name}
              onChangeText={text => {
                setName(text);
                if (nameError) {
                  setNameError('');
                }
              }}
              error={nameError}
              editable={isEditing}
              autoCapitalize="words"
              leftIcon={Images.name}
              containerStyle={styles.fieldWrapper}
              inputContainerStyle={styles.fieldContainer}
            />

            {/* Phone Number */}
            <InputField
              maxLength={8}
              label={t('accountInfo.phone')}
              placeholder={t('accountInfo.phonePlaceholder')}
              value={phone}
              onChangeText={text => setPhone(text.replace(/[^0-9]/g, ''))}
              editable={isEditing}
              keyboardType="number-pad"
              leftIcon={Images.call}
              containerStyle={styles.fieldWrapper}
              inputContainerStyle={styles.fieldContainer}
            />

            {/* Email */}
            <InputField
              label={t('accountInfo.email')}
              placeholder={t('accountInfo.emailPlaceholder')}
              value={email}
              onChangeText={setEmail}
              editable={isEditing}
              keyboardType="email-address"
              autoCapitalize="none"
              leftIcon={Images.mail}
              containerStyle={styles.fieldWrapper}
              inputContainerStyle={styles.fieldContainer}
            />

            {/* Gender — custom dropdown */}
            <View style={[styles.genderWrapper, styles.fieldWrapper]}>
              <Text style={styles.genderLabel}>{t('accountInfo.gender')}</Text>
              <TouchableOpacity
                style={styles.genderRow}
                onPress={() => isEditing && setGenderOpen(o => !o)}
                activeOpacity={isEditing ? 0.8 : 1}
              >
                <Image
                  source={getGenderIcon(gender)}
                  style={styles.genderIconImg}
                  resizeMode="contain"
                />
                <Text style={styles.genderText}>{t(`register.${gender}`)}</Text>
                {isEditing && <Text style={styles.chevron}>{'v'}</Text>}
              </TouchableOpacity>
              {genderOpen && isEditing && (
                <View style={styles.dropdown}>
                  {['male', 'female', 'other'].map(opt => (
                    <TouchableOpacity
                      key={opt}
                      style={styles.dropdownItem}
                      onPress={() => {
                        setGender(opt);
                        setGenderOpen(false);
                      }}
                      activeOpacity={0.7}
                    >
                      <Image
                        source={getGenderIcon(opt)}
                        style={[
                          styles.dropdownGenderIcon,
                          opt === gender && styles.dropdownGenderIconActive,
                        ]}
                        resizeMode="contain"
                      />
                      <Text
                        style={[
                          styles.dropdownText,
                          opt === gender && styles.dropdownTextActive,
                        ]}
                      >
                        {t(`register.${opt}`)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            {/* DOB */}
            <TouchableOpacity
              activeOpacity={isEditing ? 0.8 : 1}
              onPress={() => {
                if (isEditing) {
                  setDobOpen(true);
                }
              }}
            >
              <View pointerEvents="none">
                <InputField
                  label={t('accountInfo.dob')}
                  placeholder={t('accountInfo.dobPlaceholder')}
                  value={dob}
                  editable={false}
                  leftIcon={Images.calendar}
                  containerStyle={styles.fieldWrapper}
                  inputContainerStyle={styles.fieldContainer}
                />
              </View>
            </TouchableOpacity>
          </ScrollView>

          {/* Save Button - shows when editing */}
          {isEditing && (
            <View style={styles.saveButtonContainer}>
              <Button
                label="Save"
                onPress={handleSave}
                loading={updateProfileMutation.isPending}
                style={styles.saveButton}
              />
            </View>
          )}

          <CustomDatePicker
            visible={dobOpen}
            onClose={() => setDobOpen(false)}
            onSelect={date => {
              setDob(date);
              setDobOpen(false);
            }}
            selectedDate={dob}
          />
        </>
      )}
    </View>
  );
}

const createStyles = (colors: any, insets: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: insets.top,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: sw(20),
      paddingVertical: sh(12),
      backgroundColor: colors.background,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sw(14),
    },
    backBtn: {
      width: sw(38),
      height: sw(38),
      borderRadius: sw(19),
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.background,
      elevation: 3,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    backIcon: {
      fontSize: fs(16),
      color: colors.text,
      fontFamily: colors.fontBold,
    },
    headerTitle: {
      fontSize: fs(18),
      color: colors.text,
      fontFamily: colors.fontSemiBold,
    },
    editBtn: {
      width: sw(38),
      height: sw(38),
      borderRadius: sw(19),
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.background,
      elevation: 3,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
    },
    editIcon: {
      width: sw(20),
      height: sw(20),
      tintColor: colors.text,
    },
    scrollContent: {
      paddingHorizontal: sw(20),
      paddingTop: sh(16),
      paddingBottom: sh(40),
    },
    avatarWrapper: {
      alignItems: 'center',
      marginBottom: sh(24),
    },
    avatarContainer: {
      width: sw(80),
      height: sw(80),
      borderRadius: sw(50),
      backgroundColor: colors.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 2,
      borderColor: colors.primary,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 6,
      elevation: 3,
    },
    avatarImage: {
      width: '100%',
      height: '100%',
      borderRadius: sw(50),
    },
    avatarInitial: {
      fontSize: fs(36),
      color: colors.primary,
      fontFamily: colors.fontBold,
    },
    avatarEditBadge: {
      position: 'absolute',
      bottom: 0,
      right: 0,
      width: sw(26),
      height: sw(26),
      borderRadius: sw(13),
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1.5,
      borderColor: colors.background,
      elevation: 4,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 3,
    },
    avatarEditIcon: {
      width: sw(12),
      height: sw(12),
      tintColor: '#FFFFFF',
    },
    fieldWrapper: {
      marginBottom: sh(14),
    },
    fieldContainer: {
      backgroundColor: colors.card,
      borderColor: colors.borderSubtle,
    },
    genderWrapper: {
      width: '100%',
    },
    genderLabel: {
      fontSize: fs(14),
      marginBottom: sw(8),
      color: colors.text,
      fontFamily: colors.fontSemiBold,
    },
    genderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: sw(50),
      paddingHorizontal: sw(18),
      paddingVertical: sw(14),
      borderWidth: 1.5,
      gap: sw(10),
      backgroundColor: colors.card,
      borderColor: colors.borderSubtle,
    },
    genderText: {
      flex: 1,
      fontSize: fs(14),
      color: colors.text,
      fontFamily: colors.fontRegular,
    },
    genderIconImg: {
      width: sw(20),
      height: sw(20),
      marginRight: sw(10),
      tintColor: colors.textMuted,
    },
    chevron: {
      fontSize: fs(13),
      color: colors.textMuted,
      fontFamily: colors.fontBold,
    },
    dropdown: {
      borderRadius: sw(14),
      borderWidth: 1,
      marginTop: sh(6),
      overflow: 'hidden',
      backgroundColor: colors.card,
      borderColor: colors.borderSubtle,
    },
    dropdownItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: sw(20),
      paddingVertical: sh(14),
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    dropdownGenderIcon: {
      width: sw(18),
      height: sw(18),
      marginRight: sw(10),
      tintColor: colors.textMuted,
    },
    dropdownGenderIconActive: {
      tintColor: '#FF7B00',
    },
    dropdownText: {
      fontSize: fs(14),
      color: colors.text,
      fontFamily: colors.fontMedium,
    },
    dropdownTextActive: {
      color: '#FF7B00',
      fontFamily: colors.fontBold,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    saveButtonContainer: {
      paddingHorizontal: sw(20),
      paddingTop: sh(12),
      paddingBottom: insets.bottom + sh(16),
      backgroundColor: colors.background,
    },
    saveButton: {
      width: '100%',
    },
  });

export default AccountInfoScreen;
