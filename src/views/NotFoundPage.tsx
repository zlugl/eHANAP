import React from 'react';
import { ArrowLeft, Home } from 'lucide-react';
import ehanapIcon from '../assets/ehanap-icon.png';

interface NotFoundPageProps {
  attemptedPath?: string;
  onNavigate: (view: string, params?: any) => void;
  onGoBack?: () => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({
  attemptedPath,
  onNavigate,
  onGoBack,
}) => {
  return (
    <div className="min-h-[70vh] bg-[#F7F7F8] text-[#111111] font-['Inter',sans-serif] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-8 text-center space-y-5">
        <img
          src={ehanapIcon}
          alt="eHANAP Logo"
          width={56}
          height={56}
          className="w-14 h-14 rounded-2xl object-contain mx-auto shadow-xs"
        />

        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#525866]">
            Error 404
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
            Page not found
          </h1>
          <p className="text-sm text-[#525866] leading-relaxed">
            The page you requested does not exist or may have been moved.
          </p>
          {attemptedPath && (
            <p className="text-xs font-mono text-[#525866] bg-[#F7F7F8] border border-[#EAEAEA] rounded-[10px] px-3 py-1.5 inline-block max-w-full truncate">
              {attemptedPath}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          {onGoBack && (
            <button
              type="button"
              onClick={onGoBack}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FFFFFF] border border-[#EAEAEA] hover:border-[#111111] text-xs font-medium text-[#111111] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Go Back</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Return to Home</span>
          </button>
        </div>
      </div>
    </div>
  );
};
