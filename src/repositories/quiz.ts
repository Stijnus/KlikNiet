import type { CountryCode } from "../domain/country";
import type { TranslationKey } from "../i18n/types";

export type QuizChannel = "sms" | "whatsapp" | "email" | "phone";

export interface QuizQuestion {
  id: string;
  channel: QuizChannel;
  sender: string;
  messageKey: TranslationKey;
  institution: string;
  isScam: boolean;
  explanationKey: TranslationKey;
  tipKey: TranslationKey;
}

export interface QuizScore {
  correct: number;
  total: number;
  percentage: number;
}

const COUNTRY_INSTITUTIONS: Record<
  CountryCode,
  {
    bank: string;
    gov: string;
    parcel: string;
    telco: string;
    auth: string;
    pharmacy: string;
  }
> = {
  BE: {
    bank: "KBC",
    gov: "MyMinfin",
    parcel: "bpost",
    telco: "Proximus",
    auth: "itsme",
    pharmacy: "Apotheek Centrum",
  },
  NL: {
    bank: "Rabobank",
    gov: "Belastingdienst",
    parcel: "PostNL",
    telco: "KPN",
    auth: "DigiD",
    pharmacy: "Apotheek Centrum",
  },
  LU: {
    bank: "Spuerkeess",
    gov: "MyGuichet.lu",
    parcel: "POST Luxembourg",
    telco: "Tango",
    auth: "LuxTrust",
    pharmacy: "Pharmacie du Centre",
  },
};

export function getQuizQuestions(country: CountryCode): QuizQuestion[] {
  const inst = COUNTRY_INSTITUTIONS[country];

  return [
    {
      id: "parcel-customs-scam",
      channel: "sms",
      sender: `${inst.parcel}-info-alert.top`,
      messageKey: "quiz.q1.message",
      institution: inst.parcel,
      isScam: true,
      explanationKey: "quiz.q1.explanation",
      tipKey: "quiz.q1.tip",
    },
    {
      id: "whatsapp-new-number-scam",
      channel: "whatsapp",
      sender:
        country === "NL"
          ? "+31 6 12 34 56 78"
          : country === "LU"
            ? "+352 621 000 111"
            : "+32 465 00 12 89",
      messageKey: "quiz.q2.message",
      institution: inst.bank,
      isScam: true,
      explanationKey: "quiz.q2.explanation",
      tipKey: "quiz.q2.tip",
    },
    {
      id: "legit-gov-reminder",
      channel: "email",
      sender:
        country === "NL"
          ? "noreply@belastingdienst.nl"
          : country === "LU"
            ? "noreply@myguichet.lu"
            : "noreply@myminfin.be",
      messageKey: "quiz.q3.message",
      institution: inst.gov,
      isScam: false,
      explanationKey: "quiz.q3.explanation",
      tipKey: "quiz.q3.tip",
    },
    {
      id: "bank-helpdesk-call-scam",
      channel: "phone",
      sender: `${inst.bank} Veiligheidsdienst`,
      messageKey: "quiz.q4.message",
      institution: inst.bank,
      isScam: true,
      explanationKey: "quiz.q4.explanation",
      tipKey: "quiz.q4.tip",
    },
    {
      id: "legit-pharmacy-sms",
      channel: "sms",
      sender: inst.pharmacy,
      messageKey: "quiz.q5.message",
      institution: inst.pharmacy,
      isScam: false,
      explanationKey: "quiz.q5.explanation",
      tipKey: "quiz.q5.tip",
    },
    {
      id: "auth-linking-code-scam",
      channel: "whatsapp",
      sender: `${inst.auth} Support`,
      messageKey: "quiz.q6.message",
      institution: inst.auth,
      isScam: true,
      explanationKey: "quiz.q6.explanation",
      tipKey: "quiz.q6.tip",
    },
  ];
}

export function scoreQuizAnswers(
  questions: QuizQuestion[],
  answers: Record<string, boolean>,
): QuizScore {
  const total = questions.length;
  if (total === 0) {
    return { correct: 0, total: 0, percentage: 0 };
  }

  let correct = 0;
  for (const question of questions) {
    if (answers[question.id] === question.isScam) {
      correct += 1;
    }
  }

  return {
    correct,
    total,
    percentage: Math.round((correct / total) * 100),
  };
}
