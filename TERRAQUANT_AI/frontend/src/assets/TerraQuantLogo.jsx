export default function TerraQuantLogo({ size = 36, showText = false }) {
  return (
    <span className="inline-flex items-center gap-3 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1.5"
          y="1.5"
          width="37"
          height="37"
          rx="10"
          fill="#1B2B34"
          stroke="#159F91"
          strokeWidth="1.4"
          strokeOpacity="0.85"
        />
        {/* Geographic latitude/longitude lines */}
        <circle cx="20" cy="20" r="10.2" stroke="#62BBD0" strokeWidth="1.4" opacity="0.9" />
        <ellipse cx="20" cy="20" rx="4.8" ry="10.2" stroke="#159F91" strokeWidth="1.25" />
        <path d="M10.2 20H29.8" stroke="#62BBD0" strokeWidth="1.15" opacity="0.7" />
        <path
          d="M12.6 14.5C15.1 16 17.4 16.5 20 16.5C22.6 16.5 24.9 16 27.4 14.5"
          stroke="#A8B8BE"
          strokeWidth="1"
          opacity="0.55"
        />
        <path
          d="M12.6 25.5C15.1 24 17.4 23.5 20 23.5C22.6 23.5 24.9 24 27.4 25.5"
          stroke="#A8B8BE"
          strokeWidth="1"
          opacity="0.45"
        />
        <circle cx="26.8" cy="13" r="2.2" fill="#159F91" stroke="#E5EEF0" strokeWidth="0.75" />
      </svg>
      {showText && (
        <span className="flex flex-col leading-tight">
          <span className="text-sm font-bold tracking-[0.08em] text-[#E5EEF0]">
            TERRAQUANT <span className="text-[#62BBD0]">AI</span>
          </span>
          <span className="text-[10px] font-medium tracking-wide text-[#A8B8BE]">
            Environmental Intelligence
          </span>
        </span>
      )}
    </span>
  );
}
