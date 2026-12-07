import { Redirect, router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '../components/PrimaryButton';
import { usePulse } from '../context/PulseContext';
import { colors, radius, spacing } from '../theme/tokens';

const HEARTBEAT_INTERVAL_MS = 15_000;

const formatDuration = (totalSeconds: number): string => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export default function CallScreen() {
  const { session, activeCall, sendHeartbeat, endCall, clearEndedCall } =
    usePulse();

  const [displaySeconds, setDisplaySeconds] = useState(
    activeCall?.elapsedSeconds ?? 0,
  );
  const [ending, setEnding] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const callId = activeCall?.callId;
  const isActive = activeCall?.status === 'active';

  // 1-second UI timer tick while call is active
  useEffect(() => {
    if (!isActive) return;
    const timer = setInterval(() => {
      setDisplaySeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isActive]);

  // 15-second server heartbeat loop while call is active
  useEffect(() => {
    if (!isActive || !callId) return;

    const heartbeatTimer = setInterval(async () => {
      try {
        setSyncError(null);
        const updated = await sendHeartbeat(callId);
        setDisplaySeconds(updated.elapsedSeconds);
      } catch (err) {
        setSyncError(
          err instanceof Error ? err.message : 'Heartbeat sync failed.',
        );
      }
    }, HEARTBEAT_INTERVAL_MS);

    return () => clearInterval(heartbeatTimer);
  }, [isActive, callId, sendHeartbeat]);

  // Prevent hardware back navigation while call is active
  useEffect(() => {
    if (!isActive) return;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => true,
    );
    return () => subscription.remove();
  }, [isActive]);

  if (!session || !activeCall) {
    return <Redirect href="/home" />;
  }

  const handleEndCall = async () => {
    if (ending) return;
    setEnding(true);
    setSyncError(null);
    try {
      await endCall(activeCall.callId);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to end call.');
    } finally {
      setEnding(false);
    }
  };

  const handleDone = () => {
    clearEndedCall();
    router.replace('/home');
  };

  // Clean Finish State (user hangup OR server auto-end at zero balance)
  if (activeCall.status === 'ended') {
    const autoEnded = activeCall.endReason === 'zero_balance';

    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.container}>
          <View style={styles.summaryTop}>
            <View
              style={[
                styles.endBadge,
                autoEnded ? styles.endBadgeWarn : styles.endBadgeNeutral,
              ]}
            >
              <Text
                style={[
                  styles.endBadgeText,
                  autoEnded
                    ? styles.endBadgeWarnText
                    : styles.endBadgeNeutralText,
                ]}
              >
                {autoEnded ? 'Balance Exhausted' : 'Call Complete'}
              </Text>
            </View>

            <Text style={styles.summaryTitle}>
              {autoEnded
                ? 'Call ended automatically'
                : `Call with ${activeCall.listener.name} ended`}
            </Text>
            <Text style={styles.summarySubtitle}>
              {autoEnded
                ? 'Your wallet reached ₹0, so the server ended the call cleanly with no extra charge.'
                : 'Thanks for calling on Pulse.'}
            </Text>
          </View>

          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Listener</Text>
              <Text style={styles.summaryValue}>
                {activeCall.listener.name}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Duration</Text>
              <Text style={styles.summaryValue}>
                {formatDuration(activeCall.elapsedSeconds)}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total Charged</Text>
              <Text style={styles.summaryValue}>₹{activeCall.totalCharged}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Remaining Balance</Text>
              <Text style={styles.summaryValue}>
                ₹{activeCall.balanceRemaining}
              </Text>
            </View>
          </View>

          <PrimaryButton label="Back to Home" onPress={handleDone} />
        </View>
      </SafeAreaView>
    );
  }

  // Active In-Call State
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.activeHeader}>
          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>
              Connected · ₹{activeCall.listener.ratePerMinute}/min
            </Text>
          </View>

          <View style={styles.callAvatar}>
            <Text style={styles.callAvatarText}>
              {activeCall.listener.name.charAt(0).toUpperCase()}
            </Text>
          </View>

          <Text style={styles.listenerName}>{activeCall.listener.name}</Text>
          <Text style={styles.elapsedTimer}>
            {formatDuration(displaySeconds)}
          </Text>
        </View>

        <View style={styles.balanceBox}>
          <Text style={styles.balanceLabel}>Balance Remaining (Server)</Text>
          <Text style={styles.balanceAmount}>
            ₹{activeCall.balanceRemaining}
          </Text>
          <Text style={styles.syncHint}>
            Charged {activeCall.billedMinutes} started min · Syncing every 15s
          </Text>
        </View>

        {syncError ? <Text style={styles.errorText}>{syncError}</Text> : null}

        <PrimaryButton
          label="End Call"
          variant="danger"
          loading={ending}
          onPress={handleEndCall}
        />
      </View>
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
    justifyContent: 'space-between',
    padding: spacing.lg,
  },
  activeHeader: {
    alignItems: 'center',
    marginTop: spacing.xl,
    gap: spacing.md,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.successSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.success,
  },
  liveText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.successText,
  },
  callAvatar: {
    width: 88,
    height: 88,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  callAvatarText: {
    fontSize: 36,
    fontWeight: '700',
    color: colors.accentText,
  },
  listenerName: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  elapsedTimer: {
    fontSize: 44,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  balanceBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.xs,
  },
  balanceLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textMuted,
  },
  balanceAmount: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  syncHint: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  errorText: {
    fontSize: 13,
    color: colors.dangerText,
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    textAlign: 'center',
  },
  summaryTop: {
    marginTop: spacing.xl,
    gap: spacing.sm,
  },
  endBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
  },
  endBadgeNeutral: {
    backgroundColor: colors.surfaceMuted,
  },
  endBadgeWarn: {
    backgroundColor: colors.dangerSoft,
  },
  endBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  endBadgeNeutralText: {
    color: colors.textSecondary,
  },
  endBadgeWarnText: {
    color: colors.dangerText,
  },
  summaryTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  summarySubtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
    color: colors.textMuted,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
});
