import React, { useState } from 'react';
import { Key } from 'lucide-react';
import { BaseModal } from './BaseModal';
import { SecurityService } from '../../services/securityService';
import { AuthType } from '../../types';
import { KeysKeychainSection } from './keys/KeysKeychainSection';
import { KeysVaultSection } from './keys/KeysVaultSection';
import { KeysMediaApiSection } from './keys/KeysMediaApiSection';

export interface KeysModalProps {
  isOpen: boolean;
  onClose: () => void;
  username: string;
  setUsername: (name: string) => void;
  authType?: AuthType | 'VAULT';
  setAuthType?: (type: AuthType | 'VAULT') => void;
  selectedVaultUser?: string;
  setSelectedVaultUser?: (name: string) => void;
  keychainAccounts?: string[];
  addKeychainAccount?: (name: string) => void;
  removeKeychainAccount?: (name: string) => void;
  switchIdentity?: (user: string, type: 'KEYCHAIN' | 'VAULT') => void;
  isVaultInitialized: boolean;
  isUnlocked: boolean;
  vaultAccounts: string[];
  vaultPin: string;
  setVaultPin: (pin: string) => void;
  initVault: () => void;
  pexelsApiKey: string | null;
  setPexelsApiKey: (key: string | null) => void;
  pixabayApiKey: string | null;
  setPixabayApiKey: (key: string | null) => void;
  unsplashAccessKey: string | null;
  setUnsplashAccessKey: (key: string | null) => void;
  performanceMode?: boolean;
  setPerformanceMode?: (val: boolean) => void;
  notify: (msg: string, type?: any) => void;
  confirmDialog: (msg: string) => Promise<boolean>;
  promptDialog: (message: string, defaultValue?: string, title?: string, inputType?: 'text' | 'password') => Promise<string | null>;
  t: (key: any) => string;
}

