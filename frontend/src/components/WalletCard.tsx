import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../theme/tokens';
import { PrimaryButton } from './PrimaryButton';

interface WalletCardProps {
  balance: number;
  toppingUp: boolean;
  onTopUp: (amount: number) => void;
}

export function WalletCard({
  balance,
  toppingUp,
  onTopUp,
}: WalletCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.caption}>Wallet Balance</Text>
          <Text style={styles.balance}>₹{balance}</Text>
        </View>
        <View style={styles.ratePill}>
          <Text style={styles.rateText}>₹1 / min</Text>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <PrimaryButton
          label="+ Add ₹5"
          variant="secondary"
          loading={toppingUp}
          onPress={() => onTopUp(5)}
          style={styles.topUpButton}
        />
        <PrimaryButton
          label="+ Add ₹10"
          variant="secondary"
          loading={toppingUp}
          onPress={() => onTopUp(10)}
          style={styles.topUpButton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  caption: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  balance: {
    fontSize: 36,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  ratePill: {
    backgroundColor: colors.accentSoft,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
  },
  rateText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.accentText,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  topUpButton: {
    flex: 1,
    minHeight: 42,
  },
});
