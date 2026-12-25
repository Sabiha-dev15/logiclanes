interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 28, className = '' }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect width="32" height="32" rx="8" className="fill-[#2563EB] dark:fill-[#3B82F6]" />
      {/* Single prompt node diverging into 3 parallel solution paths */}
      <path
        d="M8.5 16H13.5C15.5 16 16.5 10.5 19.5 10.5H23"
        stroke="white"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 16H23"
        stroke="white"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M8.5 16H13.5C15.5 16 16.5 21.5 19.5 21.5H23"
        stroke="white"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8.5" cy="16" r="2.2" fill="white" />
      <circle cx="23.5" cy="10.5" r="2" fill="white" />
      <circle cx="23.5" cy="16" r="2" fill="white" fillOpacity="0.9" />
      <circle cx="23.5" cy="21.5" r="2" fill="white" />
    </svg>
  );
}