export const KeysModal: React.FC<KeysModalProps> = (props) => {
  const {
    isOpen, onClose, username, setUsername, authType = 'KEYCHAIN',
    selectedVaultUser = '', setSelectedVaultUser, keychainAccounts = [],
    addKeychainAccount, removeKeychainAccount, switchIdentity,
    isVaultInitialized, isUnlocked, vaultAccounts = [], vaultPin, setVaultPin, initVault,
    pexelsApiKey, setPexelsApiKey, pixabayApiKey, setPixabayApiKey,
    unsplashAccessKey, setUnsplashAccessKey, performanceMode = false, setPerformanceMode,
    notify, confirmDialog, t
  } = props;

  const [showAddKeychain, setShowAddKeychain] = useState(false);
  const [newKeychainInput, setNewKeychainInput] = useState('');
  const [showVaultSetup, setShowVaultSetup] = useState(false);
  const [newVaultUser, setNewVaultUser] = useState('');
  const [newVaultWif, setNewVaultWif] = useState('');
  const [vaultSetupPin, setVaultSetupPin] = useState('');

  const [tempPexelsKey, setTempPexelsKey] = useState(pexelsApiKey || '');
  const [tempPixabayKey, setTempPixabayKey] = useState(pixabayApiKey || '');
  const [tempUnsplashAccessKey, setTempUnsplashAccessKey] = useState(unsplashAccessKey || '');
  const [savePexelsUnencrypted, setSavePexelsUnencrypted] = useState(() => {
    try {
      return localStorage.getItem('steem_save_pexels_unencrypted') === 'true';
    } catch {
      return false;
    }
  });

  const allKeychainAccounts = Array.from(
    new Set([...(keychainAccounts || []), username].map(a => (a || '').trim().replace(/^@/, '').toLowerCase()).filter(Boolean))
  );

  const allVaultAccounts = Array.from(
    new Set([...(vaultAccounts || []), selectedVaultUser].map(a => (a || '').trim().replace(/^@/, '').toLowerCase()).filter(Boolean))
  );

  const handleAddKeychainAccount = () => {
    const clean = newKeychainInput.trim().replace(/^@/, '').toLowerCase();
    if (!clean) return;
    addKeychainAccount?.(clean);
    if (switchIdentity) {
      switchIdentity(clean, 'KEYCHAIN');
    } else {
      setUsername(clean);
    }
    setNewKeychainInput('');
    setShowAddKeychain(false);
    notify(t('accountAdded'));
  };

  const handleSaveNewVaultAccount = async () => {
    const clean = newVaultUser.trim().replace(/^@/, '').toLowerCase();
    if (!clean || !newVaultWif.trim()) {
      notify(t('fillAll'), 'error');
      return;
    }
    try {
      await SecurityService.saveKey(clean, newVaultWif.trim());
      setNewVaultUser('');
      setNewVaultWif('');
      setShowVaultSetup(false);
      await initVault();
      if (switchIdentity) {
        switchIdentity(clean, 'VAULT');
      } else if (setSelectedVaultUser) {
        setSelectedVaultUser(clean);
      }
      notify(t('accountAdded'));
    } catch (e: any) {
      notify(e.message, 'error');
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      icon={Key}
      title={t('vaultTitle')}
      modalKey="modal-keys"
      bodyClassName="p-5 sm:p-6 space-y-6 overflow-y-auto custom-scrollbar max-h-[80vh] flex-1"
    >
      <KeysKeychainSection
        username={username}
        setUsername={setUsername}
        authType={authType}
        selectedVaultUser={selectedVaultUser}
        allKeychainAccounts={allKeychainAccounts}
        allVaultAccounts={allVaultAccounts}
        showAddKeychain={showAddKeychain}
        setShowAddKeychain={setShowAddKeychain}
        newKeychainInput={newKeychainInput}
        setNewKeychainInput={setNewKeychainInput}
        handleAddKeychainAccount={handleAddKeychainAccount}
        removeKeychainAccount={removeKeychainAccount}
        switchIdentity={switchIdentity}
        notify={notify}
        confirmDialog={confirmDialog}
        t={t}
      />

      <KeysVaultSection
        authType={authType}
        selectedVaultUser={selectedVaultUser}
        setSelectedVaultUser={setSelectedVaultUser}
        allVaultAccounts={allVaultAccounts}
        allKeychainAccounts={allKeychainAccounts}
        isVaultInitialized={isVaultInitialized}
        isUnlocked={isUnlocked}
        vaultPin={vaultPin}
        setVaultPin={setVaultPin}
        vaultSetupPin={vaultSetupPin}
        setVaultSetupPin={setVaultSetupPin}
        showVaultSetup={showVaultSetup}
        setShowVaultSetup={setShowVaultSetup}
        newVaultUser={newVaultUser}
        setNewVaultUser={setNewVaultUser}
        newVaultWif={newVaultWif}
        setNewVaultWif={setNewVaultWif}
        initVault={initVault}
        handleSaveNewVaultAccount={handleSaveNewVaultAccount}
        addKeychainAccount={addKeychainAccount}
        switchIdentity={switchIdentity}
        notify={notify}
        confirmDialog={confirmDialog}
        t={t}
      />

      <KeysMediaApiSection
        isUnlocked={isUnlocked}
        performanceMode={performanceMode}
        setPerformanceMode={setPerformanceMode}
        pexelsApiKey={pexelsApiKey}
        setPexelsApiKey={setPexelsApiKey}
        pixabayApiKey={pixabayApiKey}
        setPixabayApiKey={setPixabayApiKey}
        unsplashAccessKey={unsplashAccessKey}
        setUnsplashAccessKey={setUnsplashAccessKey}
        tempPexelsKey={tempPexelsKey}
        setTempPexelsKey={setTempPexelsKey}
        tempPixabayKey={tempPixabayKey}
        setTempPixabayKey={setTempPixabayKey}
        tempUnsplashAccessKey={tempUnsplashAccessKey}
        setTempUnsplashAccessKey={setTempUnsplashAccessKey}
        savePexelsUnencrypted={savePexelsUnencrypted}
        setSavePexelsUnencrypted={setSavePexelsUnencrypted}
        notify={notify}
        confirmDialog={confirmDialog}
        t={t}
      />

      <div className="pt-4 border-t border-[var(--border-color)] flex justify-end">
        <button onClick={onClose} className="btn-primary px-6 py-2.5 text-xs font-bold">
          {t('done')}
        </button>
      </div>
    </BaseModal>
  );
};
