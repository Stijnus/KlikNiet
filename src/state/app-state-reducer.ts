import type {
  EmailHeaderScanInput,
  LinkScanInput,
  MessageScanInput,
  MessageSource,
  PhoneScanInput,
  QrScanInput,
  ScanKind,
  ScanResult,
  ScanStatus,
  ScreenshotAsset,
  ScreenshotScanInput,
  ScreenshotSignalKey,
} from "../domain/scan";
const DEFAULT_SIGNAL_SELECTIONS: ScreenshotScanInput["signalSelections"] = {
  security_urgency: false,
  credential_request: false,
  payment_request: false,
  spoofed_branding: false,
  poor_language: false,
  unknown_sender: false,
  short_link_or_qr: false,
};

export type LinkFlowState = {
  status: ScanStatus;
  input: LinkScanInput;
  error: string | null;
  result: ScanResult | null;
};

export type PhoneFlowState = {
  status: ScanStatus;
  input: PhoneScanInput;
  error: string | null;
  result: ScanResult | null;
};

export type ScreenshotFlowState = {
  status: ScanStatus;
  input: ScreenshotScanInput;
  error: string | null;
  result: ScanResult | null;
  permissionDeniedPermanently: boolean;
};

export type MessageFlowState = {
  status: ScanStatus;
  input: MessageScanInput;
  error: string | null;
  result: ScanResult | null;
};

export type QrFlowState = {
  status: ScanStatus;
  input: QrScanInput;
  error: string | null;
  result: ScanResult | null;
};

export type EmailHeaderFlowState = {
  status: ScanStatus;
  input: EmailHeaderScanInput;
  error: string | null;
  result: ScanResult | null;
};

export type AppState = {
  activeKind: ScanKind;
  lastCompletedKind: ScanKind | null;
  link: LinkFlowState;
  phone: PhoneFlowState;
  screenshot: ScreenshotFlowState;
  message: MessageFlowState;
  qr: QrFlowState;
  emailHeader: EmailHeaderFlowState;
};

export type AppAction =
  | { type: "SET_ACTIVE_KIND"; kind: ScanKind }
  | { type: "SET_LINK_RAW"; input: LinkScanInput }
  | { type: "SET_LINK_ERROR"; error: string | null }
  | { type: "SET_LINK_VALIDATING" }
  | { type: "SET_LINK_RESULT"; result: ScanResult }
  | { type: "SET_PHONE_RAW"; input: PhoneScanInput }
  | { type: "SET_PHONE_ERROR"; error: string | null }
  | { type: "SET_PHONE_VALIDATING" }
  | { type: "SET_PHONE_RESULT"; result: ScanResult }
  | { type: "SET_SCREENSHOT_ERROR"; error: string | null }
  | { type: "SET_SCREENSHOT_VALIDATING" }
  | { type: "SET_SCREENSHOT_ASSET"; asset: ScreenshotAsset; signalSelections?: ScreenshotScanInput["signalSelections"] }
  | { type: "CLEAR_SCREENSHOT" }
  | { type: "TOGGLE_SCREENSHOT_SIGNAL"; signal: ScreenshotSignalKey }
  | { type: "SET_SCREENSHOT_SIGNAL"; signal: ScreenshotSignalKey; value: boolean }
  | { type: "SET_SCREENSHOT_EXTRACTED_TEXT"; text: string | null; detectedChannel?: MessageSource | null }
  | { type: "SET_SCREENSHOT_RESULT"; result: ScanResult }
  | { type: "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY" }
  | { type: "SET_MESSAGE_RAW"; input: MessageScanInput; explicitSource?: MessageSource }
  | { type: "SET_MESSAGE_SOURCE"; source: MessageSource }
  | { type: "SET_MESSAGE_ERROR"; error: string | null }
  | { type: "SET_MESSAGE_VALIDATING" }
  | { type: "SET_MESSAGE_RESULT"; result: ScanResult }
  | { type: "SET_QR_RAW"; input: QrScanInput }
  | { type: "SET_QR_ERROR"; error: string | null }
  | { type: "SET_QR_VALIDATING" }
  | { type: "SET_QR_RESULT"; result: ScanResult }
  | { type: "CLEAR_QR" }
  | { type: "SET_EMAIL_HEADER_RAW"; input: EmailHeaderScanInput }
  | { type: "SET_EMAIL_HEADER_ERROR"; error: string | null }
  | { type: "SET_EMAIL_HEADER_VALIDATING" }
  | { type: "SET_EMAIL_HEADER_RESULT"; result: ScanResult }
  | { type: "LOAD_HISTORY_RESULT"; result: ScanResult };

export function createEmptyLinkInput(): LinkScanInput {
  return {
    raw: "",
    normalized: "",
    hostname: "",
    protocol: "",
    hadImplicitProtocol: false,
    validationError: null,
  };
}

export function createEmptyPhoneInput(): PhoneScanInput {
  return {
    raw: "",
    normalized: "",
    digits: "",
    countryCode: null,
    nationalNumber: "",
    isLocalFormat: false,
    localCountry: "BE",
    validationError: null,
  };
}

