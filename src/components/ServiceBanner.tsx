import { Ionicons } from "@expo/vector-icons";
import { Surface } from "./ui/Surface";
import { Row } from "./ui/Layout";
import { Body } from "./ui/Typography";
import { colors } from "../theme/tokens";

export function ServiceBanner() {
  return (
    <Surface tone="muted" variant="panel" padding="md">
      <Row gap="sm" align="flex-start">
        <Ionicons name="information-circle-outline" size={20} color={colors.textSoft} />
        <Body color={colors.textSoft} style={{ flex: 1 }}>
          Sommige externe controles zijn momenteel niet beschikbaar. De analyse is gebaseerd op
          lokale controles.
        </Body>
      </Row>
    </Surface>
  );
}
