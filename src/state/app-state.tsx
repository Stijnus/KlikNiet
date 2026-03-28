import { createContext, useContext, useMemo, useReducer, type PropsWithChildren } from "react";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";

import type {
  LinkScanInput,
  PhoneScanInput,
  ScanKind,
  ScanResult,
  ScanStatus,
  ScreenshotAsset,
  ScreenshotScanInput,
  ScreenshotSignalKey,
} from "../domain/scan";
import { exampleLink, examplePhoneNumber } from "../repositories/examples";
import { analyzeLink, prepareLinkInput } from "../services/link-analysis";
import { analyzePhone, preparePhoneInput } from "../services/phone-analysis";
import {
  analyzeScreenshotChecklist,
  createInitialScreenshotSignalSelection,
  validateScreenshotInput,
} from "../services/screenshot-analysis";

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

type AppState = {
  activeKind: ScanKind;
  lastCompletedKind: ScanKind | null;
  link: LinkFlowState;
  phone: PhoneFlowState;
  screenshot: ScreenshotFlowState;
};

type AppStateValue = {
  activeKind: ScanKind;
  lastCompletedKind: ScanKind | null;
  currentResult: ScanResult | null;
  linkFlow: LinkFlowState;
  phoneFlow: PhoneFlowState;
  screenshotFlow: ScreenshotFlowState;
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
  | { type: "SET_SCREENSHOT_PERMISSION_DENIED_PERMANENTLY" };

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
    default:
      return state;
  }
}

export function AppStateProvider({ children }: PropsWithChildren) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const currentResult =
    state.lastCompletedKind === "link"
      ? state.link.result
      : state.lastCompletedKind === "phone"
        ? state.phone.result
        : state.lastCompletedKind === "screenshot"
          ? state.screenshot.result
          : null;

  const value = useMemo<AppStateValue>(
    () => ({
      activeKind: state.activeKind,
      lastCompletedKind: state.lastCompletedKind,
      currentResult,
      linkFlow: state.link,
      phoneFlow: state.phone,
      screenshotFlow: state.screenshot,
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
          dispatch({ type: "SET_LINK_RESULT", result: analyzeLink(prepared) });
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
          dispatch({ type: "SET_PHONE_RESULT", result: analyzePhone(prepared) });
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
          dispatch({ type: "SET_SCREENSHOT_RESULT", result: analyzeScreenshotChecklist(state.screenshot.input) });
          return true;
        } catch {
          dispatch({ type: "SET_SCREENSHOT_ERROR", error: "Er ging iets mis bij de analyse. Probeer het opnieuw." });
          return false;
        }
      },
    }),
    [currentResult, state.activeKind, state.lastCompletedKind, state.link, state.phone, state.screenshot],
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
