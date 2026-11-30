import { StyleSheet } from 'react-native';
import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle } from '@expo/ui/swift-ui/modifiers';

import { dateFromCatchUpTime, formatCatchUpTime } from '@/lib/prefs';

type TimePickerProps = {
  value: string;
  onChange: (value: string) => void;
};

export function TimePicker({ value, onChange }: TimePickerProps) {
  return (
    <Host style={styles.host} colorScheme="light">
      <DatePicker
        title=""
        selection={dateFromCatchUpTime(value)}
        displayedComponents={['hourAndMinute']}
        modifiers={[datePickerStyle('wheel')]}
        onDateChange={(date) => onChange(formatCatchUpTime(date))}
      />
    </Host>
  );
}

const styles = StyleSheet.create({
  host: {
    height: 216,
    alignSelf: 'stretch',
  },
});
