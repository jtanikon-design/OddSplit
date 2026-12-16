import React from 'react';
import type { Language } from '../../shared/types.ts';
import { UI_TEXT } from '../lib/i18n.ts';

interface TopBarProps {
  language: Language;
  inRoom: boolean;
  inDaily: boolean;
  onNavigateSection: (sectionId: string) => void;
  onCreateRoom: () => void;
  onLeaveRoom: () => void;
  onOpenDaily: () => void;
  onBackHome: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  language,
  inRoom,
  inDaily,
  onNavigateSection,
  onCreateRoom,
  onLeaveRoom,
  onOpenDaily,
  onBackHome,
}) => {
  const t = UI_TEXT[language];

  return (
    <header className="sticky top-0 z-30 bg-[#F6F3FF]/90 backdrop-blur-md border-b border-violet-200/75">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={inRoom ? onLeaveRoom : onBackHome}
          className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="text-2xl font-extrabold tracking-tight text-[#2E1065] font-display whitespace-nowrap shrink-0">
            OddSplit
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#4C1D95]/80">
          {!inRoom && !inDaily ? (
            <>
              <button
                type="button"
                onClick={() => onNavigateSection('how-to-play')}
                className="hover:text-[#2E1065] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.navHowTo}
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('question-packs')}
                className="hover:text-[#2E1065] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.navPacks}
              </button>
              <button
                type="button"
                onClick={onOpenDaily}
                className="hover:text-[#2E1065] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.navDaily}
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('open-rooms')}
                className="hover:text-[#2E1065] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.navRooms}
              </button>
            </>
          ) : null}
        </nav>

        <div className="flex items-center shrink-0">
          {inRoom ? (
            <button
              type="button"
              onClick={onLeaveRoom}
              className="px-4 py-2 text-sm font-bold text-[#2E1065] bg-white border border-violet-200 rounded-xl hover:bg-violet-50 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              {t.leaveRoom}
            </button>
          ) : inDaily ? (
            <button
              type="button"
              onClick={onBackHome}
              className="px-4 py-2 text-sm font-bold text-[#2E1065] bg-white border border-violet-200 rounded-xl hover:bg-violet-50 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              {t.backHome}
            </button>
          ) : (
            <button
              type="button"
              onClick={onCreateRoom}
              className="px-5 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              {t.createRoom}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