export function createEmptyScreenshotInput(): ScreenshotScanInput {
  return {
    asset: null,
    signalSelections: { ...DEFAULT_SIGNAL_SELECTIONS },
    extractedText: null,
    detectedChannel: null,
    validationError: null,
  };
}

export function createEmptyMessageInput(): MessageScanInput {
  return {
    raw: "",
    source: "sms",
    extractedLinks: [],
    validationError: null,
  };
}

export function createEmptyQrInput(): QrScanInput {
  return {
    raw: "",
    decodedUrl: null,
    contentType: "other",
    validationError: null,
  };
}

export function createEmptyEmailHeaderInput(): EmailHeaderScanInput {
  return {
    raw: "",
    validationError: null,
  };
}

function getDraftStatus(raw: string, validationError: string | null): ScanStatus {
  if (!raw.trim()) return "idle";
  return validationError ? "input" : "ready";
}

function getScreenshotStatus(input: ScreenshotScanInput, error: string | null): ScanStatus {
  if (error) return "error";
  if (!input.asset) return "idle";
  return "ready";
}

export const initialState: AppState = {
  activeKind: "link",
  lastCompletedKind: null,
  link: { status: "idle", input: createEmptyLinkInput(), error: null, result: null },
  phone: { status: "idle", input: createEmptyPhoneInput(), error: null, result: null },
  screenshot: { status: "idle", input: createEmptyScreenshotInput(), error: null, result: null, permissionDeniedPermanently: false },
  message: { status: "idle", input: createEmptyMessageInput(), error: null, result: null },
  qr: { status: "idle", input: createEmptyQrInput(), error: null, result: null },
  emailHeader: { status: "idle", input: createEmptyEmailHeaderInput(), error: null, result: null },
};

