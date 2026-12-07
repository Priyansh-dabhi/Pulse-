import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '../components/PrimaryButton';
import { usePulse } from '../context/PulseContext';
import { colors, radius, spacing } from '../theme/tokens';

const SEEDED_PHONE = '+910000000001';

export default function LoginScreen() {
  const { requestOtp, verifyOtp } = usePulse();

  const [phone, setPhone] = useState(SEEDED_PHONE);
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [otpRequested, setOtpRequested] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestOtp = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const response = await requestOtp(phone);
      setOtpRequested(true);
      setDevOtpHint(response.devCode ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await verifyOtp(phone, otp);
      router.replace('/home');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPhone = () => {
    setOtpRequested(false);
    setOtp('');
    setDevOtpHint(null);
    setError(null);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Text style={styles.brand}>Pulse</Text>
          <Text style={styles.subtitle}>
            Sign in with your phone number to access your wallet and start calls.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              editable={!otpRequested && !submitting}
              keyboardType="phone-pad"
              autoCapitalize="none"
              placeholder="+910000000001"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, otpRequested && styles.inputLocked]}
            />
            {!otpRequested && phone !== SEEDED_PHONE && (
              <Pressable onPress={() => setPhone(SEEDED_PHONE)}>
                <Text style={styles.helperLink}>
                  Use seeded caller ({SEEDED_PHONE})
                </Text>
              </Pressable>
            )}
          </View>

          {otpRequested && (
            <View style={styles.fieldGroup}>
              <View style={styles.otpHeaderRow}>
                <Text style={styles.label}>Verification Code</Text>
                <Pressable onPress={handleResetPhone} disabled={submitting}>
                  <Text style={styles.helperLink}>Change number</Text>
                </Pressable>
              </View>
              <TextInput
                value={otp}
                onChangeText={setOtp}
                editable={!submitting}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="Enter OTP"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
                autoFocus
              />
              {devOtpHint ? (
                <View style={styles.devBanner}>
                  <Text style={styles.devBannerText}>
                    Mock SMS code: {devOtpHint}
                  </Text>
                </View>
              ) : null}
            </View>
          )}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {!otpRequested ? (
            <PrimaryButton
              label="Send OTP"
              loading={submitting}
              disabled={!phone.trim()}
              onPress={handleRequestOtp}
            />
          ) : (
            <PrimaryButton
              label="Verify & Sign In"
              loading={submitting}
              disabled={!otp.trim()}
              onPress={handleVerifyOtp}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.lg,
  },
  header: {
    gap: spacing.xs,
  },
  brand: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  fieldGroup: {
    gap: spacing.sm,
  },
  otpHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
  },
  inputLocked: {
    backgroundColor: colors.surfaceMuted,
    color: colors.textSecondary,
  },
  helperLink: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.accentText,
  },
  devBanner: {
    backgroundColor: colors.accentSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
  devBannerText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.accentText,
  },
  errorText: {
    fontSize: 13,
    color: colors.dangerText,
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
});
