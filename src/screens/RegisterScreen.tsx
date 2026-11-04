import React, { useState, useEffect } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Keyboard,
  Modal,
  I18nManager,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../hooks/useTheme';
import { fs, sw, sh } from '../utils/responsive';
import { Button, Header, CustomDatePicker } from '../components/common';
import InputField from '../components/common/InputField';
import { authService } from '../services/api/auth';
import { Images } from '../assets/images';
import Toast from 'react-native-toast-message';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TermsAndConditionsScreen from './TermsAndConditionsScreen';
import PrivacyPolicyScreen from './PrivacyPolicyScreen';

interface RegisterScreenProps {
  onBack: () => void;
  onNext: () => void;
}

const GENDER_OPTIONS = ['male', 'female', 'other'];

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

function RegisterScreen({ onBack, onNext }: RegisterScreenProps) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const colors = useTheme();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('male');
  const [dob, setDob] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [genderOpen, setGenderOpen] = useState(false);
  const [dobOpen, setDobOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [modalType, setModalType] = useState<'terms' | 'privacy' | null>(null);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showSubscription = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
      }
    );
    const hideSubscription = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
      }
    );
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const styles = React.useMemo(
    () => createStyles(colors, insets),
    [colors, insets],
  );

  const handleRegister = async () => {
    const tError = (key: string, defaultText: string) => {
      const text = t(key);
      return text === key ? defaultText : text;
    };

    let newErrors: { [key: string]: string } = {};

    if (!name)
      newErrors.name = tError('register.nameRequired', 'Name is required');
    if (!phone)
      newErrors.phone = tError('register.phoneRequired', 'Phone is required');
    if (!dob)
      newErrors.dob = tError(
        'register.dobRequired',
        'Date of birth is required',
      );

    if (!email || email.trim() === '') {
      newErrors.email = tError('register.emailRequired', 'Email is required');
    } else if (
      !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}$/.test(email.trim())
    ) {
      newErrors.email = tError('register.emailInvalid', 'Email is invalid');
    }

    if (!password) {
      newErrors.password = tError(
        'register.passwordRequired',
        'Password is required',
      );
    } else if (password.length < 6) {
      newErrors.password = tError(
        'register.passwordLength',
        'Password must be at least 6 characters',
      );
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    if (!agreedToTerms) {
      Toast.show({
        type: 'error',
        text1: 'Required',
        text2: t(
          'register.termsRequired',
          'You must agree to the Terms & Conditions and Privacy Policy',
        ),
      });
      return;
    }

    setLoading(true);
    try {
      const termsAcceptedAt = new Date().toISOString();

      await authService.register({
        name_en: name,
        mobile: phone,
        email,
        gender,
        dob,
        password,
        terms_accepted_at: termsAcceptedAt,
        agreed_to_terms: true,
      });

      // Store user data locally with acceptance date/time
      await AsyncStorage.setItem(
        'userData',
        JSON.stringify({
          name,
          phone,
          email,
          gender,
          dob,
          terms_accepted_at: termsAcceptedAt,
          agreed_to_terms: true,
        }),
      );
      await AsyncStorage.setItem('termsAcceptedAt', termsAcceptedAt);

      Toast.show({
        type: 'success',
        text1: 'Success',
        text2: 'Registered successfully!',
      });
      onNext();
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2:
          error.message ||
          'An error occurred during registration. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <StatusBar
        barStyle={colors.statusBar}
        backgroundColor={colors.background}
      />

      <Header title={t('register.title')} onBack={onBack} />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          keyboardHeight > 0 && { paddingBottom: keyboardHeight + sh(40) }
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.pageTitle}>{t('register.enterDetails')}</Text>

        <InputField
          label={t('register.name')}
          placeholder={t('register.namePlaceholder')}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          leftIcon={Images.name}
          containerStyle={styles.fieldWrapper}
          inputContainerStyle={styles.fieldContainer}
          error={errors.name}
        />

        <InputField
          maxLength={8}
          label={t('register.phone')}
          placeholder={t('register.phonePlaceholder')}
          value={phone}
          onChangeText={text => {
            setPhone(text.replace(/[^0-9]/g, ''));
            if (errors.phone) {
              setErrors(prev => ({ ...prev, phone: '' }));
            }
          }}
          keyboardType="number-pad"
          leftIcon={Images.call}
          containerStyle={styles.fieldWrapper}
          inputContainerStyle={styles.fieldContainer}
          error={errors.phone}
        />

        {/* Gender — custom dropdown picker */}
        <View style={[styles.genderWrapper, styles.fieldWrapper]}>
          <Text style={styles.genderLabel}>{t('register.gender')}</Text>
          <TouchableOpacity
            style={styles.genderRow}
            onPress={() => setGenderOpen(o => !o)}
            activeOpacity={0.8}
          >
            <Image
              source={getGenderIcon(gender)}
              style={styles.genderIconImg}
              resizeMode="contain"
            />
            <Text style={styles.genderText}>{t(`register.${gender}`)}</Text>
            <Text style={styles.chevron}>{'v'}</Text>
          </TouchableOpacity>
          {genderOpen && (
            <View style={styles.dropdown}>
              {GENDER_OPTIONS.map(opt => (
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

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            setDobOpen(true);
          }}
        >
          <View pointerEvents="none">
            <InputField
              label={t('register.dob')}
              placeholder={t('register.dobPlaceholder')}
              value={dob}
              editable={false}
              onChangeText={setDob}
              leftIcon={Images.calendar}
              containerStyle={styles.fieldWrapper}
              inputContainerStyle={styles.fieldContainer}
              error={errors.dob}
            />
          </View>
        </TouchableOpacity>

        <InputField
          label={t('register.email')}
          placeholder={t('register.emailPlaceholder')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          leftIcon={Images.mail}
          containerStyle={styles.fieldWrapper}
          inputContainerStyle={styles.fieldContainer}
          error={errors.email}
        />

        <InputField
          label={t('register.password')}
          placeholder={t('register.passwordPlaceholder')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          leftIcon={Images.password}
          rightIcon={Images.eye}
          onRightIconPress={() => setShowPassword(v => !v)}
          containerStyle={styles.fieldWrapper}
          inputContainerStyle={styles.fieldContainer}
          error={errors.password}
        />

        {/* Agreement Checkbox */}
        <View style={styles.termsContainer}>
          <TouchableOpacity
            style={[
              styles.checkbox,
              agreedToTerms && styles.checkboxActive,
            ]}
            onPress={() => setAgreedToTerms(prev => !prev)}
            activeOpacity={0.8}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreedToTerms }}
          >
            {agreedToTerms && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>
          <Text
            style={styles.termsText}
            onPress={() => setAgreedToTerms(prev => !prev)}
          >
            <Text>{t('register.agreePrefix')}</Text>
            <Text
              style={styles.termsLink}
              onPress={() => setModalType('terms')}
            >
              {t('register.termsAndConditions')}
            </Text>
            <Text>{t('register.and')}</Text>
            <Text
              style={styles.termsLink}
              onPress={() => setModalType('privacy')}
            >
              {t('register.privacyPolicy')}
            </Text>
          </Text>
        </View>

        {/* Next / Register button */}
        <View style={styles.btnContainer}>
          <Button
            label={t('register.next')}
            onPress={handleRegister}
            loading={loading}
            disabled={!agreedToTerms || loading}
            variant="primary"
          />
        </View>
      </ScrollView>

      <CustomDatePicker
        visible={dobOpen}
        onClose={() => setDobOpen(false)}
        onSelect={date => {
          setDob(date);
          setDobOpen(false);
        }}
        selectedDate={dob}
      />

      {/* Terms & Conditions / Privacy Policy Modal */}
      <Modal
        visible={modalType !== null}
        animationType="slide"
        onRequestClose={() => setModalType(null)}
      >
        {modalType === 'terms' && (
          <TermsAndConditionsScreen onBack={() => setModalType(null)} />
        )}
        {modalType === 'privacy' && (
          <PrivacyPolicyScreen onBack={() => setModalType(null)} />
        )}
      </Modal>
    </KeyboardAvoidingView>
  );
}

const createStyles = (colors: any, insets: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: insets.top,
    },
    flex: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      paddingHorizontal: sw(20),
      paddingTop: sh(4),
      paddingBottom: sh(80),
    },
    pageTitle: {
      fontSize: fs(32),
      lineHeight: fs(40),
      marginBottom: sh(24),
      color: colors.text,
      fontFamily: colors.fontMedium,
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
      paddingVertical: sh(13),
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
    termsContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: sh(10),
      marginBottom: sh(18),
      paddingHorizontal: sw(4),
    },
    checkbox: {
      width: sw(22),
      height: sw(22),
      borderRadius: sw(6),
      borderWidth: 1.8,
      borderColor: colors.borderSubtle,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: sw(10),
    },
    checkboxActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    checkmark: {
      color: '#FFFFFF',
      fontSize: fs(13),
      fontWeight: '700',
      lineHeight: fs(15),
      textAlign: 'center',
    },
    termsText: {
      flex: 1,
      fontSize: fs(13),
      lineHeight: fs(20),
      color: colors.textMuted,
      fontFamily: colors.fontRegular,
      textAlign: I18nManager.isRTL ? 'right' : 'left',
    },
    termsLink: {
      color: colors.primary,
      fontFamily: colors.fontBold,
      textDecorationLine: 'underline',
    },
    btnContainer: {
      paddingTop: sh(8),
    },
    fieldWrapper: {
      marginBottom: sh(14),
    },
    fieldContainer: {
      backgroundColor: colors.card,
      borderColor: colors.borderSubtle,
    },
  });

export default RegisterScreen;
