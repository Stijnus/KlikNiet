import { createContext, useContext, useMemo, useReducer, type PropsWithChildren } from "react";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";

import { useConfig } from "./ConfigContext";

import type {
  EmailHeaderScanInput,
  LinkScanInput,
  MessageScanInput,
  MessageSource,
  PhoneScanInput,
  QrScanInput,
  ScanKind,
  ScanReason,
  ScanResult,
  ScanStatus,
  ScreenshotAsset,
  ScreenshotScanInput,
  ScreenshotSignalKey,
} from "../domain/scan";
import { exampleLink, exampleMessage, examplePhoneNumber, exampleQrUrl } from "../repositories/examples";
import { addScanResult } from "../repositories/scan-history";
import { analyzeLink, prepareLinkInput } from "../services/link-analysis";
import { analyzeMessage, prepareMessageInput } from "../services/message-analysis";
import { analyzePhone, preparePhoneInput } from "../services/phone-analysis";
import {
  analyzeScreenshotChecklist,
  createInitialScreenshotSignalSelection,
  validateScreenshotInput,
} from "../services/screenshot-analysis";
import { analyzeQr, prepareQrInput } from "../services/qr-analysis";
import { fetchDomainAge, buildDomainAgeReasons, buildDomainAgeEvidence } from "../services/domain-age";
import {
  fetchSafeBrowsing,
  buildSafeBrowsingReasons,
  buildSafeBrowsingEvidence,
  fetchVirusTotal,
  buildVirusTotalReasons,
  buildVirusTotalEvidence,
} from "../services/url-reputation";
import { fetchTellows, buildTellowsReasons, buildTellowsEvidence } from "../services/phone-reputation";
import {
  fetchEmailHeaderAnalysis,
  buildEmailHeaderReasons,
  buildEmailHeaderEvidence,
  prepareEmailHeaderInput,
} from "../services/email-header-analysis";
import { deriveRiskFromReasons, buildRecommendedActions } from "../services/analysis-helpers";

type LinkFlowState = {
  status: ScanStatus;
  input: LinkScanInput;
  error: string | null;
  result: ScanResult | null;
};

type PhoneFlowState = {
  status: ScanStatus;
  input: PhoneScanInput;
  error: string | null;
  result: ScanResult | null;
};

type ScreenshotFlowState = {
  status: ScanStatus;
  input: ScreenshotScanInput;
  error: string | null;
  result: ScanResult | null;
  permissionDeniedPermanently: boolean;
};

type MessageFlowState = {
  status: ScanStatus;
  input: MessageScanInput;
  error: string | null;
  result: ScanResult | null;
};

type QrFlowState = {
  status: ScanStatus;
  input: QrScanInput;
  error: string | null;
  result: ScanResult | null;
};

type EmailHeaderFlowState = {
  status: ScanStatus;
  input: EmailHeaderScanInput;
  error: string | null;
  result: ScanResult | null;
};

type AppState = {
  activeKind: ScanKind;
  lastCompletedKind: ScanKind | null;
  link: LinkFlowState;
  phone: PhoneFlowState;
  screenshot: ScreenshotFlowState;
  message: MessageFlowState;
  qr: QrFlowState;
  emailHeader: EmailHeaderFlowState;
};

type AppStateValue = {
  activeKind: ScanKind;
  lastCompletedKind: ScanKind | null;
  currentResult: ScanResult | null;
  linkFlow: LinkFlowState;
  phoneFlow: PhoneFlowState;
  screenshotFlow: ScreenshotFlowState;
  messageFlow: MessageFlowState;
  qrFlow: QrFlowState;
  emailHeaderFlow: EmailHeaderFlowState;
  setActiveKind: (kind: ScanKind) => void;
  setLinkInput: (value: string) => void;
  pasteLinkFromClipboard: () => Promise<void>;
  loadExampleLink: () => void;
  analyzeLinkFlow: () => Promise<boolean>;
  setPhoneNumber: (value: string) => void;
  loadExamplePhoneNumber: () => void;
  analyzePhoneFlow: () => Promise<boolean>;
  pickScreenshotFromLibrary: () => Promise<void>;
  captureScreenshotWithCamera: () => Promise<void>;
  clearScreenshotSelection: () => void;
  toggleScreenshotSignal: (signal: ScreenshotSignalKey) => void;
  analyzeScreenshotFlow: () => Promise<boolean>;
  setMessageInput: (value: string) => void;
  setMessageSource: (source: MessageSource) => void;
  loadExampleMessage: () => void;
  analyzeMessageFlow: () => Promise<boolean>;
  setQrInput: (value: string) => void;
  loadExampleQrUrl: () => void;
  analyzeQrFlow: () => Promise<boolean>;
  clearQr: () => void;
  setEmailHeaderInput: (value: string) => void;
  analyzeEmailHeaderFlow: () => Promise<boolean>;
};

