import React, { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { QUICK_START_PROMPTS } from '../constants/models';
import { RaLogo } from './RaLogo';

interface WelcomeScreenProps {
  onSelectPrompt: (prompt: string) => void;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onSelectPrompt }) => {
  const greeting = useMemo(() => getTimeGreeting(), []);

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-10">
      <div className="w-full max-w-2xl mx-auto">
        {/* Centered Editorial Brand Anchor */}
        <div className="flex flex-col items-center text-center mb-10">
          <RaLogo size="lg" className="mb-5" />
          <h1 className="font-serif text-3xl sm:text-[2.35rem] font-normal tracking-[-0.02em] leading-[1.18] text-[#1C1B18] dark:text-[#F2EFE9] text-balance">
            {greeting}. What shall we think through?
          </h1>
          <p className="mt-3 text-sm sm:text-[15px] text-[#666258] dark:text-[#A8A297] max-w-md text-balance">
            Start a conversation below, attach code or images, or explore one of these prompts.
          </p>
        </div>

        {/* 4 Quick-Start Prompt Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {QUICK_START_PROMPTS.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onSelectPrompt(card.prompt)}
              className="group text-left p-4 sm:p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#22201D] border border-[#E6E2D8] dark:border-[#322F2A] hover:border-[#C8C2B5] dark:hover:border-[#4A463E] transition-[border-color,transform] duration-150 hover:-translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B85A3A] dark:focus-visible:ring-[#D47452] cursor-pointer flex flex-col justify-between gap-2.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-medium text-[#8A8579] dark:text-[#8F897E]">
                    {card.category}
                  </span>
                  <ArrowUpRight
                    className="w-4 h-4 text-[#A59F93] dark:text-[#666159] group-hover:text-[#B85A3A] dark:group-hover:text-[#D47452] transition-colors duration-150 shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <h2 className="text-[15px] font-semibold text-[#1C1B18] dark:text-[#F2EFE9] leading-snug">
                  {card.title}
                </h2>
              </div>
              <p className="text-[13px] leading-relaxed text-[#666258] dark:text-[#A8A297] line-clamp-2">
                {card.prompt}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
