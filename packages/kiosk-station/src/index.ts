export type { FieldError, Problem } from "./api/api-error";

export { ApiError, apiErrorFrom, networkError } from "./api/api-error";
export type {
	PrintStatusResult,
	RuntimeAdapter,
	SessionApi,
	StationActivation,
} from "./api/station-api";
export {
	createStationApi,
	DEFAULT_STATION_BASE_URL,
	simulationAdapter,
	stationAdapter,
} from "./api/station-api";
export {
	newRequestId,
	newTraceparent,
	traceIdOf,
} from "./api/trace-context";
export { AlertBanner } from "./components/alert-banner";
export {
	DefaultStationLogo,
	LogoMark,
} from "./components/default-station-logo";
export { FormStep } from "./components/form-step";
export { KioskRuntime, runtimeQueryKey } from "./components/kiosk-runtime";
export {
	KioskButton,
	KioskFrame,
	KioskHome,
	KioskLogo,
} from "./components/kiosk-screen";
export {
	NumericKeypad,
	OnScreenKeyboard,
} from "./components/on-screen-keyboard";
export { QuestionStep } from "./components/question-step";
export { StationStage } from "./components/station-stage";
export { StatusScreen } from "./components/status-screen";
export { SuccessStep } from "./components/success-step";
export type { StationCredentials } from "./model/credentials";
export {
	clearCredentials,
	createCredentials,
	randomSecret,
	readCredentials,
	STATION_STORAGE_KEY,
	writeCredentials,
} from "./model/credentials";
export type { KeypadKey } from "./model/keyboard";
export {
	canConfirmName,
	canConfirmPhone,
	KEYPAD,
	LETTER_ROWS,
} from "./model/keyboard";
export type { AlertKey, RuntimeState, Step } from "./model/machine";
export {
	FORM_TIMEOUT_MS,
	inactivityLimit,
	initialRuntimeState,
	POLL_MS,
	QUESTION_TIMEOUT_MS,
	runtimeReducer,
	SUCCESS_MS,
} from "./model/machine";
export {
	appendDigit,
	appendNameChar,
	backspace,
	canSubmitForm,
	isValidName,
	isValidWhatsapp,
	maskWhatsapp,
	NAME_MAX,
	NAME_MIN,
	PHONE_DIGITS,
} from "./model/masks";
export type {
	OfertaHubStationBridge,
	Printer,
	PrintJob,
	PrintPayload,
} from "./model/print";
export {
	createWebPrinter,
	printInIframe,
	printReceipt,
} from "./model/print";
export type { KioskLayoutLook, KioskTheme } from "./model/theme";
export { kioskTheme } from "./model/theme";
export { useInactivity } from "./model/use-inactivity";
export { KioskPreviewPage } from "./pages/kiosk-preview-page";
export { KioskStationPage } from "./pages/kiosk-station-page";
export { TotemActivationPage } from "./pages/totem-activation-page";
export type {
	JourneyChoice,
	JourneyInput,
	PrintStatus,
	RecordedJourney,
	ResolvedLayout,
	StationSnapshot,
} from "./types";
