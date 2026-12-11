import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { colors } from '../theme';

export default function PrimaryButton({ title, loading, onPress, disabled, secondary }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.85}
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.secondary,
        (disabled || loading) && styles.disabled
      ]}
    >
      {loading ? <ActivityIndicator color={secondary ? colors.primary : colors.white} /> : (
        <Text style={[styles.text, secondary && styles.secondaryText]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: colors.ink,
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 50,
    marginTop: 8,
    paddingHorizontal: 16
  },
  secondary: { backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1 },
  disabled: { opacity: 0.6 },
  text: { color: colors.white, fontSize: 16, fontWeight: '700' },
  secondaryText: { color: colors.ink }
});
