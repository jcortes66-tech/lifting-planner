import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { GOAL_OPTIONS } from '@/constants/profile-options';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  selected: string[];
  onToggle: (goal: string) => void;
};

// A grid of tappable pills for choosing fitness goals
export function GoalsPicker({ selected, onToggle }: Props) {
  const theme = useTheme();

  return (
    <View style={styles.wrap}>
      {GOAL_OPTIONS.map((goal) => {
        const isSelected = selected.includes(goal);
        return (
          <Pressable
            key={goal}
            onPress={() => onToggle(goal)}
            style={[
              styles.chip,
              {
                borderColor: theme.border,
                backgroundColor: isSelected ? theme.text : 'transparent',
              },
            ]}>
            <ThemedText type="small" themeColor={isSelected ? 'background' : 'text'}>
              {goal}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
});