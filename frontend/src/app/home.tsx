import { Redirect, router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '../components/PrimaryButton';
import { WalletCard } from '../components/WalletCard';
import { usePulse } from '../context/PulseContext';
import { colors, radius, spacing } from '../theme/tokens';

export default function HomeScreen() {
  const {
    session,
    balance,
    listeners,
    logout,
    refreshHomeData,
    topUp,
    startCall,
  } = usePulse();

  const [toppingUp, setToppingUp] = useState(false);
  const [startingCallId, setStartingCallId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (session) {
        refreshHomeData().catch(() => {
          // Keep current state if refresh fails transiently
        });
      }
    }, [session, refreshHomeData]),
  );

  if (!session) {
    return <Redirect href="/login" />;
  }

  const handleTopUp = async (amount: number) => {
    setError(null);
    setToppingUp(true);
    try {
      await topUp(amount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Top-up failed.');
    } finally {
      setToppingUp(false);
    }
  };

  const handleStartCall = async (listenerId: string) => {
    if (startingCallId) return;
    setError(null);
    setStartingCallId(listenerId);
    try {
      await startCall(listenerId);
      router.push('/call');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start call.');
    } finally {
      setStartingCallId(null);
    }
  };

  const handleLogout = () => {
    logout();
    router.replace('/login');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.title}>Pulse</Text>
            <Text style={styles.phoneText}>{session.phone}</Text>
          </View>
          <Pressable
            onPress={handleLogout}
            accessibilityRole="button"
            style={styles.logoutButton}
          >
            <Text style={styles.logoutText}>Sign Out</Text>
          </Pressable>
        </View>

        <WalletCard
          balance={balance}
          toppingUp={toppingUp}
          onTopUp={handleTopUp}
        />

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Available Listeners</Text>

          {listeners.map((listener) => {
            const hasBalance = balance >= listener.ratePerMinute;
            const isStarting = startingCallId === listener.id;

            return (
              <View key={listener.id} style={styles.listenerCard}>
                <View style={styles.listenerHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {listener.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.listenerMeta}>
                    <Text style={styles.listenerName}>{listener.name}</Text>
                    <View style={styles.statusRow}>
                      <View
                        style={[
                          styles.statusDot,
                          !listener.available && styles.statusDotOffline,
                        ]}
                      />
                      <Text style={styles.statusText}>
                        {listener.available ? 'Available' : 'Busy'} · ₹
                        {listener.ratePerMinute}/min
                      </Text>
                    </View>
                  </View>
                </View>

                {!hasBalance && (
                  <Text style={styles.lowBalanceHint}>
                    Top up at least ₹{listener.ratePerMinute} to place a call.
                  </Text>
                )}

                <PrimaryButton
                  label="Start Call"
                  loading={isStarting}
                  disabled={
                    !listener.available ||
                    !hasBalance ||
                    startingCallId !== null
                  }
                  onPress={() => handleStartCall(listener.id)}
                />
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  phoneText: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  logoutButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  logoutText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  errorText: {
    fontSize: 13,
    color: colors.dangerText,
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  listenerCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  listenerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.accentText,
  },
  listenerMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  listenerName: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.success,
  },
  statusDotOffline: {
    backgroundColor: colors.textMuted,
  },
  statusText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  lowBalanceHint: {
    fontSize: 13,
    color: colors.textMuted,
  },
});
