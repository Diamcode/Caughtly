import { StyleSheet, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';

import { dateFromCatchUpTime, formatCatchUpTime } from '@/lib/prefs';

type TimePickerProps = {
  value: string;
  onChange: (value: string) => void;
};

export function TimePicker({ value, onChange }: TimePickerProps) {
  return (
    <View style={styles.host}>
      <DateTimePicker
        value={dateFromCatchUpTime(value)}
        mode="time"
        display="spinner"
        minuteInterval={5}
        onValueChange={(_event, date) => {
          if (date) onChange(formatCatchUpTime(date));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    height: 216,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
