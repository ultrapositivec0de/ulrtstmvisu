/**
 * Ultra Steem Editor - Built-in Sound Presets (lazy-loaded chunk)
 */

import { SoundPreset } from './types';
import { cherryBluePreset } from './presets/cherry-blue';
import { vintageTypewriterPreset } from './presets/vintage-typewriter';
import { deepThockPreset } from './presets/deep-thock';
import { cyberNeonPreset } from './presets/cyber-neon';
import { crystalBellPreset } from './presets/crystal-bell';
import { cathedralBellPreset } from './presets/cathedral-bell';
import { shchedrykPreset } from './presets/shchedryk';
import { waterDropsPreset } from './presets/water-drops';
import { geigerCounterPreset } from './presets/geiger-counter';
import { softMinimalPreset } from './presets/soft-minimal';
import { forestRainPreset } from './presets/forest-rain';
import { lofiChillPreset } from './presets/lofi-chill';
import { spaceNebulaPreset } from './presets/space-nebula';
import { coffeeShopPreset } from './presets/coffee-shop';
import { bambooZenPreset } from './presets/bamboo-zen';

export const BUILTIN_PRESETS: SoundPreset[] = [
  cherryBluePreset,
  vintageTypewriterPreset,
  deepThockPreset,
  cyberNeonPreset,
  crystalBellPreset,
  cathedralBellPreset,
  shchedrykPreset,
  waterDropsPreset,
  geigerCounterPreset,
  softMinimalPreset,
  forestRainPreset,
  lofiChillPreset,
  spaceNebulaPreset,
  coffeeShopPreset,
  bambooZenPreset,
];

export {
  DEFAULT_PRESET_ID,
  DEFAULT_AUDIO_SETTINGS,
  SETTINGS_STORAGE_KEY,
  loadAudioSettings,
  saveAudioSettings,
  getPresetDisplayName,
  getPresetDisplayDescription,
  validateSoundPreset,
  PRESET_JSON_TEMPLATE,
} from './audioSettings';