type AppAction =
  | { type: "SET_ACTIVE_KIND"; kind: ScanKind }
  | { type: "SET_LINK_RAW"; value: string }
  | { type: "SET_LINK_ERROR"; error: string | null }
  | { type: "SET_LINK_VALIDATING" }
  | { type: "SET_LINK_RESULT"; result: ScanResult }
  | { type: "SET_PHONE_RAW"; value: string }
  | { type: "SET_PHONE_ERROR"; error: string | null }
  | { type: "SET_PHONE_VALIDATING" }
  | { type: "SET_PHONE_RESULT"; result: ScanResult }
  | { type: "SET_SCREENSHOT_ERROR"; error: string | null }
  | { type: "SET_SCREENSHOT_VALIDATING" }
  | { type: "SET_SCREENSHOT_ASSET"; asset: ScreenshotAsset }
  | { type: "CLEAR_SCREENSHOT" }
  | { type: "TOGGLE_SCREENSHOT_SIGNAL"; signal: ScreenshotSignalKey }
  | { type: "SET_SCREENSHOT_RESULT"; result: ScanResult }
  | { type: "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY" }
  | { type: "SET_MESSAGE_RAW"; value: string }
  | { type: "SET_MESSAGE_SOURCE"; source: MessageSource }
  | { type: "SET_MESSAGE_ERROR"; error: string | null }
  | { type: "SET_MESSAGE_VALIDATING" }
  | { type: "SET_MESSAGE_RESULT"; result: ScanResult }
  | { type: "SET_QR_RAW"; value: string }
  | { type: "SET_QR_ERROR"; error: string | null }
  | { type: "SET_QR_VALIDATING" }
  | { type: "SET_QR_RESULT"; result: ScanResult }
  | { type: "CLEAR_QR" }
  | { type: "SET_EMAIL_HEADER_RAW"; value: string }
  | { type: "SET_EMAIL_HEADER_ERROR"; error: string | null }
  | { type: "SET_EMAIL_HEADER_VALIDATING" }
  | { type: "SET_EMAIL_HEADER_RESULT"; result: ScanResult };

const AppStateContext = createContext<AppStateValue | null>(null);

function createEmptyLinkInput(): LinkScanInput {
  return {
    raw: "",
    normalized: "",
    hostname: "",
    protocol: "",
    hadImplicitProtocol: false,
    validationError: null,
  };
}

function createEmptyPhoneInput(): PhoneScanInput {
  return {
    raw: "",
    normalized: "",
    digits: "",
    countryCode: null,
    nationalNumber: "",
    isBelgianFormat: false,
    validationError: null,
  };
}

function createEmptyScreenshotInput(): ScreenshotScanInput {
  return {
    asset: null,
    signalSelections: createInitialScreenshotSignalSelection(),
    validationError: null,
  };
}

function createEmptyMessageInput(): MessageScanInput {
  return {
    raw: "",
    source: "sms",
    extractedLinks: [],
    validationError: null,
  };
}

function createEmptyQrInput(): QrScanInput {
  return {
    raw: "",
    decodedUrl: null,
    contentType: "other",
    validationError: null,
  };
}

function createEmptyEmailHeaderInput(): EmailHeaderScanInput {
  return {
    raw: "",
    validationError: null,
  };
}

function getDraftStatus(raw: string, validationError: string | null): ScanStatus {
  if (!raw.trim()) {
    return "idle";
  }

  return validationError ? "input" : "ready";
}

function getScreenshotStatus(input: ScreenshotScanInput, error: string | null): ScanStatus {
  if (error) {
    return "error";
  }

  if (!input.asset) {
    return "idle";
  }

  return "ready";
}

function createScreenshotAsset(asset: ImagePicker.ImagePickerAsset): ScreenshotAsset {
  return {
    uri: asset.uri,
    fileName: asset.fileName ?? `screenshot-${Date.now()}.jpg`,
    width: asset.width,
    height: asset.height,
    mimeType: asset.mimeType,
    fileSize: asset.fileSize,
    selectedAt: new Date().toISOString(),
  };
}

