// Backward-compatible root store alias forwarding strictly to canonical src/store/* modules.
export * from './store/editorStore';
export { useModalStore, type ModalType, type ModalStoreState } from './store/modalStore';
export { useAppUIStore, type AppView, type SettingsTab, type AppUIStoreState } from './store/appUIStore';
export { useEditorUiStore, type EditorUiStoreState, type TargetReaderPost } from './store/editorUiStore';
export { useHistoryStore, type HistorySnapshot, type HistoryStoreState } from './store/historyStore';
export { usePerformanceStore, type PerformanceStoreState } from './store/performanceStore';
export {
  useReaderStore,
  type ReaderFeedMode,
  type ReaderViewTab,
  type ReaderStoreState,
} from './store/readerStore';
export { useDeviceStore, type DeviceStoreState } from './store/deviceStore';
export { useLightboxStore, type LightboxState } from './store/lightboxStore';
