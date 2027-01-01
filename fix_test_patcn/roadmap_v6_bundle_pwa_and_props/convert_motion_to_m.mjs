import fs from 'fs';
import path from 'path';

const files = [
  'src/components/audio/AudioControlWidget.tsx',
  'src/components/common/ImageLightboxModal.tsx',
  'src/components/common/NotificationToast.tsx',
  'src/components/editor/EditorSpacingPopover.tsx',
  'src/components/editor/MiniGalleryStrip.tsx',
  'src/components/editor/TableSelectorPopup.tsx',
  'src/components/editor/TamedWidgetSettingsMenu.tsx',
  'src/components/header/HeaderNotificationsPopover.tsx',
  'src/components/header/HeaderThemeAndLangMenus.tsx',
  'src/components/modals/BaseModal.tsx',
  'src/components/modals/GlobalOverlaysHost.tsx',
  'src/components/modals/keys/KeysKeychainSection.tsx',
  'src/components/modals/keys/KeysVaultSection.tsx',
  'src/components/modals/PublishModal.tsx',
  'src/components/modals/PwaFloatingBanner.tsx',
  'src/components/modals/settings/SettingsAboutTab.tsx',
  'src/components/reader/curation/ReaderCurationActionBar.tsx',
  'src/components/reader/curation/ReaderCurationPostCard.tsx',
  'src/components/reader/curation/ReaderCurationSettingsPanel.tsx',
  'src/components/reader/feed/ReaderFeedPostCard.tsx',
  'src/components/reader/header/ReaderTopHeaderControlsRow.tsx',
  'src/components/reader/ReaderInboxDrawer.tsx',
  'src/components/reader/ReaderQuickPanel.tsx',
  'src/components/reader/ReaderQuoteTooltip.tsx',
  'src/components/reader/ReaderSettingsView.tsx',
  'src/components/reader/settings/ReaderSettingsAccountListsSection.tsx',
  'src/components/sidebar/SidebarGalleryControlsPanel.tsx',
  'src/components/sidebar/Sidebar.tsx',
];

let changed = 0;
for (const rel of files) {
  const full = path.resolve(process.cwd(), rel);
  let code = fs.readFileSync(full, 'utf8');
  const next = code
    .replace(/(import\s*\{[^}]*)\bmotion\b([^}]*\}\s*from\s*['"]motion\/react['"])/g, '$1m$2')
    .replace(/<motion\./g, '<m.')
    .replace(/<\/motion\./g, '</m.');
  if (next !== code) {
    fs.writeFileSync(full, next, 'utf8');
    changed++;
    console.log(`Updated: ${rel}`);
  }
}
console.log(`Total updated: ${changed}`);
