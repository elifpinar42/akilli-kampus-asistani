import { StyleSheet, View } from 'react-native';

import { MONTHS_TR } from '@/constants/dates';
import { Spacing } from '@/constants/theme';
import { addDays, addMonthsClamped, fromDateKey, toDateKey } from '@/lib/calendar';
import { Stepper } from './time-field';
import { ThemedText } from './themed-text';

/**
 * "YYYY-MM-DD" tarihini gün / ay / yıl adımlayıcılarıyla düzenleyen girdi.
 * (Expo Go'da ek paket gerektirmeyen, tüm platformlarda aynı çalışan çözüm.)
 */

const MIN_YEAR = 2020;
const MAX_YEAR = 2100;

type DateFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

export function DateField({ label, value, onChange }: DateFieldProps) {
  const date = fromDateKey(value);
  const year = date.getFullYear();

  const change = (next: Date) => {
    const nextYear = next.getFullYear();
    if (nextYear >= MIN_YEAR && nextYear <= MAX_YEAR) {
      onChange(toDateKey(next));
    }
  };

  return (
    <View style={styles.container}>
      <ThemedText type="smallBold" themeColor="text">
        {label}
      </ThemedText>
      <View style={styles.row}>
        <Stepper
          label="Gün"
          value={String(date.getDate())}
          onDecrement={() => change(addDays(date, -1))}
          onIncrement={() => change(addDays(date, 1))}
          canDecrement
          canIncrement
        />
        <Stepper
          label="Ay"
          value={MONTHS_TR[date.getMonth()]}
          onDecrement={() => change(addMonthsClamped(date, -1))}
          onIncrement={() => change(addMonthsClamped(date, 1))}
          canDecrement
          canIncrement
        />
        <Stepper
          label="Yıl"
          value={String(year)}
          onDecrement={() => change(addMonthsClamped(date, -12))}
          onIncrement={() => change(addMonthsClamped(date, 12))}
          canDecrement={year > MIN_YEAR}
          canIncrement={year < MAX_YEAR}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