const initialState: AppState = {
  activeKind: "link",
  lastCompletedKind: null,
  link: {
    status: "idle",
    input: createEmptyLinkInput(),
    error: null,
    result: null,
  },
  phone: {
    status: "idle",
    input: createEmptyPhoneInput(),
    error: null,
    result: null,
  },
  screenshot: {
    status: "idle",
    input: createEmptyScreenshotInput(),
    error: null,
    result: null,
    permissionDeniedPermanently: false,
  },
  message: {
    status: "idle",
    input: createEmptyMessageInput(),
    error: null,
    result: null,
  },
  qr: {
    status: "idle",
    input: createEmptyQrInput(),
    error: null,
    result: null,
  },
  emailHeader: {
    status: "idle",
    input: createEmptyEmailHeaderInput(),
    error: null,
    result: null,
  },
};

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "SET_ACTIVE_KIND":
      return {
        ...state,
        activeKind: action.kind,
      };
    case "SET_LINK_RAW": {
      const prepared = action.value.trim() ? prepareLinkInput(action.value) : createEmptyLinkInput();
      return {
        ...state,
        activeKind: "link",
        link: {
          status: getDraftStatus(action.value, prepared.validationError),
          input: { ...prepared, validationError: null },
          error: null,
          result: null,
        },
      };
    }
    case "SET_LINK_ERROR":
      return {
        ...state,
        link: {
          ...state.link,
          status: action.error ? "error" : state.link.status,
          error: action.error,
          input: {
            ...state.link.input,
            validationError: action.error,
          },
        },
      };
    case "SET_LINK_VALIDATING":
      return {
        ...state,
        activeKind: "link",
        link: {
          ...state.link,
          status: "validating",
          error: null,
        },
      };
    case "SET_LINK_RESULT":
      return {
        ...state,
        activeKind: "link",
        lastCompletedKind: "link",
        link: {
          ...state.link,
          status: "result",
          error: null,
          result: action.result,
        },
      };
    case "SET_PHONE_RAW": {
      const prepared = action.value.trim() ? preparePhoneInput(action.value) : createEmptyPhoneInput();
      return {
        ...state,
        activeKind: "phone",
        phone: {
          status: getDraftStatus(action.value, prepared.validationError),
          input: { ...prepared, validationError: null },
          error: null,
          result: null,
        },
      };
    }
    case "SET_PHONE_ERROR":
      return {
        ...state,
        phone: {
          ...state.phone,
          status: action.error ? "error" : state.phone.status,
          error: action.error,
          input: {
            ...state.phone.input,
            validationError: action.error,
          },
        },
      };
    case "SET_PHONE_VALIDATING":
      return {
        ...state,
        activeKind: "phone",
        phone: {
          ...state.phone,
          status: "validating",
          error: null,
        },
      };
    case "SET_PHONE_RESULT":
      return {
        ...state,
        activeKind: "phone",
        lastCompletedKind: "phone",
        phone: {
          ...state.phone,
          status: "result",
          error: null,
          result: action.result,
        },
      };
    case "SET_SCREENSHOT_ERROR": {
      const input = {
        ...state.screenshot.input,
        validationError: action.error,
      };
      return {
        ...state,
        screenshot: {
          ...state.screenshot,
          status: action.error ? "error" : getScreenshotStatus(input, null),
          error: action.error,
          input,
          result: action.error ? null : state.screenshot.result,
        },
      };
    }
    case "SET_SCREENSHOT_VALIDATING":
      return {
        ...state,
        activeKind: "screenshot",
        screenshot: {
          ...state.screenshot,
          status: "validating",
          error: null,
        },
      };
    case "SET_SCREENSHOT_ASSET": {
      const input = {
        asset: action.asset,
        signalSelections: createInitialScreenshotSignalSelection(),
        validationError: null,
      };
      return {
        ...state,
        activeKind: "screenshot",
        screenshot: {
          status: "ready",
          input,
          error: null,
          result: null,
          permissionDeniedPermanently: false,
        },
      };
    }
    case "CLEAR_SCREENSHOT":
      return {
        ...state,
        screenshot: {
          status: "idle",
          input: createEmptyScreenshotInput(),
          error: null,
          result: null,
          permissionDeniedPermanently: false,
        },
      };
    case "TOGGLE_SCREENSHOT_SIGNAL": {
      const input = {
        ...state.screenshot.input,
        signalSelections: {
          ...state.screenshot.input.signalSelections,
          [action.signal]: !state.screenshot.input.signalSelections[action.signal],
        },
        validationError: null,
      };
      return {
        ...state,
        screenshot: {
          status: getScreenshotStatus(input, null),
          input,
          error: null,
          result: null,
          permissionDeniedPermanently: state.screenshot.permissionDeniedPermanently,
        },
      };
    }
    case "SET_SCREENSHOT_RESULT":
      return {
        ...state,
        activeKind: "screenshot",
        lastCompletedKind: "screenshot",
        screenshot: {
          ...state.screenshot,
          status: "result",
          error: null,
          result: action.result,
        },
      };
    case "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY":
      return {
        ...state,
        screenshot: {
          ...state.screenshot,
          permissionDeniedPermanently: true,
        },
      };
    case "SET_MESSAGE_RAW": {
      const source = state.message.input.source;
      const prepared = action.value.trim()
        ? prepareMessageInput(action.value, source)
        : createEmptyMessageInput();
      return {
        ...state,
        activeKind: "message",
        message: {
          status: getDraftStatus(action.value, prepared.validationError),
          input: { ...prepared, validationError: null },
          error: null,
          result: null,
        },
      };
    }
    case "SET_MESSAGE_SOURCE":
      return {
        ...state,
        message: {
          ...state.message,
          input: { ...state.message.input, source: action.source },
        },
      };
    case "SET_MESSAGE_ERROR":
      return {
        ...state,
        message: {
          ...state.message,
          status: action.error ? "error" : state.message.status,
          error: action.error,
        },
      };
    case "SET_MESSAGE_VALIDATING":
      return {
        ...state,
        activeKind: "message",
        message: { ...state.message, status: "validating", error: null },
      };
    case "SET_MESSAGE_RESULT":
      return {
        ...state,
        activeKind: "message",
        lastCompletedKind: "message",
        message: { ...state.message, status: "result", error: null, result: action.result },
      };
    case "SET_QR_RAW": {
      const prepared = action.value.trim()
        ? prepareQrInput(action.value)
        : createEmptyQrInput();
      return {
        ...state,
        activeKind: "qr",
        qr: {
          status: getDraftStatus(action.value, prepared.validationError),
          input: { ...prepared, validationError: null },
          error: null,
          result: null,
        },
      };
    }
    case "SET_QR_ERROR":
      return {
        ...state,
        qr: {
          ...state.qr,
          status: action.error ? "error" : state.qr.status,
          error: action.error,
        },
      };
    case "SET_QR_VALIDATING":
      return {
        ...state,
        activeKind: "qr",
        qr: { ...state.qr, status: "validating", error: null },
      };
    case "SET_QR_RESULT":
      return {
        ...state,
        activeKind: "qr",
        lastCompletedKind: "qr",
        qr: { ...state.qr, status: "result", error: null, result: action.result },
      };
    case "CLEAR_QR":
      return {
        ...state,
        qr: { status: "idle", input: createEmptyQrInput(), error: null, result: null },
      };
    case "SET_EMAIL_HEADER_RAW": {
      const prepared = action.value.trim()
        ? prepareEmailHeaderInput(action.value)
        : createEmptyEmailHeaderInput();
      return {
        ...state,
        activeKind: "email-header",
        emailHeader: {
          status: getDraftStatus(action.value, prepared.validationError),
          input: { ...prepared, validationError: null },
          error: null,
          result: null,
        },
      };
    }
    case "SET_EMAIL_HEADER_ERROR":
      return {
        ...state,
        emailHeader: {
          ...state.emailHeader,
          status: action.error ? "error" : state.emailHeader.status,
          error: action.error,
        },
      };
    case "SET_EMAIL_HEADER_VALIDATING":
      return {
        ...state,
        activeKind: "email-header",
        emailHeader: { ...state.emailHeader, status: "validating", error: null },
      };
    case "SET_EMAIL_HEADER_RESULT":
      return {
        ...state,
        activeKind: "email-header",
        lastCompletedKind: "email-header",
        emailHeader: { ...state.emailHeader, status: "result", error: null, result: action.result },
      };
    default:
      return state;
  }
}

