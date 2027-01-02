import { createContext, useContext, useMemo, useReducer, type PropsWithChildren } from "react";
import { Image } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";

import { useConfig } from "./ConfigContext";

import type {
  MessageSource,
  ScanKind,
  ScanResult,
  ScreenshotAsset,
  ScreenshotSignalKey,
} from "../domain/scan";
import {
  reducer,
  initialState,
  createEmptyLinkInput,
  createEmptyPhoneInput,
  createEmptyMessageInput,
  createEmptyQrInput,
  createEmptyEmailHeaderInput,
  type LinkFlowState,
  type PhoneFlowState,
  type ScreenshotFlowState,
  type MessageFlowState,
  type QrFlowState,
  type EmailHeaderFlowState,
} from "./app-state-reducer";
import { getExampleLink, getExampleMessage, getExamplePhoneNumber, getExampleQrUrl } from "../repositories/examples";
import { addScanResult } from "../repositories/scan-history";
import { prepareLinkInput } from "../services/link-analysis";
import { analyzeMessage, prepareMessageInput } from "../services/message-analysis";
import { analyzePhone, preparePhoneInput } from "../services/phone-analysis";
import {
  analyzeScreenshotCombined,
  validateScreenshotInput,
} from "../services/screenshot-analysis";
import { analyzeQr, prepareQrInput } from "../services/qr-analysis";
import { analyzeLinkWithReputation } from "../services/link-reputation-analysis";
import { cleanupSharedImageUri } from "../utils/shared-image-cleanup";
import { fetchTellows, buildTellowsReasons, buildTellowsEvidence } from "../services/phone-reputation";
import {
  fetchEmailHeaderAnalysis,
  buildEmailHeaderResult,
  analyzeCombinedEml,
  prepareEmailHeaderInput,
} from "../services/email-header-analysis";
import { fetchIpReputation } from "../services/ip-reputation";
import { splitRawEml } from "../services/input-classifier";
import { deriveRiskFromReasons, buildRecommendedActions } from "../services/analysis-helpers";
import { getLocale, t } from "../i18n/index";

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
  setScreenshotSignal: (signal: ScreenshotSignalKey, value: boolean) => void;
  setScreenshotExtractedText: (text: string | null, detectedChannel?: MessageSource | null) => void;
  analyzeScreenshotFlow: () => Promise<boolean>;
  setMessageInput: (value: string, source?: MessageSource) => void;
  setMessageSource: (source: MessageSource) => void;
  pasteMessageFromClipboard: () => Promise<void>;
  loadExampleMessage: () => void;
  analyzeMessageFlow: () => Promise<boolean>;
  setQrInput: (value: string) => void;
  loadExampleQrUrl: () => void;
  analyzeQrFlow: () => Promise<boolean>;
  clearQr: () => void;
  setEmailHeaderInput: (value: string) => void;
  pasteEmailHeaderFromClipboard: () => Promise<void>;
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
      loadExampleLink: () => dispatch({ type: "SET_LINK_RAW", input: prepareLinkInput(getExampleLink(config.country)) }),
      analyzeLinkFlow: async () => {
        const prepared = prepareLinkInput(state.link.input.raw);
        if (prepared.validationError) {
          dispatch({ type: "SET_LINK_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_LINK_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const linkResult = await analyzeLinkWithReputation(prepared, config);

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
      loadExamplePhoneNumber: () => dispatch({ type: "SET_PHONE_RAW", input: preparePhoneInput(getExamplePhoneNumber(config.country), config.country) }),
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

          // Merge reasons and re-derive risk; drop neutral-phone when real reputation reasons exist.
          const hasRealTellowsReason = tellowsReasons.some((r) => !r.id.endsWith("-unavailable"));
          const baseReasons = hasRealTellowsReason
            ? localResult.reasons.filter((r) => r.id !== "neutral-phone")
            : localResult.reasons;
          const mergedReasons = [...baseReasons, ...tellowsReasons];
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
        try {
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

          if (!result.canceled && result.assets?.[0]) {
            const previousUri = state.screenshot.input.asset?.uri;
            const nextAsset = createScreenshotAsset(result.assets[0]);
            if (previousUri && previousUri !== nextAsset.uri) {
              void cleanupSharedImageUri(previousUri);
            }
            dispatch({ type: "SET_SCREENSHOT_ASSET", asset: nextAsset });
          }
        } catch {
          dispatch({ type: "SET_SCREENSHOT_ERROR", error: t("error.analysis.failed") });
        }
      },
      captureScreenshotWithCamera: async () => {
        try {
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

          if (!result.canceled && result.assets?.[0]) {
            const previousUri = state.screenshot.input.asset?.uri;
            const nextAsset = createScreenshotAsset(result.assets[0]);
            if (previousUri && previousUri !== nextAsset.uri) {
              void cleanupSharedImageUri(previousUri);
            }
            dispatch({ type: "SET_SCREENSHOT_ASSET", asset: nextAsset });
          }
        } catch {
          dispatch({ type: "SET_SCREENSHOT_ERROR", error: t("error.analysis.failed") });
        }
      },
      clearScreenshotSelection: () => {
        void cleanupSharedImageUri(state.screenshot.input.asset?.uri);
        dispatch({ type: "CLEAR_SCREENSHOT" });
      },
      toggleScreenshotSignal: (signal) => dispatch({ type: "TOGGLE_SCREENSHOT_SIGNAL", signal }),
      setScreenshotSignal: (signal, value) => dispatch({ type: "SET_SCREENSHOT_SIGNAL", signal, value }),
      setScreenshotExtractedText: (text, detectedChannel) =>
        dispatch({ type: "SET_SCREENSHOT_EXTRACTED_TEXT", text, detectedChannel }),
      analyzeScreenshotFlow: async () => {
        const validationError = validateScreenshotInput(state.screenshot.input);
        if (validationError) {
          dispatch({ type: "SET_SCREENSHOT_ERROR", error: validationError });
          return false;
        }
        dispatch({ type: "SET_SCREENSHOT_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const extracted = (state.screenshot.input.extractedText ?? "").trim();
          const linkResults: ScanResult[] = [];
          if (extracted) {
            const preparedMsg = prepareMessageInput(extracted, state.screenshot.input.detectedChannel ?? "whatsapp");
            const links = preparedMsg.extractedLinks.filter((link) => !link.validationError);
            for (let index = 0; index < links.length; index += 3) {
              linkResults.push(...await Promise.all(links.slice(index, index + 3).map((link) => analyzeLinkWithReputation(link, config))));
            }
          }
          const screenshotResult = analyzeScreenshotCombined(state.screenshot.input, config, linkResults);
          const completedUri = state.screenshot.input.asset?.uri;
          dispatch({ type: "SET_SCREENSHOT_RESULT", result: screenshotResult });
          void cleanupSharedImageUri(completedUri);
          void addScanResult(screenshotResult);
          return true;
        } catch {
          dispatch({ type: "SET_SCREENSHOT_ERROR", error: t("error.analysis.failed") });
          return false;
        }
      },
      setMessageInput: (value, source) => {
        const resolvedSource = source ?? state.message.input.source;
        const prepared = value.trim()
          ? prepareMessageInput(value, resolvedSource)
          : { ...createEmptyMessageInput(), source: resolvedSource };
        dispatch({ type: "SET_MESSAGE_RAW", input: prepared, explicitSource: source });
      },
      setMessageSource: (source) => dispatch({ type: "SET_MESSAGE_SOURCE", source }),
      pasteMessageFromClipboard: async () => {
        try {
          const text = await Clipboard.getStringAsync();
          if (!text.trim()) {
            dispatch({ type: "SET_MESSAGE_ERROR", error: t("error.clipboard.empty") });
            return;
          }
          dispatch({ type: "SET_MESSAGE_RAW", input: prepareMessageInput(text, state.message.input.source) });
        } catch {
          dispatch({ type: "SET_MESSAGE_ERROR", error: t("error.clipboard.failed") });
        }
      },
      loadExampleMessage: () => {
        const source = state.message.input.source;
        dispatch({ type: "SET_MESSAGE_RAW", input: prepareMessageInput(getExampleMessage(config.country, getLocale()), source) });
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
          const linkResults: ScanResult[] = [];
          const links = prepared.extractedLinks.filter((link) => !link.validationError);
          for (let index = 0; index < links.length; index += 3) {
            linkResults.push(...await Promise.all(links.slice(index, index + 3).map((link) => analyzeLinkWithReputation(link, config))));
          }
          const messageResult = analyzeMessage(prepared, config, linkResults);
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
      loadExampleQrUrl: () => dispatch({ type: "SET_QR_RAW", input: prepareQrInput(getExampleQrUrl(config.country)) }),
      analyzeQrFlow: async () => {
        const prepared = prepareQrInput(state.qr.input.raw);
        if (prepared.validationError) {
          dispatch({ type: "SET_QR_ERROR", error: prepared.validationError });
          return false;
        }
        dispatch({ type: "SET_QR_VALIDATING" });
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        try {
          const linkResult = prepared.decodedUrl && !prepared.decodedUrl.validationError
            ? await analyzeLinkWithReputation(prepared.decodedUrl, config)
            : undefined;
          const qrResult = analyzeQr(prepared, config, linkResult);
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
      pasteEmailHeaderFromClipboard: async () => {
        try {
          const text = await Clipboard.getStringAsync();
          if (!text.trim()) {
            dispatch({ type: "SET_EMAIL_HEADER_ERROR", error: t("error.clipboard.empty") });
            return;
          }
          dispatch({ type: "SET_EMAIL_HEADER_RAW", input: prepareEmailHeaderInput(text) });
        } catch {
          dispatch({ type: "SET_EMAIL_HEADER_ERROR", error: t("error.clipboard.failed") });
        }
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
          const eml = splitRawEml(state.emailHeader.input.raw);
          if (eml) {
            const headerResponse = await fetchEmailHeaderAnalysis(eml.headers, config.featureFlags);
            const relayIp = !headerResponse.error && headerResponse.receivedIps?.length
              ? headerResponse.receivedIps[0]
              : null;
            const ipPromise = relayIp && config.featureFlags.enableIpReputation
              ? fetchIpReputation(relayIp, config.featureFlags)
              : Promise.resolve(null);
            const bodyWithSubject = [eml.subject ?? "", eml.body].filter(Boolean).join("\n");
            const preparedBody = prepareMessageInput(bodyWithSubject, "email");
            const linkResults: ScanResult[] = [];
            const links = preparedBody.extractedLinks.filter((link) => !link.validationError);
            for (let index = 0; index < links.length; index += 3) {
              linkResults.push(...await Promise.all(links.slice(index, index + 3).map((link) => analyzeLinkWithReputation(link, config))));
            }
            const ipReputation = await ipPromise;
            const combinedResult = analyzeCombinedEml(bodyWithSubject, headerResponse, config, linkResults, ipReputation);
            dispatch({ type: "SET_EMAIL_HEADER_RESULT", result: combinedResult });
            void addScanResult(combinedResult);
            return true;
          }
          const response = await fetchEmailHeaderAnalysis(state.emailHeader.input.raw, config.featureFlags);
          const relayIp = !response.error && response.receivedIps?.length
            ? response.receivedIps[0]
            : null;
          const ipReputation = relayIp && config.featureFlags.enableIpReputation
            ? await fetchIpReputation(relayIp, config.featureFlags)
            : null;
          const emailHeaderResult = buildEmailHeaderResult(response, ipReputation);
          dispatch({ type: "SET_EMAIL_HEADER_RESULT", result: emailHeaderResult });
          void addScanResult(emailHeaderResult);
          return true;
        } catch {
          dispatch({ type: "SET_EMAIL_HEADER_ERROR", error: t("emailHeader.error.unavailable") });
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
        const previousUri = state.screenshot.input.asset?.uri;
        if (previousUri && previousUri !== uri) {
          void cleanupSharedImageUri(previousUri);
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
