import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import type { TextInputInstance } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { API_BASE_URL } from '@/constants/api';
import { DisplayFonts, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';

type Exercise = { id: number; name: string; muscle_group: string | null };

// Matches the shape returned by GET /api/logs in backend/index.js.
type LoggedSet = {
  id: number;
  exercise_id: number;
  weight: number;
  reps: number;
  rpe: number | null;
  logged_at: string;
};

// Show the user after they try to submit
type Status = { type: 'success' | 'error'; message: string };

type Recommendation = {
  weight: number;
  reps: number;
  note: string;
  lastWeight: number;
  lastReps: number;
  lastRpe: number | null;
};

// A simple, explainable progressive-overload rule based on how hard the last set felt (RPE)
function getRecommendation(last: LoggedSet): Recommendation {
  const { weight, reps, rpe } = last;

  if (rpe != null) {
    if (rpe <= 6) {
      return {
        weight: weight + 5,
        reps,
        note: 'Last time felt manageable. Add 5 lb and keep the same reps.',
        lastWeight: weight,
        lastReps: reps,
        lastRpe: rpe,
      };
    }
    if (rpe <= 8) {
      return {
        weight,
        reps: reps + 1,
        note: 'Solid effort last time. Keep the same weight and aim for one more rep.',
        lastWeight: weight,
        lastReps: reps,
        lastRpe: rpe,
      };
    }
    return {
      weight,
      reps,
      note: 'That was close to max effort. Repeat the same weight and reps before adding more.',
      lastWeight: weight,
      lastReps: reps,
      lastRpe: rpe,
    };
  }

  // No RPE logged last time, fall back to a simple reps-based rule.
  if (reps >= 12) {
    return {
      weight: weight + 5,
      reps,
      note: 'You hit a high rep count last time. Add 5 lb and keep the same reps.',
      lastWeight: weight,
      lastReps: reps,
      lastRpe: null,
    };
  }
  return {
    weight,
    reps,
    note: 'Repeat the same weight and reps as last time.',
    lastWeight: weight,
    lastReps: reps,
    lastRpe: null,
  };
}

export default function LogScreen() {
  const theme = useTheme();
  const { token, logout } = useAuth();

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selected, setSelected] = useState<Exercise | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  // null 
  const [pickerCategory, setPickerCategory] = useState<string | null>(null);

  const [logs, setLogs] = useState<LoggedSet[]>([]);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [showRecommendation, setShowRecommendation] = useState(false);

  // Form fields are kept as strings
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [rpe, setRpe] = useState('');

  const [status, setStatus] = useState<Status | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const repsRef = useRef<TextInputInstance>(null);
  const rpeRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadExercises() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/exercises`);
        if (response.ok && !cancelled) {
          const data: Exercise[] = await response.json();
          setExercises(data);
          setSelected(
            (current) => current ?? data.find((e) => e.name === 'Barbell Bench Press') ?? data[0] ?? null
          );
        }
      } catch {
        // Picker just stays empty
      }
    }
    loadExercises();
    return () => {
      cancelled = true;
    };
  }, []);

  // Pulls in past logs so a recommendation can be shown 
  useEffect(() => {
    let cancelled = false;
    async function loadLogs() {
      try {
        const response = await fetch(`${API_BASE_URL}/api/logs`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.status === 401) {
          await logout();
          return;
        }
        if (response.ok && !cancelled) {
          setLogs(await response.json());
        }
      } catch {
        // No history available just means no recommendation popup 
      }
    }
    loadLogs();
    return () => {
      cancelled = true;
    };
  }, [token, logout]);

  // Muscle groups in the order they first appear
  const categories = useMemo(() => {
    const seen: string[] = [];
    for (const exercise of exercises) {
      const group = exercise.muscle_group ?? 'Other';
      if (!seen.includes(group)) seen.push(group);
    }
    return seen;
  }, [exercises]);

  const exercisesInCategory = useMemo(() => {
    if (!pickerCategory) return [];
    return exercises.filter((e) => (e.muscle_group ?? 'Other') === pickerCategory);
  }, [exercises, pickerCategory]);

  const openPicker = () => {
    setPickerCategory(null);
    setShowPicker(true);
  };

  const handleSelectExercise = (exercise: Exercise) => {
    setSelected(exercise);
    setShowPicker(false);

    // logs is sorted newest-first by the backend
    const lastLog = logs.find((log) => log.exercise_id === exercise.id);
    if (lastLog) {
      setRecommendation(getRecommendation(lastLog));
      setShowRecommendation(true);
    }
  };

  const handleUseRecommendation = () => {
    if (recommendation) {
      setWeight(String(recommendation.weight));
      setReps(String(recommendation.reps));
    }
    setShowRecommendation(false);
  };

  const handleSubmit = async () => {
    setStatus(null);

    if (!selected) {
      setStatus({ type: 'error', message: 'Choose an exercise first.' });
      return;
    }

    const weightValue = Number(weight);
    const repsValue = Number(reps);
    // RPE is optional — an empty field means "not provided", not "invalid".
    const rpeValue = rpe.trim() === '' ? undefined : Number(rpe);

    // Client-side validation mirrors the backend's rules
    if (!weight || Number.isNaN(weightValue) || weightValue <= 0) {
      setStatus({ type: 'error', message: 'Enter a valid weight.' });
      return;
    }
    if (!reps || Number.isNaN(repsValue) || !Number.isInteger(repsValue) || repsValue <= 0) {
      setStatus({ type: 'error', message: 'Enter a valid number of reps.' });
      return;
    }
    if (
      rpeValue !== undefined &&
      (Number.isNaN(rpeValue) || !Number.isInteger(rpeValue) || rpeValue < 1 || rpeValue > 10)
    ) {
      setStatus({ type: 'error', message: 'RPE must be a whole number between 1 and 10.' });
      return;
    }

    Keyboard.dismiss();
    setSubmitting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/logs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          exercise_id: selected.id,
          weight: weightValue,
          reps: repsValue,
          rpe: rpeValue,
        }),
      });

      if (response.status === 401) {
        await logout();
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        setStatus({ type: 'error', message: data.error ?? 'Something went wrong.' });
        return;
      }

      setStatus({ type: 'success', message: 'Set logged!' });
      setLogs((current) => [data, ...current]);
      setWeight('');
      setReps('');
      setRpe('');
    } catch {
      setStatus({ type: 'error', message: 'Could not reach the server. Is it running?' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <ThemedView style={styles.container}>
          <View style={styles.header}>
            <ThemedText type="eyebrow" themeColor="textSecondary">
              Today&apos;s Work
            </ThemedText>
          </View>
          <ThemedText>
            <ThemedText type="displayTitle">Log a </ThemedText>
            <ThemedText type="displayItalic" themeColor="textSecondary">
              set
            </ThemedText>
          </ThemedText>

          <Pressable
            onPress={openPicker}
            style={[styles.exercisePicker, { borderBottomColor: theme.border }]}>
            <ThemedText type="default" themeColor="textSecondary">
              {selected ? selected.name : 'Choose an exercise…'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Change
            </ThemedText>
          </Pressable>

          <ThemedText type="small" themeColor="textSecondary">
            Weight (lbs)
          </ThemedText>
          <TextInput
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
            placeholder="135"
            placeholderTextColor={theme.textSecondary}
            returnKeyType="next"
            onSubmitEditing={() => repsRef.current?.focus()}
            style={[
              styles.input,
              { color: theme.text, backgroundColor: theme.background, borderColor: theme.border },
            ]}
          />

          <ThemedText type="small" themeColor="textSecondary">
            Reps
          </ThemedText>
          <TextInput
            ref={repsRef}
            value={reps}
            onChangeText={setReps}
            keyboardType="number-pad"
            placeholder="8"
            placeholderTextColor={theme.textSecondary}
            returnKeyType="next"
            onSubmitEditing={() => rpeRef.current?.focus()}
            style={[
              styles.input,
              { color: theme.text, backgroundColor: theme.background, borderColor: theme.border },
            ]}
          />

          <ThemedText type="small" themeColor="textSecondary">
            RPE (optional, 1–10)
          </ThemedText>
          <TextInput
            ref={rpeRef}
            value={rpe}
            onChangeText={setRpe}
            keyboardType="number-pad"
            placeholder="7"
            placeholderTextColor={theme.textSecondary}
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
            style={[
              styles.input,
              { color: theme.text, backgroundColor: theme.background, borderColor: theme.border },
            ]}
          />

          <Pressable
            onPress={handleSubmit}
            disabled={submitting}
            style={[styles.button, { backgroundColor: theme.text, opacity: submitting ? 0.6 : 1 }]}>
            <ThemedText themeColor="background" type="smallBold">
              {submitting ? 'Logging…' : 'Log Set'}
            </ThemedText>
          </Pressable>

          {status && (
            <ThemedText
              style={[styles.status, status.type === 'error' ? styles.statusError : styles.statusSuccess]}>
              {status.message}
            </ThemedText>
          )}
        </ThemedView>
      </TouchableWithoutFeedback>

      <Modal visible={showPicker} animationType="slide" transparent onRequestClose={() => setShowPicker(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowPicker(false)} />
        <ThemedView style={[styles.modalSheet, { backgroundColor: theme.background }]}>
          {pickerCategory === null ? (
            <>
              <ThemedText type="eyebrow" themeColor="textSecondary" style={styles.modalTitle}>
                Choose a Category
              </ThemedText>
              <FlatList
                data={categories}
                keyExtractor={(item) => item}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => setPickerCategory(item)}
                    style={[styles.exerciseRow, { borderBottomColor: theme.border }]}>
                    <ThemedText type="default">{item}</ThemedText>
                    <ThemedText themeColor="textSecondary">›</ThemedText>
                  </Pressable>
                )}
              />
            </>
          ) : (
            <>
              <Pressable onPress={() => setPickerCategory(null)} style={styles.modalBack}>
                <ThemedText type="small" themeColor="textSecondary">
                  ‹ Categories
                </ThemedText>
              </Pressable>
              <ThemedText type="eyebrow" themeColor="textSecondary" style={styles.modalTitle}>
                {pickerCategory}
              </ThemedText>
              <FlatList
                data={exercisesInCategory}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => handleSelectExercise(item)}
                    style={[styles.exerciseRow, { borderBottomColor: theme.border }]}>
                    <ThemedText type={selected?.id === item.id ? 'smallBold' : 'default'}>
                      {item.name}
                    </ThemedText>
                  </Pressable>
                )}
              />
            </>
          )}
        </ThemedView>
      </Modal>

      <Modal
        visible={showRecommendation}
        animationType="fade"
        transparent
        onRequestClose={() => setShowRecommendation(false)}>
        <Pressable style={styles.recBackdrop} onPress={() => setShowRecommendation(false)} />
        <View style={styles.recCenterWrap} pointerEvents="box-none">
          <ThemedView style={[styles.recCard, { backgroundColor: theme.background }]}>
            <Pressable onPress={() => setShowRecommendation(false)} style={styles.recClose}>
              <ThemedText type="default" themeColor="textSecondary">
                ✕
              </ThemedText>
            </Pressable>

            <ThemedText type="eyebrow" themeColor="textSecondary">
              {selected?.name}
            </ThemedText>
            <ThemedText type="displayTitle" style={styles.recTitle}>
              Today&apos;s lift
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.recNote}>
              {recommendation?.note}
            </ThemedText>

            <View style={[styles.recDivider, { backgroundColor: theme.border }]} />

            {recommendation && (
              <>
                <ThemedText style={styles.recLine}>
                  <ThemedText themeColor="textSecondary">Last time: </ThemedText>
                  <ThemedText type="smallBold">
                    {recommendation.lastWeight} lbs × {recommendation.lastReps} reps
                  </ThemedText>
                  {recommendation.lastRpe != null && (
                    <ThemedText themeColor="textSecondary"> (RPE {recommendation.lastRpe})</ThemedText>
                  )}
                </ThemedText>
                <ThemedText themeColor="textSecondary" style={styles.recTry}>
                  → Try today: {recommendation.weight} lbs × {recommendation.reps} reps
                </ThemedText>
              </>
            )}

            <View style={[styles.recDivider, { backgroundColor: theme.border }]} />

            <View style={styles.recButtonsRow}>
              <Pressable
                onPress={() => setShowRecommendation(false)}
                style={[styles.recButtonSecondary, { borderColor: theme.border }]}>
                <ThemedText type="smallBold">Got it</ThemedText>
              </Pressable>
              <Pressable
                onPress={handleUseRecommendation}
                style={[styles.recButtonPrimary, { backgroundColor: theme.text }]}>
                <ThemedText themeColor="background" type="smallBold">
                  Use This
                </ThemedText>
              </Pressable>
            </View>
          </ThemedView>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.five,
    gap: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  exercisePicker: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingVertical: Spacing.two,
    marginBottom: Spacing.three,
  },
  input: {
    borderRadius: Spacing.two,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
    marginBottom: Spacing.two,
  },
  button: {
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    marginTop: Spacing.two,
  },
  status: {
    marginTop: Spacing.three,
    textAlign: 'center',
  },
  statusSuccess: {
    color: '#2e7d32',
  },
  statusError: {
    color: '#c62828',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  modalSheet: {
    maxHeight: '70%',
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.six,
  },
  modalTitle: {
    marginBottom: Spacing.three,
  },
  modalBack: {
    marginBottom: Spacing.two,
  },
  exerciseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderBottomWidth: 1,
  },
  recBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  recCenterWrap: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.five,
  },
  recCard: {
    width: '100%',
    borderRadius: Spacing.four,
    padding: Spacing.five,
  },
  recClose: {
    position: 'absolute',
    top: Spacing.three,
    right: Spacing.three,
    padding: Spacing.one,
    zIndex: 1,
  },
  recTitle: {
    marginTop: Spacing.one,
    marginBottom: Spacing.two,
  },
  recNote: {
    marginBottom: Spacing.three,
  },
  recDivider: {
    height: 1,
    marginBottom: Spacing.three,
  },
  recLine: {
    marginBottom: Spacing.two,
  },
  recTry: {
    fontFamily: DisplayFonts.italic,
    fontSize: 22,
    lineHeight: 28,
    marginBottom: Spacing.three,
  },
  recButtonsRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  recButtonSecondary: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  recButtonPrimary: {
    flex: 1,
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
});