import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ScreenContainer } from "@/components/screen-container";
import { tokens } from "@/src/theme/tokens";

const COLORS = {
  paper: tokens.color.canvas,
  paperBright: tokens.color.canvasAlt,
  ink: tokens.color.ink,
  muted: tokens.color.inkMuted,
  subtle: tokens.color.inkSubtle,
  line: tokens.color.line,
  coral: tokens.color.coral,
  coralSoft: tokens.color.coralSoft,
  butter: tokens.color.butter,
  butterSoft: tokens.color.butterSoft,
  seafoam: tokens.color.seafoam,
  seafoamSoft: tokens.color.seafoamSoft,
  white: tokens.color.white,
};

const TONES = [
  { id: "clear", label: "Clear & direct", note: "Easy to scan", icon: "short-text" as const },
  { id: "bold", label: "Bold & persuasive", note: "Built to move", icon: "campaign" as const },
  { id: "warm", label: "Warm & human", note: "Built to connect", icon: "favorite-border" as const },
];

const LENGTHS = [
  { id: "short", label: "Quick pitch", detail: "5–7 slides", minutes: "5 min" },
  { id: "standard", label: "Standard story", detail: "8–12 slides", minutes: "10 min" },
  { id: "deep", label: "Deep dive", detail: "13–18 slides", minutes: "20 min" },
];

const STEP_LABELS = ["Topic", "Audience", "Tone", "Length", "Review"];

type ToneId = (typeof TONES)[number]["id"];
type LengthId = (typeof LENGTHS)[number]["id"];

function Wordmark() {
  return (
    <View style={styles.wordmarkRow}>
      <Text style={styles.wordmark}>DECK</Text>
      <View style={styles.wordmarkDot} />
      <Text style={styles.wordmark}>START</Text>
    </View>
  );
}

