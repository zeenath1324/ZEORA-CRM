export function ZeoraLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="8" fill="#635BFF" />
        <path
          d="M9 10.5H23L12.5 21.5H23"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="22.5" cy="10.5" r="2" fill="#A5B4FC" />
      </svg>
      {!collapsed && (
        <span className="font-display font-bold text-[17px] tracking-tight text-[#172033] dark:text-white">
          ZEORA
        </span>
      )}
    </div>
  );
}
