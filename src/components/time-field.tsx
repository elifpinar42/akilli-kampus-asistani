import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';

/**
 * "HH:MM" biçimindeki saat değerini artır/azalt adımlarıyla düzenlemek
 * için kullanılan bileşik girdi: saat ve dakika adımlayıcıları yan yana.
 *
 * Dakikalar 5'er adımlı ve 55 → 0 şeklinde döner; saat verilen
 * sınırların dışına çıkamaz (dersler 07:00–22:00 arası varsayılır).
 */

const DEFAULT_MIN_HOUR = 7;
const DEFAULT_MAX_HOUR = 22;
const MINUTE_STEP = 5;

type TimeFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** İzin verilen en erken / en geç saat (varsayılan 7–22; ödevler için 0–23). */
  minHour?: number;
  maxHour?: number;
};

function padTwo(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

export function TimeField({
  label,
  value,
  onChange,
  minHour: MIN_HOUR = DEFAULT_MIN_HOUR,
  maxHour: MAX_HOUR = DEFAULT_MAX_HOUR,
}: TimeFieldProps) {
  const [hourText, minuteText] = value.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);

  const setParts = (newHour: number, newMinute: number) =>
    onChange(`${padTwo(newHour)}:${padTwo(newMinute)}`);

  const stepMinute = (direction: 1 | -1) => {
    const next = minute + direction * MINUTE_STEP;
    if (next > 59) {
      if (hour < MAX_HOUR) setParts(hour + 1, 0);
    } else if (next < 0) {
      if (hour > MIN_HOUR) setParts(hour - 1, 60 - MINUTE_STEP);
    } else {
      setParts(hour, next);
    }
  };

  return (
    <View style={styles.container}>
      <ThemedText type="smallBold" themeColor="text">
        {label}
      </ThemedText>
      <View style={styles.row}>
        <Stepper
          label="Saat"
          value={padTwo(hour)}
          onDecrement={() => hour > MIN_HOUR && setParts(hour - 1, minute)}
          onIncrement={() => hour < MAX_HOUR && setParts(hour + 1, minute)}
          canDecrement={hour > MIN_HOUR}
          canIncrement={hour < MAX_HOUR}
        />
        <ThemedText type="smallBold" themeColor="textSecondary">
          :
        </ThemedText>
        <Stepper
          label="Dakika"
          value={padTwo(minute)}
          onDecrement={() => stepMinute(-1)}
          onIncrement={() => stepMinute(1)}
          canDecrement
          canIncrement
        />
      </View>
    </View>
  );
}

type StepperProps = {
  label: string;
  value: string;
  onDecrement: () => void;
  onIncrement: () => void;
  canDecrement: boolean;
  canIncrement: boolean;
};

export function Stepper({ label, value, onDecrement, onIncrement, canDecrement, canIncrement }: StepperProps) {
  const theme = useTheme();

  const stepButton = (direction: 'dec' | 'inc', enabled: boolean, onPress: () => void) => (
    <Pressable
      accessibilityLabel={`${label} ${direction === 'dec' ? 'azalt' : 'artır'}`}
      accessibilityRole="button"
      disabled={!enabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.stepButton,
        { backgroundColor: theme.backgroundSelected, opacity: !enabled || pressed ? (enabled ? 0.7 : 0.35) : 1 },
      ]}>
      <ThemedText type="smallBold" themeColor={enabled ? 'text' : 'textSecondary'}>
        {direction === 'dec' ? '−' : '+'}
      </ThemedText>
    </Pressable>
  );

  return (
    <View
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.stepper, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      {stepButton('dec', canDecrement, onDecrement)}
      <ThemedText type="default" themeColor="text" style={styles.value}>
        {value}
      </ThemedText>
      {stepButton('inc', canIncrement, onIncrement)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.small,
    borderWidth: 1,
    overflow: 'hidden',
  },
  stepButton: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    minWidth: 40,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