export function AppStateProvider({ children }: PropsWithChildren) {
  const config = useConfig();
  const [state, dispatch] = useReducer(reducer, initialState);

  const currentResult =
    state.lastCompletedKind === "link"
      ? state.link.result
      : state.lastCompletedKind === "phone"
        ? state.phone.result
        : state.lastCompletedKind === "screenshot"
          ? state.screenshot.result
          : state.lastCompletedKind === "message"
            ? state.message.result
            : state.lastCompletedKind === "qr"
              ? state.qr.result
              : state.lastCompletedKind === "email-header"
                ? state.emailHeader.result
                : null;

  const value = useMemo<AppStateValue>(
    () => ({
      activeKind: state.activeKind,
      lastCompletedKind: state.lastCompletedKind,
      currentResult,
      linkFlow: state.link,
      phoneFlow: state.phone,
      screenshotFlow: state.screenshot,
      messageFlow: state.message,
      qrFlow: state.qr,
      emailHeaderFlow: state.emailHeader,
      setActiveKind: (kind) => dispatch({ type: "SET_ACTIVE_KIND", kind }),
      setLinkInput: (value) => dispatch({ type: "SET_LINK_RAW", value }),
      pasteLinkFromClipboard: async () => {
        try {
          const text = await Clipboard.getStringAsync();
          if (!text.trim()) {
            dispatch({ type: "SET_LINK_ERROR", error: "Je klembord bevat momenteel geen link." });
            return;
          }
          dispatch({ type: "SET_LINK_RAW", value: text });
        } catch {
          dispatch({ type: "SET_LINK_ERROR", error: "Je klembord kon niet worden gelezen. Plak de link handmatig in." });
        }
      },
      loadExampleLink: () => dispatch({ type: "SET_LINK_RAW", value: exampleLink }),
      analyzeLinkFlow: async () => {
        const prepared = prepareLinkInput(state.link.input.raw);
        if (prepared.validationError) {
          dispatch({ type: "SET_LINK_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_LINK_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const localResult = analyzeLink(prepared, config);

          // Fetch domain age and Safe Browsing in parallel — never blocks or throws
          const [domainAgeResponse, safeBrowsingResponse] = await Promise.all([
            fetchDomainAge(prepared.hostname),
            fetchSafeBrowsing(prepared.normalized),
          ]);

          const domainAgeReasons = buildDomainAgeReasons(domainAgeResponse);
          const domainAgeEvidence = buildDomainAgeEvidence(domainAgeResponse);
          const sbReasons = buildSafeBrowsingReasons(safeBrowsingResponse);
          const sbEvidence = buildSafeBrowsingEvidence(safeBrowsingResponse);

          // Conditional VirusTotal: only if Safe Browsing clean AND local risk >= caution
          let vtReasons: ScanReason[] = [];
          let vtEvidence: import("../domain/scan").EvidenceItem | null = null; // EvidenceItem not in top-level import yet
          const sbClean = safeBrowsingResponse.threats.length === 0 && !safeBrowsingResponse.error;

          if (sbClean && (localResult.risk === "caution" || localResult.risk === "suspicious" || localResult.risk === "high_risk")) {
            const vtResponse = await fetchVirusTotal(prepared.normalized);
            vtReasons = buildVirusTotalReasons(vtResponse);
            vtEvidence = buildVirusTotalEvidence(vtResponse);
          }

          // Merge reasons and re-derive risk
          const mergedReasons = [
            ...localResult.reasons,
            ...domainAgeReasons,
            ...sbReasons,
            ...vtReasons,
          ];
          const mergedRisk = deriveRiskFromReasons(mergedReasons, "low");
          const mergedEvidence = [
            ...localResult.evidence,
            ...(domainAgeEvidence ? [domainAgeEvidence] : []),
            ...(sbEvidence ? [sbEvidence] : []),
            ...(vtEvidence ? [vtEvidence] : []),
          ];

          const linkResult: ScanResult = {
            ...localResult,
            reasons: mergedReasons,
            risk: mergedRisk,
            evidence: mergedEvidence,
            recommendedActions: buildRecommendedActions(mergedRisk, "link"),
            headline:
              mergedRisk === "high_risk"
                ? "Deze link lijkt sterk op phishing."
                : mergedRisk === "suspicious"
                  ? "Deze link verdient extra wantrouwen."
                  : mergedRisk === "caution"
                    ? "Controleer deze link zorgvuldig."
                    : "We zien weinig directe alarmsignalen in de link.",
            summary:
              mergedRisk === "low"
                ? "De URL oogt technisch rustig, maar verifieer nog steeds via een officieel kanaal."
                : "De structuur van deze URL bevat signalen die vaak samengaan met misleiding of omleiding.",
          };

          dispatch({ type: "SET_LINK_RESULT", result: linkResult });
          void addScanResult(linkResult);
          return true;
        } catch {
          dispatch({ type: "SET_LINK_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
          return false;
        }
      },
      setPhoneNumber: (value) => dispatch({ type: "SET_PHONE_RAW", value }),
      loadExamplePhoneNumber: () => dispatch({ type: "SET_PHONE_RAW", value: examplePhoneNumber }),
      analyzePhoneFlow: async () => {
        const prepared = preparePhoneInput(state.phone.input.raw);
        if (prepared.validationError) {
          dispatch({ type: "SET_PHONE_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_PHONE_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const localResult = analyzePhone(prepared);

          // Fetch Tellows reputation — never blocks or throws
          const tellowsResponse = await fetchTellows(prepared.normalized);
          const tellowsReasons = buildTellowsReasons(tellowsResponse);
          const tellowsEvidence = buildTellowsEvidence(tellowsResponse);

          // Merge reasons and re-derive risk
          const mergedReasons = [...localResult.reasons, ...tellowsReasons];
          const mergedRisk = deriveRiskFromReasons(mergedReasons, "caution");
          const mergedEvidence = tellowsEvidence
            ? [...localResult.evidence, tellowsEvidence]
            : localResult.evidence;

          const phoneResult: ScanResult = {
            ...localResult,
            reasons: mergedReasons,
            risk: mergedRisk,
            evidence: mergedEvidence,
            recommendedActions: buildRecommendedActions(mergedRisk, "oproep of chat"),
            headline:
              mergedRisk === "high_risk"
                ? "Dit nummer vraagt directe voorzichtigheid."
                : mergedRisk === "suspicious"
                  ? "Dit nummer verdient extra verificatie."
                  : mergedRisk === "caution"
                    ? "Controleer eerst wie je probeert te bereiken."
                    : "Het nummerformaat oogt normaal.",
            summary:
              mergedRisk === "low"
                ? "Het formaat oogt Belgisch of vertrouwd, maar geef nooit codes of betaalgegevens via telefoon."
                : "De combinatie van formaat en context kan worden misbruikt voor phishing, bankfraude of spoofing.",
          };

          dispatch({ type: "SET_PHONE_RESULT", result: phoneResult });
          void addScanResult(phoneResult);
          return true;
        } catch {
          dispatch({ type: "SET_PHONE_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
          return false;
        }
      },
      pickScreenshotFromLibrary: async () => {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          const message = permission.canAskAgain
            ? "KlikNiet heeft toegang nodig tot je fotobibliotheek om een screenshot te kiezen. Geef toestemming wanneer gevraagd."
            : "Toegang tot je fotobibliotheek is permanent geweigerd. Tik op 'Open Instellingen' om dit te wijzigen.";
          dispatch({ type: "SET_SCREENSHOT_ERROR", error: message });
          if (!permission.canAskAgain) {
            dispatch({ type: "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY" });
          }
          return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.9,
          allowsEditing: false,
        });

        if (!result.canceled) {
          dispatch({ type: "SET_SCREENSHOT_ASSET", asset: createScreenshotAsset(result.assets[0]) });
        }
      },
      captureScreenshotWithCamera: async () => {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          const message = permission.canAskAgain
            ? "KlikNiet heeft cameratoegang nodig om een foto te maken van een verdacht scherm. Geef toestemming wanneer gevraagd."
            : "Cameratoegang is permanent geweigerd. Tik op 'Open Instellingen' om dit te wijzigen.";
          dispatch({ type: "SET_SCREENSHOT_ERROR", error: message });
          if (!permission.canAskAgain) {
            dispatch({ type: "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY" });
          }
          return;
        }

        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          quality: 0.85,
        });

        if (!result.canceled) {
          dispatch({ type: "SET_SCREENSHOT_ASSET", asset: createScreenshotAsset(result.assets[0]) });
        }
      },
      clearScreenshotSelection: () => dispatch({ type: "CLEAR_SCREENSHOT" }),
      toggleScreenshotSignal: (signal) => dispatch({ type: "TOGGLE_SCREENSHOT_SIGNAL", signal }),
      analyzeScreenshotFlow: async () => {
        const validationError = validateScreenshotInput(state.screenshot.input);
        if (validationError) {
          dispatch({ type: "SET_SCREENSHOT_ERROR", error: validationError });
          return false;
        }
        dispatch({ type: "SET_SCREENSHOT_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const screenshotResult = analyzeScreenshotChecklist(state.screenshot.input);
          dispatch({ type: "SET_SCREENSHOT_RESULT", result: screenshotResult });
          void addScanResult(screenshotResult);
          return true;
        } catch {
          dispatch({ type: "SET_SCREENSHOT_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
          return false;
        }
      },
      setMessageInput: (value) => dispatch({ type: "SET_MESSAGE_RAW", value }),
      setMessageSource: (source) => dispatch({ type: "SET_MESSAGE_SOURCE", source }),
      loadExampleMessage: () => dispatch({ type: "SET_MESSAGE_RAW", value: exampleMessage }),
      analyzeMessageFlow: async () => {
        const prepared = prepareMessageInput(state.message.input.raw, state.message.input.source);
        if (prepared.validationError) {
          dispatch({ type: "SET_MESSAGE_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_MESSAGE_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const messageResult = analyzeMessage(prepared);
          dispatch({ type: "SET_MESSAGE_RESULT", result: messageResult });
          void addScanResult(messageResult);
          return true;
        } catch {
          dispatch({ type: "SET_MESSAGE_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
          return false;
        }
      },
      setQrInput: (value) => dispatch({ type: "SET_QR_RAW", value }),
      loadExampleQrUrl: () => dispatch({ type: "SET_QR_RAW", value: exampleQrUrl }),
      analyzeQrFlow: async () => {
        const prepared = prepareQrInput(state.qr.input.raw);
        if (prepared.validationError) {
          dispatch({ type: "SET_QR_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_QR_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const qrResult = analyzeQr(prepared);
          dispatch({ type: "SET_QR_RESULT", result: qrResult });
          void addScanResult(qrResult);
          return true;
        } catch {
          dispatch({ type: "SET_QR_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
          return false;
        }
      },
      clearQr: () => dispatch({ type: "CLEAR_QR" }),
      setEmailHeaderInput: (value) => dispatch({ type: "SET_EMAIL_HEADER_RAW", value }),
      analyzeEmailHeaderFlow: async () => {
        const prepared = prepareEmailHeaderInput(state.emailHeader.input.raw);
        if (prepared.validationError) {
          dispatch({ type: "SET_EMAIL_HEADER_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_EMAIL_HEADER_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const response = await fetchEmailHeaderAnalysis(state.emailHeader.input.raw);
          const reasons = buildEmailHeaderReasons(response);
          const evidence = buildEmailHeaderEvidence(response);
          const risk = deriveRiskFromReasons(reasons, "low");
          const emailHeaderResult: ScanResult = {
            kind: "email-header",
            risk,
            reasons,
            evidence,
            recommendedActions: buildRecommendedActions(risk, "e-mail"),
            headline:
              risk === "high_risk"
                ? "Deze e-mail vertoont sterke phishingsignalen."
                : risk === "suspicious"
                  ? "De headers van deze e-mail verdienen extra aandacht."
                  : risk === "caution"
                    ? "Er zijn lichte signalen in de e-mailheaders gevonden."
                    : "De e-mailheaders zien er normaal uit.",
            summary:
              risk === "low"
                ? "De authenticatieresultaten en afzenderinformatie lijken in orde."
                : "De headerinformatie bevat signalen die regelmatig voorkomen bij phishing of spoofing.",
            createdAt: new Date().toISOString(),
          };
          dispatch({ type: "SET_EMAIL_HEADER_RESULT", result: emailHeaderResult });
          void addScanResult(emailHeaderResult);
          return true;
        } catch {
          dispatch({ type: "SET_EMAIL_HEADER_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
          return false;
        }
      },
    }),
    [currentResult, state.activeKind, state.lastCompletedKind, state.link, state.phone, state.screenshot, state.message, state.qr, state.emailHeader, config],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const context = useContext(AppStateContext);
  if (!context) {
    throw new Error("useAppState must be used inside AppStateProvider");
  }
  return context;
}
