import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { Tooltip } from './Tooltip';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide completely when already running in standalone installed mode
  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'card' ? (
        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] text-[#2A7D4F] dark:text-[#4ADE80] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Install MeadowBee on Android &amp; Tablets
              </h3>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5 leading-relaxed">
                Add MeadowBee to your home screen for full-screen standalone play and offline practice on car rides or flights.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleTrigger()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{isInstallable ? 'Install App' : isIOS ? 'Install on iOS' : 'How to Install'}</span>
          </button>
        </div>
      ) : (
        <Tooltip content="Install MeadowBee on your Android phone, tablet, or computer for offline play">
          <button
            type="button"
            onClick={() => void handleTrigger()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E8F5EC] dark:bg-[#152E21] text-[#1C2B1E] dark:text-[#F2F7F0] border border-[#C6E5D0] dark:border-[#28543C] text-xs font-semibold hover:bg-[#D8EEDF] dark:hover:bg-[#214834] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
            <span>{isInstallable ? 'Install App' : 'Get App'}</span>
          </button>
        </Tooltip>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-[#1C2B1E]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl max-w-sm w-full p-6 shadow-xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close install instructions"
              onClick={() => setShowGuide(false)}
              className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-11 h-11 rounded-2xl bg-[#FEF5DF] dark:bg-[#2E2514] text-[#C27A0A] dark:text-[#F5B82E] flex items-center justify-center mb-3">
              <Smartphone className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-2">
              {isIOS ? 'Install on iPhone or iPad' : 'Install MeadowBee on Android'}
            </h3>

            {isIOS ? (
              <ol className="text-sm text-[#516354] dark:text-[#A9BBA8] space-y-2 list-decimal pl-5 mb-5 leading-relaxed">
                <li>
                  Tap the <strong>Share</strong> icon in Safari’s bottom toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> to launch MeadowBee full-screen with offline words.
                </li>
              </ol>
            ) : (
              <ol className="text-sm text-[#516354] dark:text-[#A9BBA8] space-y-2 list-decimal pl-5 mb-5 leading-relaxed">
                <li>
                  Open MeadowBee in <strong>Chrome</strong> or <strong>Edge</strong> on your Android phone or tablet.
                </li>
                <li>
                  Tap the browser menu (<strong>⋮</strong>) in the top right corner.
                </li>
                <li>
                  Tap <strong>Install app</strong> or <strong>Add to Home screen</strong> for standalone offline play.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 min-h-[44px] rounded-xl bg-[#2A7D4F] text-white font-semibold text-sm hover:bg-[#226640] transition-colors cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl bg-[#C27A0A] px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode · Practicing with saved word library</span>
    </div>
  );
};
