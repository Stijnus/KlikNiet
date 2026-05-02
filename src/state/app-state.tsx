import { createContext, useContext, useMemo, useReducer, type PropsWithChildren } from "react";
import { Image } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";

import { useConfig } from "./ConfigContext";

import type {
  MessageSource,
  ScanKind,
  ScanReason,
  ScanResult,
  ScreenshotAsset,
  ScreenshotSignalKey,
} from "../domain/scan";
import {
  reducer,
  initialState,
  createEmptyLinkInput,
  createEmptyPhoneInput,
  createEmptyScreenshotInput,
  createEmptyMessageInput,
  createEmptyQrInput,
  createEmptyEmailHeaderInput,
  type AppState,
  type AppAction,
  type LinkFlowState,
  type PhoneFlowState,
  type ScreenshotFlowState,
  type MessageFlowState,
  type QrFlowState,
  type EmailHeaderFlowState,
} from "./app-state-reducer";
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
import { t } from "../i18n/index";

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
  loadHistoryResult: (result: ScanResult) => void;
  setScreenshotAssetFromUri: (uri: string) => Promise<void>;
};

const AppStateContext = createContext<AppStateValue | null>(null);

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
      setLinkInput: (value) => {
        const prepared = value.trim() ? prepareLinkInput(value) : createEmptyLinkInput();
        dispatch({ type: "SET_LINK_RAW", input: prepared });
      },
      pasteLinkFromClipboard: async () => {
        try {
          const text = await Clipboard.getStringAsync();
          if (!text.trim()) {
            dispatch({ type: "SET_LINK_ERROR", error: t("error.clipboard.empty") });
            return;
          }
          dispatch({ type: "SET_LINK_RAW", input: prepareLinkInput(text) });
        } catch {
          dispatch({ type: "SET_LINK_ERROR", error: t("error.clipboard.failed") });
        }
      },
      loadExampleLink: () => dispatch({ type: "SET_LINK_RAW", input: prepareLinkInput(exampleLink) }),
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
            fetchDomainAge(prepared.hostname, config.featureFlags),
            fetchSafeBrowsing(prepared.normalized, config.featureFlags),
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
            const vtResponse = await fetchVirusTotal(prepared.normalized, config.featureFlags);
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
              mergedRisk === "high_risk" ? t("link.headline.high_risk")
              : mergedRisk === "suspicious" ? t("link.headline.suspicious")
              : mergedRisk === "caution" ? t("link.headline.caution")
              : t("link.headline.low"),
            summary:
              mergedRisk === "low" ? t("link.summary.low") : t("link.summary.nonLow"),
          };

          dispatch({ type: "SET_LINK_RESULT", result: linkResult });
          void addScanResult(linkResult);
          return true;
        } catch {
          dispatch({ type: "SET_LINK_ERROR", error: t("error.analysis.failed") });
          return false;
        }
      },
      setPhoneNumber: (value) => {
        const prepared = value.trim() ? preparePhoneInput(value, config.country) : createEmptyPhoneInput();
        dispatch({ type: "SET_PHONE_RAW", input: prepared });
      },
      loadExamplePhoneNumber: () => dispatch({ type: "SET_PHONE_RAW", input: preparePhoneInput(examplePhoneNumber, config.country) }),
      analyzePhoneFlow: async () => {
        const prepared = preparePhoneInput(state.phone.input.raw, config.country);
        if (prepared.validationError) {
          dispatch({ type: "SET_PHONE_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_PHONE_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const localResult = analyzePhone(prepared, config.country);

          // Fetch Tellows reputation — never blocks or throws
          const tellowsResponse = await fetchTellows(prepared.normalized, config.featureFlags);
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
            recommendedActions: buildRecommendedActions(mergedRisk, "phone"),
            headline:
              mergedRisk === "high_risk" ? t("phone.headline.high_risk")
              : mergedRisk === "suspicious" ? t("phone.headline.suspicious")
              : mergedRisk === "caution" ? t("phone.headline.caution")
              : t("phone.headline.low"),
            summary:
              mergedRisk === "low" ? t("phone.summary.low") : t("phone.summary.nonLow"),
          };

          dispatch({ type: "SET_PHONE_RESULT", result: phoneResult });
          void addScanResult(phoneResult);
          return true;
        } catch {
          dispatch({ type: "SET_PHONE_ERROR", error: t("error.analysis.failed") });
          return false;
        }
      },
      pickScreenshotFromLibrary: async () => {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          const message = permission.canAskAgain
            ? t("error.library.permission")
            : t("error.library.denied");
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
            ? t("error.camera.permission")
            : t("error.camera.denied");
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
          dispatch({ type: "SET_SCREENSHOT_ERROR", error: t("error.analysis.failed") });
          return false;
        }
      },
      setMessageInput: (value) => {
        const source = state.message.input.source;
        const prepared = value.trim() ? prepareMessageInput(value, source) : createEmptyMessageInput();
        dispatch({ type: "SET_MESSAGE_RAW", input: prepared });
      },
      setMessageSource: (source) => dispatch({ type: "SET_MESSAGE_SOURCE", source }),
      loadExampleMessage: () => {
        const source = state.message.input.source;
        dispatch({ type: "SET_MESSAGE_RAW", input: prepareMessageInput(exampleMessage, source) });
      },
      analyzeMessageFlow: async () => {
        const prepared = prepareMessageInput(state.message.input.raw, state.message.input.source);
        if (prepared.validationError) {
          dispatch({ type: "SET_MESSAGE_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_MESSAGE_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const messageResult = analyzeMessage(prepared, config);
          dispatch({ type: "SET_MESSAGE_RESULT", result: messageResult });
          void addScanResult(messageResult);
          return true;
        } catch {
          dispatch({ type: "SET_MESSAGE_ERROR", error: t("error.analysis.failed") });
          return false;
        }
      },
      setQrInput: (value) => {
        const prepared = value.trim() ? prepareQrInput(value) : createEmptyQrInput();
        dispatch({ type: "SET_QR_RAW", input: prepared });
      },
      loadExampleQrUrl: () => dispatch({ type: "SET_QR_RAW", input: prepareQrInput(exampleQrUrl) }),
      analyzeQrFlow: async () => {
        const prepared = prepareQrInput(state.qr.input.raw);
        if (prepared.validationError) {
          dispatch({ type: "SET_QR_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_QR_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const qrResult = analyzeQr(prepared, config);
          dispatch({ type: "SET_QR_RESULT", result: qrResult });
          void addScanResult(qrResult);
          return true;
        } catch {
          dispatch({ type: "SET_QR_ERROR", error: t("error.analysis.failed") });
          return false;
        }
      },
      clearQr: () => dispatch({ type: "CLEAR_QR" }),
      setEmailHeaderInput: (value) => {
        const prepared = value.trim() ? prepareEmailHeaderInput(value) : createEmptyEmailHeaderInput();
        dispatch({ type: "SET_EMAIL_HEADER_RAW", input: prepared });
      },
      analyzeEmailHeaderFlow: async () => {
        const prepared = prepareEmailHeaderInput(state.emailHeader.input.raw);
        if (prepared.validationError) {
          dispatch({ type: "SET_EMAIL_HEADER_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_EMAIL_HEADER_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const response = await fetchEmailHeaderAnalysis(state.emailHeader.input.raw, config.featureFlags);
          const reasons = buildEmailHeaderReasons(response);
          const evidence = buildEmailHeaderEvidence(response);
          const risk = deriveRiskFromReasons(reasons, "low");
          const emailHeaderResult: ScanResult = {
            kind: "email-header",
            risk,
            reasons,
            evidence,
            recommendedActions: buildRecommendedActions(risk, "email-header"),
            headline:
              risk === "high_risk" ? t("emailHeader.headline.high_risk")
              : risk === "suspicious" ? t("emailHeader.headline.suspicious")
              : risk === "caution" ? t("emailHeader.headline.caution")
              : t("emailHeader.headline.low"),
            summary:
              risk === "low" ? t("emailHeader.summary.low") : t("emailHeader.summary.nonLow"),
            createdAt: new Date().toISOString(),
          };
          dispatch({ type: "SET_EMAIL_HEADER_RESULT", result: emailHeaderResult });
          void addScanResult(emailHeaderResult);
          return true;
        } catch {
          dispatch({ type: "SET_EMAIL_HEADER_ERROR", error: t("error.analysis.failed") });
          return false;
        }
      },
      loadHistoryResult: (result) => {
        dispatch({ type: "LOAD_HISTORY_RESULT", result });
      },
      setScreenshotAssetFromUri: async (uri) => {
        const fileName = uri.split("/").pop() ?? `shared-${Date.now()}.jpg`;
        const asset: ScreenshotAsset = {
          uri,
          fileName,
          width: 0,
          height: 0,
          selectedAt: new Date().toISOString(),
        };
        try {
          const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
            Image.getSize(uri, (w, h) => resolve({ width: w, height: h }), reject);
          });
          asset.width = dimensions.width;
          asset.height = dimensions.height;
        } catch {
          // dimensions stay 0 if we can't read them
        }
        dispatch({ type: "SET_SCREENSHOT_ASSET", asset });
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