function ProgressRail({ step }: { step: number }) {
  return (
    <View style={styles.progressWrap} accessibilityLabel={`Step ${step + 1} of 5`}>
      <View style={styles.progressLabels}>
        <Text style={styles.progressEyebrow}>BUILD YOUR BRIEF</Text>
        <Text style={styles.progressCount}>{String(step + 1).padStart(2, "0")} / 05</Text>
      </View>
      <View style={styles.progressRail}>
        {STEP_LABELS.map((label, index) => (
          <View key={label} style={styles.progressItem}>
            <View
              style={[
                styles.progressSegment,
                index <= step ? styles.progressSegmentActive : undefined,
              ]}
            />
            <Text style={[styles.progressLabel, index === step ? styles.progressLabelActive : undefined]}>
              {label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function PrimaryButton({
  label,
  onPress,
  disabled = false,
  icon = "arrow-forward",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: keyof typeof MaterialIcons.glyphMap;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        disabled ? styles.primaryButtonDisabled : undefined,
        pressed && !disabled ? styles.primaryButtonPressed : undefined,
      ]}
    >
      <Text style={[styles.primaryButtonText, disabled ? styles.primaryButtonTextDisabled : undefined]}>
        {label}
      </Text>
      <MaterialIcons name={icon} size={20} color={disabled ? COLORS.muted : COLORS.white} />
    </Pressable>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => [styles.backButton, pressed ? styles.backButtonPressed : undefined]}
    >
      <MaterialIcons name="arrow-back" size={18} color={COLORS.ink} />
      <Text style={styles.backButtonText}>Back</Text>
    </Pressable>
  );
}

function FieldLabel({ children, optional = false }: { children: string; optional?: boolean }) {
  return (
    <View style={styles.fieldLabelRow}>
      <Text style={styles.fieldLabel}>{children}</Text>
      {optional ? <Text style={styles.optionalLabel}>OPTIONAL</Text> : null}
    </View>
  );
}

function TopicStep({ value, onChange, onNext }: { value: string; onChange: (value: string) => void; onNext: () => void }) {
  return (
    <View style={styles.stepContent}>
      <View style={styles.kickerRow}>
        <View style={styles.kickerMark} />
        <Text style={styles.kicker}>LET&apos;S START WITH THE BIG IDEA</Text>
      </View>
      <Text style={styles.headline}>Make the room ready.</Text>
      <Text style={styles.subheadline}>
        What is this deck about? Give it a working title — you can always sharpen it later.
      </Text>
      <View style={styles.formBlock}>
        <FieldLabel>Presentation topic</FieldLabel>
        <TextInput
          autoFocus
          value={value}
          onChangeText={onChange}
          placeholder="e.g. Q3 product launch"
          placeholderTextColor={COLORS.subtle}
          returnKeyType="next"
          onSubmitEditing={onNext}
          style={styles.textInput}
          selectionColor={COLORS.coral}
          maxLength={80}
        />
        <Text style={styles.helperText}>A rough idea is enough for now.</Text>
      </View>
      <View style={styles.exampleCard}>
        <View style={styles.exampleIcon}>
          <MaterialIcons name="lightbulb-outline" size={18} color={COLORS.coral} />
        </View>
        <View style={styles.exampleCopy}>
          <Text style={styles.exampleLabel}>GOOD STARTERS</Text>
          <Text style={styles.exampleText}>A new way to onboard customers · The case for going remote</Text>
        </View>
      </View>
      <PrimaryButton label="Continue" onPress={onNext} disabled={!value.trim()} />
    </View>
  );
}

function AudienceStep({ value, onChange, onNext, onBack }: { value: string; onChange: (value: string) => void; onNext: () => void; onBack: () => void }) {
  return (
    <View style={styles.stepContent}>
      <BackButton onPress={onBack} />
      <View style={styles.kickerRow}>
        <View style={[styles.kickerMark, { backgroundColor: COLORS.butter }]} />
        <Text style={styles.kicker}>A GOOD DECK KNOWS ITS ROOM</Text>
      </View>
      <Text style={styles.headline}>Who’s on the other side?</Text>
      <Text style={styles.subheadline}>
        Tell us who you’re speaking to so the story can meet them where they are.
      </Text>
      <View style={styles.formBlock}>
        <FieldLabel>Audience</FieldLabel>
        <TextInput
          autoFocus
          value={value}
          onChangeText={onChange}
          placeholder="e.g. Senior leadership team"
          placeholderTextColor={COLORS.subtle}
          returnKeyType="next"
          onSubmitEditing={onNext}
          style={styles.textInput}
          selectionColor={COLORS.coral}
          maxLength={80}
        />
        <Text style={styles.helperText}>A role, group, or room full of people.</Text>
      </View>
      <View style={[styles.audiencePrompt, { backgroundColor: COLORS.seafoamSoft }]}>
        <MaterialIcons name="groups" size={21} color={COLORS.ink} />
        <Text style={styles.audiencePromptText}>Think about what they need to believe, feel, or do next.</Text>
      </View>
      <PrimaryButton label="Next: choose a tone" onPress={onNext} disabled={!value.trim()} />
    </View>
  );
}

function ToneStep({ value, onChange, onNext, onBack }: { value: ToneId | null; onChange: (value: ToneId) => void; onNext: () => void; onBack: () => void }) {
  return (
    <View style={styles.stepContent}>
      <BackButton onPress={onBack} />
      <View style={styles.kickerRow}>
        <View style={[styles.kickerMark, { backgroundColor: COLORS.coral }]} />
        <Text style={styles.kicker}>FIND YOUR VOICE</Text>
      </View>
      <Text style={styles.headline}>How should it feel?</Text>
      <Text style={styles.subheadline}>Choose the energy that should carry the story from first slide to last.</Text>
      <View style={styles.choiceStack}>
        {TONES.map((tone) => {
          const selected = value === tone.id;
          return (
            <Pressable
              key={tone.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(tone.id)}
              style={({ pressed }) => [styles.choiceCard, selected ? styles.choiceCardSelected : undefined, pressed ? styles.choiceCardPressed : undefined]}
            >
              <View style={[styles.choiceIcon, selected ? styles.choiceIconSelected : undefined]}>
                <MaterialIcons name={tone.icon} size={21} color={selected ? COLORS.white : COLORS.ink} />
              </View>
              <View style={styles.choiceCopy}>
                <Text style={styles.choiceTitle}>{tone.label}</Text>
                <Text style={styles.choiceNote}>{tone.note}</Text>
              </View>
              <View style={[styles.radio, selected ? styles.radioSelected : undefined]}>
                {selected ? <View style={styles.radioDot} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      <PrimaryButton label="Choose a length" onPress={onNext} disabled={!value} />
    </View>
  );
}

function LengthStep({ value, onChange, onNext, onBack }: { value: LengthId | null; onChange: (value: LengthId) => void; onNext: () => void; onBack: () => void }) {
  return (
    <View style={styles.stepContent}>
      <BackButton onPress={onBack} />
      <View style={styles.kickerRow}>
        <View style={[styles.kickerMark, { backgroundColor: COLORS.seafoam }]} />
        <Text style={styles.kicker}>SET THE PACE</Text>
      </View>
      <Text style={styles.headline}>How much room do we have?</Text>
      <Text style={styles.subheadline}>Pick a starting size. DeckStart will keep the story focused.</Text>
      <View style={styles.lengthStack}>
        {LENGTHS.map((length, index) => {
          const selected = value === length.id;
          return (
            <Pressable
              key={length.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(length.id)}
              style={({ pressed }) => [styles.lengthCard, selected ? styles.lengthCardSelected : undefined, pressed ? styles.choiceCardPressed : undefined]}
            >
              <View style={[styles.lengthNumber, selected ? styles.lengthNumberSelected : undefined]}>
                <Text style={[styles.lengthNumberText, selected ? styles.lengthNumberTextSelected : undefined]}>0{index + 1}</Text>
              </View>
              <View style={styles.lengthCopy}>
                <Text style={styles.lengthTitle}>{length.label}</Text>
                <Text style={styles.lengthDetail}>{length.detail}</Text>
              </View>
              <Text style={styles.lengthTime}>{length.minutes}</Text>
            </Pressable>
          );
        })}
      </View>
      <PrimaryButton label="Add an optional goal" onPress={onNext} disabled={!value} />
    </View>
  );
}

function GoalStep({ value, onChange, onNext, onBack }: { value: string; onChange: (value: string) => void; onNext: () => void; onBack: () => void }) {
  return (
    <View style={styles.stepContent}>
      <BackButton onPress={onBack} />
      <View style={styles.kickerRow}>
        <View style={[styles.kickerMark, { backgroundColor: COLORS.coral }]} />
        <Text style={styles.kicker}>ONE LAST DETAIL</Text>
      </View>
      <Text style={styles.headline}>What should happen next?</Text>
      <Text style={styles.subheadline}>A clear goal gives every slide a job. Skip this if you’re still finding the shape.</Text>
      <View style={styles.formBlock}>
        <FieldLabel optional>Desired outcome</FieldLabel>
        <TextInput
          autoFocus
          value={value}
          onChangeText={onChange}
          placeholder="e.g. Get approval for the pilot"
          placeholderTextColor={COLORS.subtle}
          returnKeyType="done"
          onSubmitEditing={onNext}
          style={[styles.textInput, styles.multilineInput]}
          selectionColor={COLORS.coral}
          maxLength={140}
          multiline
          textAlignVertical="top"
        />
        <Text style={styles.helperText}>What do you want the audience to do, decide, or remember?</Text>
      </View>
      <View style={styles.skipNote}>
        <MaterialIcons name="auto-awesome" size={17} color={COLORS.coral} />
        <Text style={styles.skipNoteText}>You can leave this blank and define it while you write.</Text>
      </View>
      <PrimaryButton label="Review my brief" onPress={onNext} />
    </View>
  );
}

function ReviewStep({ topic, audience, tone, length, goal, onBack, onRestart }: { topic: string; audience: string; tone: ToneId | null; length: LengthId | null; goal: string; onBack: () => void; onRestart: () => void }) {
  const toneLabel = TONES.find((item) => item.id === tone)?.label ?? "Not set";
  const lengthOption = LENGTHS.find((item) => item.id === length);
  return (
    <View style={styles.stepContent}>
      <BackButton onPress={onBack} />
      <View style={styles.kickerRow}>
        <View style={[styles.kickerMark, { backgroundColor: COLORS.butter }]} />
        <Text style={styles.kicker}>YOUR STARTING POINT</Text>
      </View>
      <Text style={styles.headline}>Shape the brief.</Text>
      <Text style={styles.subheadline}>Here’s the lens DeckStart will use when it helps you build the story.</Text>
      <View style={styles.briefCard}>
        <View style={styles.briefPreview}>
          <View style={styles.previewTopLine} />
          <View style={styles.previewAccent} />
          <View style={styles.previewTitleLine} />
          <View style={styles.previewTitleLineShort} />
          <View style={styles.previewRule} />
          <View style={styles.previewBodyLine} />
          <View style={styles.previewBodyLine} />
          <View style={styles.previewBodyLineShort} />
          <Text style={styles.previewNumber}>01</Text>
        </View>
        <View style={styles.briefMeta}>
          <Text style={styles.briefMetaLabel}>DECK BRIEF</Text>
          <Text style={styles.briefTopic}>{topic}</Text>
          <Text style={styles.briefAudience}>For {audience}</Text>
        </View>
      </View>
      <View style={styles.summaryList}>
        <SummaryRow icon="graphic-eq" label="Voice" value={toneLabel} />
        <SummaryRow icon="view-carousel" label="Scope" value={lengthOption ? `${lengthOption.label} · ${lengthOption.detail}` : "Not set"} />
        <SummaryRow icon="flag" label="Goal" value={goal.trim() || "Define as you go"} />
      </View>
      <View style={styles.readyNote}>
        <MaterialIcons name="check-circle-outline" size={20} color={COLORS.ink} />
        <Text style={styles.readyNoteText}>A good brief leaves room for the story to surprise you.</Text>
      </View>
      <PrimaryButton label="Start building" icon="north-east" onPress={onRestart} />
      <Pressable accessibilityRole="button" onPress={onRestart} style={({ pressed }) => [styles.resetButton, pressed ? styles.resetButtonPressed : undefined]}>
        <Text style={styles.resetButtonText}>Start over with a new idea</Text>
      </Pressable>
    </View>
  );
}

function SummaryRow({ icon, label, value }: { icon: keyof typeof MaterialIcons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <View style={styles.summaryIcon}>
        <MaterialIcons name={icon} size={18} color={COLORS.coral} />
      </View>
      <View style={styles.summaryCopy}>
        <Text style={styles.summaryLabel}>{label}</Text>
        <Text style={styles.summaryValue} numberOfLines={2}>{value}</Text>
      </View>
      <MaterialIcons name="chevron-right" size={19} color={COLORS.subtle} />
    </View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("");
  const [tone, setTone] = useState<ToneId | null>(null);
  const [length, setLength] = useState<LengthId | null>(null);
  const [goal, setGoal] = useState("");

  const reset = () => {
    setStep(0);
    setTopic("");
    setAudience("");
    setTone(null);
    setLength(null);
    setGoal("");
  };

  const stepContent = useMemo(() => {
    if (step === 0) return <TopicStep value={topic} onChange={setTopic} onNext={() => setStep(1)} />;
    if (step === 1) return <AudienceStep value={audience} onChange={setAudience} onNext={() => setStep(2)} onBack={() => setStep(0)} />;
    if (step === 2) return <ToneStep value={tone} onChange={setTone} onNext={() => setStep(3)} onBack={() => setStep(1)} />;
    if (step === 3) return <LengthStep value={length} onChange={setLength} onNext={() => setStep(4)} onBack={() => setStep(2)} />;
    if (step === 4) return <GoalStep value={goal} onChange={setGoal} onNext={() => setStep(5)} onBack={() => setStep(3)} />;
    return <ReviewStep topic={topic} audience={audience} tone={tone} length={length} goal={goal} onBack={() => setStep(4)} onRestart={reset} />;
  }, [audience, goal, length, step, tone, topic]);

  const visibleProgressStep = Math.min(step, 4);

  return (
    <ScreenContainer
      containerClassName="bg-background"
      safeAreaClassName="bg-background"
      edges={["top", "left", "right"]}
    >
      <KeyboardAvoidingView style={[styles.flex, styles.canvas]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom, 20) + 24 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.masthead}>
            <Wordmark />
            <Text style={styles.mastheadHint}>{step === 5 ? "READY TO GO" : "A BETTER FIRST SLIDE"}</Text>
          </View>
          <ProgressRail step={visibleProgressStep} />
          {stepContent}
          <Text style={styles.footerNote}>DECKSTART · A CLEARER WAY IN</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  canvas: { backgroundColor: COLORS.paper },
  scrollContent: { paddingHorizontal: tokens.space.xl, paddingTop: tokens.space.lg },
  masthead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: tokens.space.xxl },
  wordmarkRow: { flexDirection: "row", alignItems: "center" },
  wordmark: { color: COLORS.ink, fontSize: tokens.type.mono.size, fontWeight: "800", fontFamily: tokens.type.mono.family, letterSpacing: 1.7 },
  wordmarkDot: { width: 7, height: 7, borderRadius: tokens.radius.pill, backgroundColor: COLORS.coral, marginHorizontal: tokens.space.xs, marginTop: 2 },
  mastheadHint: { color: COLORS.muted, fontSize: 10, fontWeight: "700", letterSpacing: 1.2 },
  progressWrap: { marginBottom: tokens.space.xxl },
  progressLabels: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: tokens.space.sm },
  progressEyebrow: { color: COLORS.muted, fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  progressCount: { color: COLORS.butter, fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  progressRail: { flexDirection: "row", gap: tokens.space.xs },
  progressItem: { flex: 1, gap: tokens.space.xs },
  progressSegment: { height: tokens.space.xs, borderRadius: tokens.radius.pill, backgroundColor: COLORS.line },
  progressSegmentActive: { backgroundColor: COLORS.butter },
  progressLabel: { color: COLORS.subtle, fontSize: 9, fontWeight: "700", letterSpacing: 0.2 },
  progressLabelActive: { color: COLORS.ink },
  stepContent: { gap: 0 },
  kickerRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  kickerMark: { width: 9, height: 9, borderRadius: 2, backgroundColor: COLORS.coral, transform: [{ rotate: "45deg" }] },
  kicker: { color: COLORS.muted, fontSize: 10, fontWeight: "800", letterSpacing: 1.25 },
  headline: { color: COLORS.ink, fontSize: tokens.type.display.size, lineHeight: tokens.type.display.lineHeight, fontWeight: tokens.type.display.weight, fontFamily: tokens.type.display.family, letterSpacing: -1.2, marginBottom: tokens.space.md },
  subheadline: { color: COLORS.muted, fontSize: tokens.type.body.size, lineHeight: tokens.type.body.lineHeight, fontFamily: tokens.type.body.family, marginBottom: tokens.space.xl, maxWidth: 360 },
  formBlock: { backgroundColor: COLORS.paperBright, borderColor: COLORS.line, borderWidth: 1, borderRadius: tokens.radius.lg, padding: tokens.space.lg, marginBottom: tokens.space.md, ...tokens.shadow.card },
  fieldLabelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 11 },
  fieldLabel: { color: COLORS.ink, fontSize: 12, fontWeight: "800", letterSpacing: 0.45 },
  optionalLabel: { color: COLORS.coral, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  textInput: { minHeight: 54, color: COLORS.ink, fontSize: tokens.type.title.size, fontWeight: tokens.type.title.weight, fontFamily: tokens.type.body.family, paddingVertical: tokens.space.xs },
  multilineInput: { minHeight: 105, fontSize: 17, lineHeight: 25, paddingTop: 4 },
  helperText: { color: COLORS.muted, fontSize: 12, lineHeight: 17, marginTop: 6 },
  exampleCard: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.coralSoft, borderRadius: tokens.radius.md, padding: tokens.space.md, marginBottom: tokens.space.xl },
  exampleIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center", marginRight: 11 },
  exampleCopy: { flex: 1 },
  exampleLabel: { color: COLORS.coral, fontSize: 9, fontWeight: "800", letterSpacing: 1.05, marginBottom: 4 },
  exampleText: { color: COLORS.ink, fontSize: 12, lineHeight: 17 },
  audiencePrompt: { flexDirection: "row", alignItems: "center", gap: 11, borderRadius: 14, padding: 15, marginBottom: 30 },
  audiencePromptText: { color: COLORS.ink, flex: 1, fontSize: 13, lineHeight: 19, fontWeight: "600" },
  primaryButton: { minHeight: 58, borderRadius: tokens.radius.lg, backgroundColor: COLORS.coral, paddingHorizontal: tokens.space.lg, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: tokens.space.sm, marginTop: 2, ...tokens.shadow.card },
  primaryButtonDisabled: { backgroundColor: COLORS.line },
  primaryButtonPressed: { opacity: 0.84, transform: [{ scale: 0.99 }] },
  primaryButtonText: { color: COLORS.white, fontSize: 15, fontWeight: "800", letterSpacing: 0.1 },
  primaryButtonTextDisabled: { color: COLORS.muted },
  backButton: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", marginBottom: 27, paddingVertical: 3 },
  backButtonPressed: { opacity: 0.55 },
  backButtonText: { color: COLORS.ink, fontSize: 13, fontWeight: "700" },
  choiceStack: { gap: 10, marginBottom: 28 },
  choiceCard: { minHeight: 77, flexDirection: "row", alignItems: "center", borderRadius: tokens.radius.lg, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.paperBright, padding: tokens.space.md, ...tokens.shadow.card },
  choiceCardSelected: { borderColor: COLORS.coral, backgroundColor: COLORS.coralSoft },
  choiceCardPressed: { opacity: 0.82 },
  choiceIcon: { width: 43, height: 43, borderRadius: 13, backgroundColor: COLORS.butterSoft, alignItems: "center", justifyContent: "center", marginRight: 12 },
  choiceIconSelected: { backgroundColor: COLORS.coral },
  choiceCopy: { flex: 1 },
  choiceTitle: { color: COLORS.ink, fontSize: 15, fontWeight: "800", marginBottom: 3 },
  choiceNote: { color: COLORS.muted, fontSize: 12 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: COLORS.line, alignItems: "center", justifyContent: "center" },
  radioSelected: { borderColor: COLORS.coral },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.coral },
  lengthStack: { gap: 10, marginBottom: 28 },
  lengthCard: { minHeight: 78, flexDirection: "row", alignItems: "center", borderRadius: tokens.radius.lg, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.paperBright, padding: tokens.space.md, ...tokens.shadow.card },
  lengthCardSelected: { borderColor: COLORS.coral, backgroundColor: COLORS.coralSoft },
  lengthNumber: { width: 40, height: 40, borderRadius: 12, backgroundColor: COLORS.butterSoft, alignItems: "center", justifyContent: "center", marginRight: 12 },
  lengthNumberSelected: { backgroundColor: COLORS.coral },
  lengthNumberText: { color: COLORS.ink, fontSize: 12, fontWeight: "800", letterSpacing: 0.5 },
  lengthNumberTextSelected: { color: COLORS.white },
  lengthCopy: { flex: 1 },
  lengthTitle: { color: COLORS.ink, fontSize: 15, fontWeight: "800", marginBottom: 3 },
  lengthDetail: { color: COLORS.muted, fontSize: 12 },
  lengthTime: { color: COLORS.coral, fontSize: 12, fontWeight: "800" },
  briefCard: { minHeight: 176, flexDirection: "row", backgroundColor: COLORS.ink, borderRadius: 19, padding: 16, marginBottom: 19, overflow: "hidden" },
  briefPreview: { width: 106, height: 143, borderRadius: 10, backgroundColor: COLORS.paper, padding: 12, position: "relative", marginRight: 15 },
  previewTopLine: { width: 37, height: 4, backgroundColor: COLORS.ink, borderRadius: 4, marginBottom: 15 },
  previewAccent: { width: 19, height: 3, backgroundColor: COLORS.coral, borderRadius: 2, marginBottom: 8 },
  previewTitleLine: { width: 67, height: 8, backgroundColor: COLORS.ink, borderRadius: 3, marginBottom: 5 },
  previewTitleLineShort: { width: 46, height: 8, backgroundColor: COLORS.ink, borderRadius: 3, marginBottom: 18 },
  previewRule: { width: 82, height: 1, backgroundColor: COLORS.line, marginBottom: 11 },
  previewBodyLine: { width: 66, height: 3, backgroundColor: COLORS.subtle, borderRadius: 3, marginBottom: 5 },
  previewBodyLineShort: { width: 49, height: 3, backgroundColor: COLORS.subtle, borderRadius: 3 },
  previewNumber: { position: "absolute", bottom: 9, right: 10, color: COLORS.coral, fontSize: 9, fontWeight: "800" },
  briefMeta: { flex: 1, paddingTop: 7 },
  briefMetaLabel: { color: COLORS.butter, fontSize: 9, fontWeight: "800", letterSpacing: 1.3, marginBottom: 13 },
  briefTopic: { color: COLORS.white, fontSize: 20, lineHeight: 25, fontWeight: "800", marginBottom: 12 },
  briefAudience: { color: COLORS.seafoamSoft, fontSize: 13, lineHeight: 18 },
  summaryList: { gap: 9, marginBottom: 20 },
  summaryRow: { minHeight: 63, flexDirection: "row", alignItems: "center", backgroundColor: COLORS.paperBright, borderColor: COLORS.line, borderWidth: 1, borderRadius: tokens.radius.md, paddingHorizontal: tokens.space.md, ...tokens.shadow.card },
  summaryIcon: { width: 35, height: 35, borderRadius: 10, backgroundColor: COLORS.coralSoft, alignItems: "center", justifyContent: "center", marginRight: 11 },
  summaryCopy: { flex: 1 },
  summaryLabel: { color: COLORS.muted, fontSize: 10, fontWeight: "800", letterSpacing: 0.65, marginBottom: 4 },
  summaryValue: { color: COLORS.ink, fontSize: 14, lineHeight: 18, fontWeight: "700" },
  readyNote: { flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: COLORS.seafoam, borderRadius: 14, padding: 14, marginBottom: 27 },
  readyNoteText: { color: COLORS.ink, flex: 1, fontSize: 12, lineHeight: 18, fontWeight: "600" },
  resetButton: { alignItems: "center", paddingVertical: 17 },
  resetButtonPressed: { opacity: 0.5 },
  resetButtonText: { color: COLORS.muted, fontSize: 12, fontWeight: "700" },
  skipNote: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 26, paddingHorizontal: 3 },
  skipNoteText: { color: COLORS.muted, fontSize: 12, lineHeight: 17, flex: 1 },
  footerNote: { textAlign: "center", color: COLORS.subtle, fontSize: 9, fontWeight: "800", letterSpacing: 1.25, paddingTop: 31 },
});
