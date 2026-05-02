import * as Linking from "expo-linking";

import { Button } from "../../src/components/Button";
import { Cell } from "../../src/components/Cell";
import { Screen } from "../../src/components/Screen";
import { TopBar } from "../../src/components/TopBar";
import { getEmergencyActions, getEmergencyChecklist } from "../../src/repositories/emergency";
import { useAppState } from "../../src/state/app-state";
import { useConfig } from "../../src/state/ConfigContext";
import { useThemeColors } from "../../src/theme/ThemeContext";
import { getRiskLabel } from "../../src/theme/risk-visuals";
import { Row, Stack } from "../../src/components/ui/Layout";
import { Body, Meta, Title } from "../../src/components/ui/Typography";
import { Surface } from "../../src/components/ui/Surface";
import { useT } from "../../src/i18n/index";
import type { TranslationKey } from "../../src/i18n/types";

export default function EmergencyScreen() {
  const { currentResult } = useAppState();
  const config = useConfig();
  const colors = useThemeColors();
  const scanKind = currentResult?.kind ?? "link";
  const risk = currentResult?.risk ?? "high_risk";
  const checklist = getEmergencyChecklist(scanKind);
  const actions = getEmergencyActions(risk, scanKind, config);
  const t = useT();

  return (
    <Screen
      topSlot={<TopBar />}
      eyebrow={t("emergency.eyebrow")}
      title={t("emergency.title")}
      description={
        currentResult
          ? t("emergency.description.withResult", {
              scanKind: scanKind === "phone" ? t("common.scanKind.phone") : t(`common.scanKind.${scanKind}`),
              risk: getRiskLabel(risk).toLowerCase()
            })
          : t("emergency.description.noResult")
      }
    >
      <Stack gap="md">
        <Stack gap="sm">
          <Title>{t("emergency.checklist.title")}</Title>
          <Meta color={colors.textSoft}>{t("emergency.checklist.hint")}</Meta>
        </Stack>

        <Stack gap="md">
          {checklist.map((step, index) => (
            <Surface key={step} tone="default" variant="panel" padding="md">
              <Row gap="md">
                <Title color={colors.textSoft}>{index + 1}</Title>
                <Body weight="600" style={{ flex: 1 }}>{t(step)}</Body>
              </Row>
            </Surface>
          ))}
        </Stack>

        <Stack gap="md">
          <Title>{t("emergency.official.title")}</Title>
          <Stack gap="sm">
            {actions.map((action) => (
              <Button key={action.id} variant={action.variant} onPress={() => void Linking.openURL(action.href)}>
                {t(action.label as TranslationKey)}
              </Button>
            ))}
          </Stack>
        </Stack>

        <Surface tone="muted" variant="panel" padding="md" gap="md">
          <Cell
            icon="shield-outline"
            title={t("emergency.tips.safeChannels.title")}
            subtitle={t("emergency.tips.safeChannels.subtitle")}
          />
          <Cell
            icon="notifications-outline"
            title={t("emergency.tips.verify.title")}
            subtitle={t("emergency.tips.verify.subtitle")}
          />
        </Surface>
      </Stack>
    </Screen>
  );
}
