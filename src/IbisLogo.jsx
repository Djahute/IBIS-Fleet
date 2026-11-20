export default function IbisLogo({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 420 96"
      role="img"
      aria-labelledby="ibis-logo-title"
      xmlns="http://www.w3.org/2000/svg"
    >
      <title id="ibis-logo-title">IBIS FLEET</title>
      <svg x="0" y="0" width="96" height="96" viewBox="0 0 512 512" aria-hidden="true">
        <rect width="512" height="512" rx="112" fill="#1E293B" />
        <path
          d="M105 330c28-58 91-91 163-84 51 5 88 30 112 72-26 48-72 74-139 77-57 2-105-19-136-65Z"
          fill="#D97706"
        />
        <path
          d="M256 268c-30-29-39-62-23-90 13-22 39-34 61-27 21 6 33 25 28 44-4 17-17 28-29 43-7 9-9 20-5 34"
          fill="none"
          stroke="#F59E0B"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="38"
        />
        <circle cx="292" cy="145" r="37" fill="#F59E0B" />
        <path d="M266 142c-34-4-62 8-84 34 31-10 56-9 83 1 11-7 18-17 19-28Z" fill="#F59E0B" />
        <circle cx="303" cy="137" r="5" fill="#0F172A" />
        <path d="M155 324c43 21 94 27 147 12" fill="none" stroke="#1E293B" strokeLinecap="round" strokeWidth="10" />
        <path d="M93 405c104-27 222-27 326 0" fill="none" stroke="#F59E0B" strokeLinecap="round" strokeWidth="15" />
        <path d="M145 440c72-15 150-15 222 0" fill="none" stroke="#F8FAFC" strokeLinecap="round" strokeWidth="8" opacity=".92" />
      </svg>
      <text x="110" y="60" fill="#F8FAFC" fontFamily="Arial, sans-serif" fontSize="39" fontWeight="800" letterSpacing="1.2">
        IBIS <tspan fill="#F59E0B">FLEET</tspan>
      </text>
      <path d="M111 73h185" stroke="#D97706" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