export function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "SET_ACTIVE_KIND":
      return { ...state, activeKind: action.kind };

    case "SET_LINK_RAW": {
      return { ...state, activeKind: "link", link: { status: getDraftStatus(action.input.raw, action.input.validationError), input: { ...action.input, validationError: null }, error: null, result: null } };
    }
    case "SET_LINK_ERROR":
      return { ...state, link: { ...state.link, status: action.error ? "error" : state.link.status, error: action.error, input: { ...state.link.input, validationError: action.error }, result: action.error ? null : state.link.result } };
    case "SET_LINK_VALIDATING":
      return { ...state, activeKind: "link", link: { ...state.link, status: "validating", error: null } };
    case "SET_LINK_RESULT":
      return { ...state, activeKind: "link", lastCompletedKind: "link", link: { ...state.link, status: "result", error: null, result: action.result } };

    case "SET_PHONE_RAW": {
      return { ...state, activeKind: "phone", phone: { status: getDraftStatus(action.input.raw, action.input.validationError), input: { ...action.input, validationError: null }, error: null, result: null } };
    }
    case "SET_PHONE_ERROR":
      return { ...state, phone: { ...state.phone, status: action.error ? "error" : state.phone.status, error: action.error, input: { ...state.phone.input, validationError: action.error }, result: action.error ? null : state.phone.result } };
    case "SET_PHONE_VALIDATING":
      return { ...state, activeKind: "phone", phone: { ...state.phone, status: "validating", error: null } };
    case "SET_PHONE_RESULT":
      return { ...state, activeKind: "phone", lastCompletedKind: "phone", phone: { ...state.phone, status: "result", error: null, result: action.result } };

    case "SET_SCREENSHOT_ERROR": {
      const input = { ...state.screenshot.input, validationError: action.error };
      return { ...state, screenshot: { ...state.screenshot, status: action.error ? "error" : getScreenshotStatus(input, null), error: action.error, input, result: action.error ? null : state.screenshot.result } };
    }
    case "SET_SCREENSHOT_VALIDATING":
      return { ...state, activeKind: "screenshot", screenshot: { ...state.screenshot, status: "validating", error: null } };
    case "SET_SCREENSHOT_ASSET":
      return { ...state, activeKind: "screenshot", screenshot: { status: "ready", input: { asset: action.asset, signalSelections: action.signalSelections ?? { ...DEFAULT_SIGNAL_SELECTIONS }, extractedText: null, detectedChannel: null, validationError: null }, error: null, result: null, permissionDeniedPermanently: false } };
    case "CLEAR_SCREENSHOT":
      return { ...state, screenshot: { status: "idle", input: createEmptyScreenshotInput(), error: null, result: null, permissionDeniedPermanently: false } };
    case "TOGGLE_SCREENSHOT_SIGNAL": {
      const input = { ...state.screenshot.input, signalSelections: { ...state.screenshot.input.signalSelections, [action.signal]: !state.screenshot.input.signalSelections[action.signal] }, validationError: null };
      return { ...state, screenshot: { status: getScreenshotStatus(input, null), input, error: null, result: null, permissionDeniedPermanently: state.screenshot.permissionDeniedPermanently } };
    }
    case "SET_SCREENSHOT_SIGNAL": {
      if (state.screenshot.input.signalSelections[action.signal] === action.value) return state;
      const input = { ...state.screenshot.input, signalSelections: { ...state.screenshot.input.signalSelections, [action.signal]: action.value }, validationError: null };
      return { ...state, screenshot: { status: getScreenshotStatus(input, null), input, error: null, result: null, permissionDeniedPermanently: state.screenshot.permissionDeniedPermanently } };
    }
    case "SET_SCREENSHOT_EXTRACTED_TEXT": {
      const input = {
        ...state.screenshot.input,
        extractedText: action.text,
        detectedChannel: action.detectedChannel !== undefined ? action.detectedChannel : state.screenshot.input.detectedChannel,
        validationError: null,
      };
      return { ...state, screenshot: { ...state.screenshot, input, result: null } };
    }
    case "SET_SCREENSHOT_RESULT":
      return { ...state, activeKind: "screenshot", lastCompletedKind: "screenshot", screenshot: { ...state.screenshot, status: "result", error: null, result: action.result } };
    case "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY":
      return { ...state, screenshot: { ...state.screenshot, permissionDeniedPermanently: true } };

    case "SET_MESSAGE_RAW": {
      const source = action.explicitSource ?? state.message.input.source;
      return {
        ...state,
        activeKind: "message",
        message: {
          status: getDraftStatus(action.input.raw, action.input.validationError),
          input: { ...action.input, source, validationError: null },
          error: null,
          result: null,
        },
      };
    }
    case "SET_MESSAGE_SOURCE":
      return { ...state, message: { ...state.message, input: { ...state.message.input, source: action.source } } };
    case "SET_MESSAGE_ERROR":
      return { ...state, message: { ...state.message, status: action.error ? "error" : state.message.status, error: action.error, result: action.error ? null : state.message.result } };
    case "SET_MESSAGE_VALIDATING":
      return { ...state, activeKind: "message", message: { ...state.message, status: "validating", error: null } };
    case "SET_MESSAGE_RESULT":
      return { ...state, activeKind: "message", lastCompletedKind: "message", message: { ...state.message, status: "result", error: null, result: action.result } };

    case "SET_QR_RAW": {
      return { ...state, activeKind: "qr", qr: { status: getDraftStatus(action.input.raw, action.input.validationError), input: { ...action.input, validationError: null }, error: null, result: null } };
    }
    case "SET_QR_ERROR":
      return { ...state, qr: { ...state.qr, status: action.error ? "error" : state.qr.status, error: action.error, result: action.error ? null : state.qr.result } };
    case "SET_QR_VALIDATING":
      return { ...state, activeKind: "qr", qr: { ...state.qr, status: "validating", error: null } };
    case "SET_QR_RESULT":
      return { ...state, activeKind: "qr", lastCompletedKind: "qr", qr: { ...state.qr, status: "result", error: null, result: action.result } };
    case "CLEAR_QR":
      return { ...state, qr: { status: "idle", input: createEmptyQrInput(), error: null, result: null } };

    case "SET_EMAIL_HEADER_RAW": {
      return { ...state, activeKind: "email-header", emailHeader: { status: getDraftStatus(action.input.raw, action.input.validationError), input: { ...action.input, validationError: null }, error: null, result: null } };
    }
    case "SET_EMAIL_HEADER_ERROR":
      return { ...state, emailHeader: { ...state.emailHeader, status: action.error ? "error" : state.emailHeader.status, error: action.error, result: action.error ? null : state.emailHeader.result } };
    case "SET_EMAIL_HEADER_VALIDATING":
      return { ...state, activeKind: "email-header", emailHeader: { ...state.emailHeader, status: "validating", error: null, result: null } };
    case "SET_EMAIL_HEADER_RESULT":
      return { ...state, activeKind: "email-header", lastCompletedKind: "email-header", emailHeader: { ...state.emailHeader, status: "result", error: null, result: action.result } };

    case "LOAD_HISTORY_RESULT": {
      const kind = action.result.kind;
      switch (kind) {
        case "link":
          return { ...state, activeKind: "link", lastCompletedKind: "link", link: { status: "result", input: createEmptyLinkInput(), error: null, result: action.result } };
        case "phone":
          return { ...state, activeKind: "phone", lastCompletedKind: "phone", phone: { status: "result", input: createEmptyPhoneInput(), error: null, result: action.result } };
        case "screenshot":
          return { ...state, activeKind: "screenshot", lastCompletedKind: "screenshot", screenshot: { status: "result", input: createEmptyScreenshotInput(), error: null, result: action.result, permissionDeniedPermanently: false } };
        case "message":
          return { ...state, activeKind: "message", lastCompletedKind: "message", message: { status: "result", input: createEmptyMessageInput(), error: null, result: action.result } };
        case "qr":
          return { ...state, activeKind: "qr", lastCompletedKind: "qr", qr: { status: "result", input: createEmptyQrInput(), error: null, result: action.result } };
        case "email-header":
          return { ...state, activeKind: "email-header", lastCompletedKind: "email-header", emailHeader: { status: "result", input: createEmptyEmailHeaderInput(), error: null, result: action.result } };
        default:
          return state;
      }
    }

    default:
      return state;
  }
}
