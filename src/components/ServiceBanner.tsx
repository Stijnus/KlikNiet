import { Icon } from "./Icon";
import { Surface } from "./ui/Surface";
import { Row } from "./ui/Layout";
import { Body } from "./ui/Typography";
import { useThemeColors } from "../theme/ThemeContext";
import { useT } from "../i18n/index";

export function ServiceBanner() {
  const t = useT();
  const colors = useThemeColors();

  return (
    <Surface tone="muted" variant="panel" padding="md">
      <Row gap="sm" align="flex-start">
        <Icon name="information-circle-outline" size="lg" color={colors.textSoft} />
        <Body color={colors.textSoft} style={{ flex: 1 }}>
          {t("common.serviceUnavailableDetail")}
        </Body>
      </Row>
    </Surface>
  );
}
