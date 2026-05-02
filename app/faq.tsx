import { useRef, useState } from "react";
import { Animated, Pressable, StyleSheet } from "react-native";

import { ErrorBoundary } from "../src/components/ErrorBoundary";
import { FlowHeader } from "../src/components/FlowHeader";
import { Icon } from "../src/components/Icon";
import { Screen } from "../src/components/Screen";
import { Row, Stack } from "../src/components/ui/Layout";
import { Body, Title } from "../src/components/ui/Typography";
import { Surface } from "../src/components/ui/Surface";
import { motion, opacity } from "../src/theme/tokens";
import { useThemeColors } from "../src/theme/ThemeContext";
import { t } from "../src/i18n/index";

type FaqItem = {
  id: string;
  question: string;
  answer: string;
};

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "data",
    question: "Is mijn data veilig?",
    answer: "Ja. KlikNiet verwerkt alles lokaal op je toestel. Geen enkele tekst, link of afbeelding die je invoert wordt naar een server gestuurd of ergens opgeslagen buiten je toestel.",
  },
  {
    id: "offline",
    question: "Werkt de app zonder internet?",
    answer: "Ja, volledig. Alle analyselogica draait lokaal. Je hebt geen internetverbinding nodig om links, nummers, berichten of QR-codes te controleren.",
  },
  {
    id: "clicked",
    question: "Wat als ik al op een verdachte link geklikt heb?",
    answer: "Ga onmiddellijk naar de tab 'Nood en hulp' in de app. Daar vind je stapsgewijze begeleiding: wachtwoorden wijzigen, bank verwittigen, melding doen. Snel handelen beperkt schade.",
  },
  {
    id: "score",
    question: "Hoe werkt de risicoscore?",
    answer: "De app detecteert patronen die typisch zijn voor phishing — verdachte domeinen, urgentietaal, vragen om codes of betalingen, imitatie van bekende merken. Elk patroon heeft een gewicht. De zwaarste signalen bepalen het eindoordeel.",
  },
  {
    id: "accurate",
    question: "Hoe nauwkeurig is de analyse?",
    answer: "KlikNiet is een hulpmiddel, geen garantie. De analyse is gebaseerd op bekende phishingpatronen en heuristische regels. Nieuwe of geavanceerde aanvallen kunnen door de mazen vallen. Gebruik het als extra laag, niet als enige bescherming.",
  },
  {
    id: "channels",
    question: "Welke kanalen kan ik controleren?",
    answer: "Links (URLs), telefoonnummers, schermafbeeldingen (via begeleide checklist), berichten (SMS, WhatsApp, e-mail, Messenger), e-mailheaders en QR-codes. Elk kanaal heeft zijn eigen analyselogica.",
  },
  {
    id: "share",
    question: "Kan ik een resultaat delen?",
    answer: "Ja. Op het resultatenscherm vind je een deelknop. Je kunt het resultaat als tekst delen via apps als WhatsApp, e-mail of Berichten — handig om iemand te waarschuwen.",
  },
  {
    id: "history",
    question: "Hoe lang wordt mijn geschiedenis bewaard?",
    answer: "Je geschiedenis wordt lokaal opgeslagen, maximaal 50 scans. Oudere scans worden automatisch verwijderd. Je kunt de volledige geschiedenis ook handmatig wissen via Instellingen.",
  },
  {
    id: "report",
    question: "Hoe meld ik verdachte berichten officieel?",
    answer: "In België kun je verdachte berichten doorsturen naar verdacht@safeonweb.be. Vind je dit te omslachtig? Maak dan een schermafbeelding en bewaar die als bewijs — je kunt altijd later aangifte doen.",
  },
];

function FaqRow({ item }: { item: FaqItem }) {
  const [open, setOpen] = useState(false);
  const rotation = useRef(new Animated.Value(0)).current;
  const themeColors = useThemeColors();

  const toggle = () => {
    const toValue = open ? 0 : 1;
    setOpen(!open);
    Animated.timing(rotation, {
      toValue,
      duration: motion.base,
      useNativeDriver: false,
    }).start();
  };

  const rotate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });

  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={item.question}
      accessibilityState={{ expanded: open }}
      style={({ pressed }) => pressed && { opacity: opacity.pressed }}
    >
      <Surface tone="default" variant="panel" gap="sm">
        <Row gap="sm" justify="space-between" align="flex-start">
          <Title style={styles.question}>{item.question}</Title>
          <Animated.View style={{ transform: [{ rotate }] }}>
            <Icon name="chevron-down" size="md" color={themeColors.textSoft} />
          </Animated.View>
        </Row>
        {open ? (
          <Body color={themeColors.textSoft}>{item.answer}</Body>
        ) : null}
      </Surface>
    </Pressable>
  );
}

function FaqScreenInner() {
  return (
    <Screen
      topSlot={<FlowHeader />}
      eyebrow={t("faq.eyebrow")}
      title={t("faq.title")}
      description={t("faq.description")}
    >
      <Stack gap="sm">
        {FAQ_ITEMS.map((item) => (
          <FaqRow key={item.id} item={item} />
        ))}
      </Stack>
    </Screen>
  );
}

const styles = StyleSheet.create({
  question: {
    flex: 1,
    minWidth: 0,
  },
});

export default function FaqScreen() {
  return (
    <ErrorBoundary>
      <FaqScreenInner />
    </ErrorBoundary>
  );
}
