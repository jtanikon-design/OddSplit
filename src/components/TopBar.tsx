import React from 'react';
import { SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import type { Language } from '../../shared/types.ts';
import { UI_TEXT } from '../lib/i18n.ts';
import { soundFX } from '../lib/sound.ts';

interface TopBarProps {
  language: Language;
  inRoom: boolean;
  inDaily: boolean;
  muted: boolean;
  onNavigateSection: (sectionId: string) => void;
  onCreateRoom: () => void;
  onLeaveRoom: () => void;
  onOpenDaily: () => void;
  onBackHome: () => void;
  onOpenAudio: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  language,
  inRoom,
  inDaily,
  muted,
  onNavigateSection,
  onCreateRoom,
  onLeaveRoom,
  onOpenDaily,
  onBackHome,
  onOpenAudio,
}) => {
  const t = UI_TEXT[language];

  return (
    <header className="sticky top-0 z-30 bg-[#FAF7FF]/88 backdrop-blur-md border-b-2 border-[#EAE0FF]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            if (inRoom) onLeaveRoom();
            else onBackHome();
          }}
          className="inline-flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
        >
          <svg
            width="28"
            height="26"
            viewBox="0 0 36 32"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M6 20C6 10.6 11.4 4 18 4C24.6 4 30 10.6 30 20C30 26.2 25.2 29.5 18 29.5C10.8 29.5 6 26.2 6 20Z"
              fill="#D8B4FE"
              stroke="#5B21B6"
              strokeWidth="2.2"
            />
            <circle cx="13.2" cy="17.5" r="2.2" fill="#3B0764" />
            <circle cx="22.8" cy="17.5" r="2.2" fill="#3B0764" />
            <circle cx="12.5" cy="16.7" r="0.7" fill="#FFFFFF" />
            <circle cx="22.1" cy="16.7" r="0.7" fill="#FFFFFF" />
            <ellipse cx="10.2" cy="20.8" rx="2.1" ry="1.2" fill="#FB7185" fillOpacity="0.65" />
            <ellipse cx="25.8" cy="20.8" rx="2.1" ry="1.2" fill="#FB7185" fillOpacity="0.65" />
            <path
              d="M15.8 20.5C16.4 21.7 17.4 21.7 18 20.6C18.6 21.7 19.6 21.7 20.2 20.5"
              stroke="#4C1D95"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-2xl font-extrabold tracking-tight text-[#24114A] font-display whitespace-nowrap shrink-0">
            OddSplit
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#4C2A85]/85">
          {!inRoom && !inDaily ? (
            <>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onNavigateSection('how-to-play');
                }}
                className="hover:text-[#24114A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.navHowTo}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onNavigateSection('question-packs');
                }}
                className="hover:text-[#24114A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.navPacks}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onOpenDaily();
                }}
                className="hover:text-[#24114A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.navDaily}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onNavigateSection('open-rooms');
                }}
                className="hover:text-[#24114A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.navRooms}
              </button>
            </>
          ) : null}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onOpenAudio();
            }}
            aria-label="Audio settings"
            title="Audio settings"
            className="mochi-btn-soft p-2.5 rounded-2xl flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-rose-500" />
            ) : (
              <Volume2 className="w-4 h-4 text-violet-600" />
            )}
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#5B388B] hidden sm:inline" />
          </button>

          {inRoom ? (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onLeaveRoom();
              }}
              className="mochi-btn-soft px-4 py-2 text-sm font-bold rounded-2xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.leaveRoom}
            </button>
          ) : inDaily ? (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onBackHome();
              }}
              className="mochi-btn-soft px-4 py-2 text-sm font-bold rounded-2xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.backHome}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onCreateRoom();
              }}
              onMouseEnter={() => soundFX.playHover()}
              className="mochi-btn-primary px-5 py-2.5 text-sm font-bold rounded-2xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.createRoom}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
