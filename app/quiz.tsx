import { useMemo, useState } from "react";
import { Platform, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { router } from "expo-router";

import { Button } from "../src/components/Button";
import { Chip } from "../src/components/Chip";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { Screen } from "../src/components/Screen";
import { Box, Row, Stack } from "../src/components/ui/Layout";
import { Surface } from "../src/components/ui/Surface";
import { Body, Display, Headline, Label, Meta, Title } from "../src/components/ui/Typography";
import { getQuizQuestions, scoreQuizAnswers, type QuizChannel } from "../src/repositories/quiz";
import { useConfig } from "../src/state/ConfigContext";
import { useTheme } from "../src/theme/ThemeContext";
import { iconContainers } from "../src/theme/tokens";
import { useT } from "../src/i18n/index";
import type { TranslationKey } from "../src/i18n/types";

const CHANNEL_ICONS: Record<QuizChannel, "chatbubble-outline" | "logo-whatsapp" | "mail-outline" | "call-outline"> = {
  sms: "chatbubble-outline",
  whatsapp: "logo-whatsapp",
  email: "mail-outline",
  phone: "call-outline",
};

const CHANNEL_LABELS: Record<QuizChannel, TranslationKey> = {
  sms: "quiz.channel.sms",
  whatsapp: "quiz.channel.whatsapp",
  email: "quiz.channel.email",
  phone: "quiz.channel.phone",
};

function QuizScreen() {
  const { colors, isDark } = useTheme();
  const config = useConfig();
  const t = useT();

  const questions = useMemo(() => getQuizQuestions(config.country), [config.country]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);

  const currentQuestion = questions[currentIndex];
  const selectedAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;
  const hasAnswered = selectedAnswer !== undefined;
  const isCorrect = hasAnswered && currentQuestion ? selectedAnswer === currentQuestion.isScam : false;
  const score = scoreQuizAnswers(questions, answers);

  function handleAnswer(guessIsScam: boolean) {
    if (!currentQuestion || hasAnswered) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: guessIsScam }));
  }

  function handleNext() {
    if (currentIndex + 1 >= questions.length) {
      setFinished(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  }

  function handleRestart() {
    setCurrentIndex(0);
    setAnswers({});
    setFinished(false);
  }

  if (finished) {
    return (
      <Screen
        topSlot={<FlowHeader />}
        eyebrow={t("quiz.eyebrow")}
        title={t("quiz.result.title")}
        description={t("quiz.result.subtitle")}
      >
        <Surface
          tone={score.percentage >= 67 ? "muted" : "caution"}
          variant="editorial"
          padding="lg"
          gap="md"
          style={score.percentage >= 67 ? { backgroundColor: colors.successSoft } : undefined}
        >
          <Stack align="center" gap="sm">
            <Box
              background={score.percentage >= 67 ? colors.success : colors.caution}
              radius="pill"
              width={iconContainers.lg}
              height={iconContainers.lg}
              align="center"
              justify="center"
            >
              <Icon
                name={score.percentage >= 67 ? "shield-checkmark-outline" : "warning-outline"}
                size="xl"
                color={colors.onPrimary}
              />
            </Box>
            <Display>{`${score.correct} / ${score.total}`}</Display>
            <Title align="center">
              {score.percentage === 100
                ? t("quiz.result.perfect")
                : score.percentage >= 67
                  ? t("quiz.result.good")
                  : t("quiz.result.practice")}
            </Title>
            <Body color={colors.textSoft} align="center">
              {t("quiz.result.summary", { correct: score.correct, total: score.total })}
            </Body>
          </Stack>
        </Surface>

        <Stack gap="sm">
          <Button variant="primary" size="lg" icon="refresh-outline" onPress={handleRestart}>
            {t("quiz.result.playAgain")}
          </Button>
          <Button variant="secondary" icon="home-outline" onPress={() => router.replace("/")}>
            {t("quiz.result.backHome")}
          </Button>
        </Stack>
      </Screen>
    );
  }

  if (!currentQuestion) return null;

  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow={t("quiz.eyebrow")}
      title={t("quiz.title")}
      description={t("quiz.description")}
    >
      <Row justify="space-between" align="center">
        <Label color={colors.primary}>
          {t("quiz.progress", { current: currentIndex + 1, total: questions.length })}
        </Label>
        <Chip
          size="sm"
          icon={CHANNEL_ICONS[currentQuestion.channel]}
          label={t(CHANNEL_LABELS[currentQuestion.channel])}
        />
      </Row>

      <View
        style={[
          styles.quizDarkCard,
          {
            backgroundColor: colors.pineDark,
            borderWidth: isDark ? 1 : 0,
            borderColor: colors.borderSoft,
          },
          Platform.OS === "web"
            ? ({
                backgroundImage:
                  "radial-gradient(circle at 96% 8%, rgba(255,138,91,0.42) 0%, rgba(255,217,160,0.12) 32%, rgba(6,35,31,0) 62%), linear-gradient(160deg, #092F29 0%, #06231F 72%)",
              } as unknown as ViewStyle)
            : undefined,
        ]}
      >
        <Stack gap={2}>
          <Text style={[styles.quizMeta, { color: colors.peachGlow }]}>{t("quiz.senderLabel")}</Text>
          <Text style={[styles.quizSender, { color: colors.white }]}>{currentQuestion.sender}</Text>
        </Stack>

        <View style={[styles.messageBubble, { backgroundColor: colors.tertiaryFixed }]}>
          <Text style={[styles.messageText, { color: colors.onTertiaryFixed }]}>
            {t(currentQuestion.messageKey, { institution: currentQuestion.institution })}
          </Text>
        </View>
      </View>

      {!hasAnswered ? (
        <Stack gap="sm">
          <Headline>{t("quiz.questionPrompt")}</Headline>
          <Row gap="sm">
            <Box flex={1}>
              <Button
                variant="danger"
                icon="warning-outline"
                onPress={() => handleAnswer(true)}
              >
                {t("quiz.answer.scam")}
              </Button>
            </Box>
            <Box flex={1}>
              <Button
                variant="secondary"
                icon="checkmark-circle-outline"
                onPress={() => handleAnswer(false)}
              >
                {t("quiz.answer.legit")}
              </Button>
            </Box>
          </Row>
        </Stack>
      ) : (
        <Stack gap="md">
          <Surface
            tone={isCorrect ? "muted" : "critical"}
            variant="panel"
            padding="md"
            gap="sm"
            style={isCorrect ? { backgroundColor: colors.successSoft } : undefined}
          >
            <Row gap="sm" align="center">
              <Icon
                name={isCorrect ? "checkmark-circle-outline" : "close-circle-outline"}
                size="lg"
                color={isCorrect ? colors.success : colors.danger}
              />
              <Title color={isCorrect ? colors.success : colors.danger}>
                {isCorrect ? t("quiz.verdict.correct") : t("quiz.verdict.incorrect")}
              </Title>
            </Row>
            <Body>
              {t(currentQuestion.explanationKey, { institution: currentQuestion.institution })}
            </Body>
            <Meta color={colors.textSoft}>
              {t(currentQuestion.tipKey, { institution: currentQuestion.institution })}
            </Meta>
          </Surface>

          <Button variant="primary" size="lg" icon="arrow-forward-outline" onPress={handleNext}>
            {currentIndex + 1 >= questions.length ? t("quiz.btn.finish") : t("quiz.btn.next")}
          </Button>
        </Stack>
      )}
    </Screen>
  );
}

export default function QuizScreenWithBoundary() {
  return (
    <ErrorBoundary>
      <QuizScreen />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  quizDarkCard: {
    borderRadius: 24,
    padding: 18,
    gap: 14,
    overflow: "hidden",
  },
  quizMeta: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
  },
  quizSender: {
    fontFamily: "PublicSans_600SemiBold",
    fontSize: 18,
    lineHeight: 24,
  },
  messageBubble: {
    borderRadius: 16,
    padding: 16,
  },
  messageText: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 22,
  },
});
