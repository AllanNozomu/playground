// Icon per upgrade and power-up id, of the stage buttons and locks, 32x32: round shapes, flat color, ink outline.
const drawn = (shapes) =>
  `<svg viewBox="0 0 32 32" aria-hidden="true"><g stroke="#2a1430" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${shapes}</g></svg>`;
const shine = (d) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="2"/>`;

const ICONS = {
  strength: drawn(`
    <path fill="#d9823b" d="M13.6 10h4.8l.8 17.5a3.2 3.2 0 0 1-6.4 0z"/>
    <path fill="#8fd3f5" d="M2.5 15.5C5 7 10 3 16 3s11 4 13.5 12.5C25 11.5 21 10.5 16 10.5S7 11.5 2.5 15.5z"/>
    ${shine('M8.5 8.5C11 6.5 13 6 15.5 5.9')}`),
  auto: drawn(`
    <path fill="#8fd3f5" d="M9 16h14l-5.5 12.5a1.7 1.7 0 0 1-3 0z"/>
    <path fill="none" d="M11.5 21.5l8.5-2.5M13.3 25.5l4.7-1.5"/>
    <rect fill="#ff5a4d" x="5" y="3" width="22" height="13" rx="5"/>
    ${shine('M9.5 7.5h6')}`),
  autoPower: drawn(`
    <path fill="#ffd93b" d="M18.5 2.5L6 17.5c-.6.8-.2 1.5.7 1.5H14l-2.5 9.5c-.3 1.2.8 1.6 1.5.7L26 14.2c.6-.8.2-1.7-.8-1.7h-7l2-8.8c.3-1.3-.9-2-1.7-1.2z"/>
    ${shine('M16 9l-4.5 5.5')}`),
  heavyMiner: drawn(`
    <path fill="#8fd3f5" d="M6 15.5h20L18.3 29a2.7 2.7 0 0 1-4.6 0z"/>
    <path fill="none" d="M9.5 21.3l12.5-3.3M12.3 26l7-2"/>
    <path fill="#6b7a90" d="M6.5 6.5V3.2h4.5v3.3M21 6.5V3.2h4.5v3.3"/>
    <rect fill="#ff8a3d" x="1.5" y="5.5" width="29" height="11" rx="4"/>
    <path fill="none" d="M13 13l2-4M18 13l2-4"/>
    ${shine('M5.5 9.3h4')}`),
  piracy: drawn(`
    <path fill="none" stroke-width="4.6" d="M4.500 4v25"/>
    <path fill="none" stroke="#d9823b" stroke-width="1.600" d="M4.500 4v25"/>
    <path fill="#4a3b63" d="M6 4.500c5-2.500 8.500 2 13 .8 3.500-1 6-1.800 10.500-.3v18c-4.500-1.500-7-.7-10.500.3-4.500 1.200-8-3.300-13-.8z"/>
    <path fill="none" stroke="#fff" stroke-width="2.600" d="M11.500 19.500l13-5M11.500 14.500l13 5"/>
    <path fill="#fff" stroke-width="1.600" d="M12.500 11.500a5.500 5.500 0 0 1 11 0c0 2-.8 3.200-2 3.800V18h-7v-2.700c-1.200-.6-2-1.800-2-3.800z"/>
    <path fill="#ff5a4d" stroke-width="1.600" d="M12.500 10.500a5.500 5.200 0 0 1 11 0z"/>
    <path fill="none" stroke-width="2.600" d="M16 13.300v.1M20 13.300v.1"/>`),
  value: drawn(`
    <circle fill="#ffc52e" cx="16" cy="16" r="13"/>
    <circle fill="#ffe27a" cx="16" cy="16" r="8" stroke-width="1.8"/>
    <path fill="none" d="M16 12.5v7"/>
    ${shine('M6.5 13.5C7.5 10.5 9.5 8 12 6.8')}`),
  critChance: drawn(`
    <rect fill="#6fdc5a" x="4" y="4" width="24" height="24" rx="7" transform="rotate(-8 16 16)"/>
    <g fill="#fff" stroke-width="1.6"><circle cx="10.5" cy="11.5" r="2.4"/><circle cx="16" cy="16" r="2.4"/><circle cx="21.5" cy="20.5" r="2.4"/></g>
    ${shine('M15 7.3l6-.8')}`),
  critBonus: drawn(`
    <path fill="#ff5a4d" d="M16 2l3.8 6.5 7.3-2-2 7.3L31 17.5l-6.2 3.2 1.7 7.6-7.3-2.2L16 31l-3.3-4.9-7.2 2.2 1.7-7.6L1 17.5l5.9-3.7-2-7.3 7.3 2z"/>
    <path fill="none" stroke="#fff" stroke-width="3.4" d="M16 11v7"/>
    <circle fill="#fff" stroke="none" cx="16" cy="23" r="2"/>`),
  hold: drawn(`
    <path fill="none" stroke="#ff5a4d" stroke-width="3" d="M6.5 12.5a8.5 8.5 0 1 1 16 0"/>
    <path fill="#fff" d="M12 11.5a2.5 2.5 0 0 1 5 0V18l7 1.6c2.2.5 3.3 1.9 3 4L26.3 30H13.5L7.5 23c-1.8-2.2.8-4.6 2.9-2.9l1.6 1.3z"/>
    <path fill="none" stroke-width="1.8" d="M17 18v3M21.5 19v2.6"/>`),

  launcher: drawn(`
    <path fill="#ffc52e" d="M12.5 23h7L16 30.500z"/>
    <path fill="#ff5a4d" d="M10.5 14.500L5 20v6l6-3zM21.5 14.500L27 20v6l-6-3z"/>
    <path fill="#fff" d="M16 1.500c4.5 3.5 6.5 8 6.5 13 0 3.5-1 6.5-2 8.500h-9c-1-2-2-5-2-8.5 0-5 2-9.5 6.5-13z"/>
    <circle fill="#8fd3f5" cx="16" cy="12.5" r="3.2"/>`),
  satellite: drawn(`
    <g transform="rotate(-35 16 16)"><path fill="none" d="M10 16h12"/>
    <path fill="#58bdf2" d="M1.5 11.500h8v9h-8zM22.5 11.500h8v9h-8z"/><path fill="none" stroke-width="1.6" d="M5.5 11.500v9M26.5 11.500v9"/>
    <rect fill="#ffc52e" x="11.5" y="9.5" width="9" height="13" rx="2.5"/><path fill="#fff" d="M11 26.500a5 5 0 0 1 10 0z"/></g>
    ${shine('M13.5 13.500l3-2')}`),
  terminal: drawn(`
    <path fill="#ffc52e" d="M9.5 25h4.5L11.7 30.5zM18 25h4.5L20.3 30.5z" stroke-width="1.8"/>
    <path fill="#fff" d="M9 13V9.5a7 7.5 0 0 1 14 0V13z"/>
    <path fill="#8fd3f5" d="M12 9.8a4 4 0 0 1 8 0z" stroke-width="1.8"/>
    <rect fill="#ff5a4d" x="1.5" y="12.5" width="8" height="12" rx="2"/>
    <rect fill="#6fdc5a" x="22.5" y="12.5" width="8" height="12" rx="2"/>
    <rect fill="#3f6fe0" x="7.5" y="11.5" width="17" height="14" rx="3.5"/>
    <circle fill="#ffc52e" cx="16" cy="18.5" r="4.2"/>
    ${shine('M14.8 18.3l1-1.1')}`),
  catalogue: drawn(`
    <path fill="#ff8a3d" d="M3.5 6.5q7-3 12.5 1 5.500-4 12.500-1v20q-7-2.500-12.500 1.500-5.500-4-12.500-1.500z"/>
    <path fill="#fff" d="M7 9q4-1 9 2v13q-5-2.500-9-2zM25 9q-4-1-9 2v13q5-2.500 9-2z" stroke-width="1.6"/>
    <path fill="none" d="M10 13.500l3 .8M10 17.500l3 .8M22 13.500l-3 .8M22 17.500l-3 .8" stroke-width="1.6"/>`),
  books: drawn(`
    <rect fill="#ff5a4d" x="3" y="21.500" width="25" height="7.500" rx="2.500"/>
    <rect fill="#58bdf2" x="6" y="14" width="23" height="7.500" rx="2.500"/>
    <path fill="#fff" stroke-width="1.8" d="M22 21.500h6v7.500h-6zM8 14h5.500v7.500H8z"/>
    <path fill="#ffc52e" d="M4 5.500q6-2.500 12 1 6-3.500 12-1V14q-6-2.500-12 1-6-3.500-12-1z"/>
    <path fill="none" stroke-width="1.8" d="M16 6.500V15"/>
    ${shine('M7.500 8q2.500-.5 5 .4')}`),
  school: drawn(`
    <rect fill="#ffd93b" x="5" y="14" width="22" height="15" rx="2"/>
    <path fill="#ff5a4d" d="M2.500 15.500L16 3.500l13.500 12z"/>
    <path fill="#8b5a3c" stroke-width="1.8" d="M13 29v-6a3 3 0 0 1 6 0v6z"/>
    <path fill="#8fd3f5" stroke-width="1.6" d="M7.500 19.500h3v4h-3zM21.500 19.500h3v4h-3z"/>
    <circle fill="#ffc52e" stroke-width="1.8" cx="16" cy="11" r="2.300"/>`),
  highSchool: drawn(`
    <path fill="none" d="M16 9V2"/>
    <path fill="#6fdc5a" stroke-width="1.8" d="M16 2h7.500l-2 2.250 2 2.250H16z"/>
    <rect fill="#ff8a3d" x="1.500" y="17" width="29" height="12" rx="2"/>
    <path fill="#ff5a4d" d="M9 29V14l7-6 7 6v15z"/>
    <circle fill="#fff" stroke-width="1.8" cx="16" cy="15.500" r="3.400"/>
    <path fill="none" stroke-width="1.5" d="M16 13.800v1.900h1.400"/>
    <path fill="#8b5a3c" stroke-width="1.8" d="M13.300 29v-6h5.400v6z"/>
    <path fill="#8fd3f5" stroke-width="1.6" d="M4 21h2.800v3.500H4zM25.200 21H28v3.500h-2.800z"/>`),
  university: drawn(`
    <path fill="#fff" d="M5 13h22v12H5z"/>
    <path fill="#8fd3f5" stroke-width="1.8" d="M7 13h4v12H7zM14 13h4v12h-4zM21 13h4v12h-4z"/>
    <path fill="#b06bf0" d="M2.500 13L16 3l13.500 10z"/>
    <circle fill="#ffc52e" stroke-width="1.600" cx="16" cy="9.300" r="1.900"/>
    <rect fill="#ffc52e" x="2" y="24.500" width="28" height="4.800" rx="1.800"/>`),
  laboratory: drawn(`
    <path fill="#fff" d="M12.500 4v8L4.500 25a3 3 0 0 0 2.600 4.500h17.800a3 3 0 0 0 2.600-4.500l-8-13V4z"/>
    <path fill="#6fdc5a" stroke-width="1.8" d="M9.500 18.500q3.200-1.800 6.500 0t6.500 0l4 6.500a2.500 2.500 0 0 1-2.200 3.600H7.700A2.500 2.500 0 0 1 5.500 25z"/>
    <rect fill="#ff5a4d" x="10" y="2" width="12" height="4" rx="1.800"/>
    <g fill="#fff" stroke="none"><circle cx="12.500" cy="24" r="1.900"/><circle cx="18.500" cy="22.500" r="1.300"/><circle cx="19.500" cy="26" r="1.500"/></g>`),
  pickaxe: drawn(`
    <path fill="#a9b4c4" d="M2.500 29.500q0-6 5-7 3-3 6.500 0 4.500.5 5 7z"/>
    <g transform="rotate(35 18 14)"><path fill="#8b5a3c" d="M16.200 7h3.600l.7 17.500a2.500 2.500 0 0 1-5 0z"/>
    <path fill="#ffc52e" d="M5 13.500Q8.500 3 18 3t13 10.500Q26 9 18 9T5 13.500z"/>
    ${shine('M10.500 7.700q3-2 6.500-2.100')}</g>`),
  digger: drawn(`
    <path fill="none" stroke-width="6" d="M14 17l5.500-10.500 7 7"/>
    <path fill="none" stroke="#ffc52e" stroke-width="2.400" d="M14 17l5.500-10.500 7 7"/>
    <path fill="#a9b4c4" d="M22.500 14.500h7.500v4q-1 5-7 5l1.500-4z"/>
    <path fill="#ffc52e" d="M2.500 22.500V13a3 3 0 0 1 3-3H12l4.500 6.500v6z"/>
    <path fill="#8fd3f5" stroke-width="1.8" d="M6 16.500v-3h4.500l2 3z"/>
    <rect fill="#6b7a90" x="1.500" y="22" width="18" height="7.500" rx="3.700"/>
    <path fill="none" stroke-width="3" d="M6 25.800h.01M10.500 25.800h.01M15 25.800h.01"/>`),
  soilStudy: drawn(`
    <rect fill="#8b5a3c" x="2.500" y="4" width="22" height="25" rx="4"/>
    <path fill="#d9823b" stroke-width="1.800" d="M2.500 13q5.500-2.500 11 0t11 0v7q-5.500 2.500-11 0t-11 0z"/>
    <path fill="#6fdc5a" d="M2.500 10.500V8a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4v2.500q-5.500 2.500-11 0t-11 0z"/>
    <path fill="none" stroke-width="5" d="M24 24l5 5"/>
    <circle fill="#8fd3f5" cx="19.500" cy="19" r="6.800"/>
    ${shine('M16 18.500q.6-2.300 2.700-3')}`),
  robotics: drawn(`
    <path fill="none" d="M16 9V5"/>
    <circle fill="#ff5a4d" stroke-width="1.8" cx="16" cy="4" r="2.300"/>
    <rect fill="#ffc52e" x="1.500" y="14" width="6" height="9" rx="2.500"/>
    <rect fill="#ffc52e" x="24.500" y="14" width="6" height="9" rx="2.500"/>
    <rect fill="#58bdf2" x="5" y="8.500" width="22" height="20.500" rx="6"/>
    <g fill="#fff" stroke-width="1.8"><circle cx="11.500" cy="16" r="3"/><circle cx="20.500" cy="16" r="3"/></g>
    <path fill="#fff" stroke-width="1.8" d="M10.500 22h11v3.500h-11zM14.200 22v3.500M17.800 22v3.500"/>`),
  explosives: drawn(`
    <path fill="none" d="M16 10q0-5 6-4.500"/>
    <path fill="#ffe14d" stroke-width="1.600" d="M25.500 1l1.200 2.800 3-.3-1.800 2.500 1.800 2.500-3-.3-1.200 2.800-1.200-2.800-3 .3 1.800-2.500-1.800-2.500 3 .3z"/>
    <rect fill="#ff5a4d" x="3" y="12" width="8.700" height="17.500" rx="2.500"/>
    <rect fill="#ff5a4d" x="20.300" y="12" width="8.700" height="17.500" rx="2.500"/>
    <rect fill="#ff5a4d" x="11.700" y="10" width="8.600" height="20" rx="2.500"/>
    <path fill="#6b7a90" stroke-width="1.8" d="M2.500 18.500h27v4.500h-27z"/>
    ${shine('M14.800 13.500v2')}`),
  investment: drawn(`
    <path fill="none" d="M16 17V9"/>
    <path fill="#6fdc5a" d="M16 11Q15 4 5.500 3.500 6 12 16 11zM16 9q0-6.500 9.500-7Q26 10 16 9z"/>
    <ellipse fill="#ffc52e" cx="16" cy="24.500" rx="12.500" ry="5.500"/>
    <ellipse fill="#ffc52e" cx="16" cy="20.500" rx="12.500" ry="5.500"/>
    <path fill="#8b5a3c" stroke-width="1.8" d="M10 20.500q2-4 6-4t6 4q-6 2.500-12 0z"/>`),
  dayTrade: drawn(`
    <rect fill="#fff" x="2" y="3" width="28" height="26" rx="5"/>
    <path fill="none" d="M8 10v15M16 8v15M24 5.500v13"/>
    <rect fill="#ff5a4d" stroke-width="1.8" x="5.500" y="13" width="5" height="9" rx="1.500"/>
    <rect fill="#6fdc5a" stroke-width="1.8" x="13.500" y="11.500" width="5" height="8.500" rx="1.500"/>
    <rect fill="#6fdc5a" stroke-width="1.8" x="21.500" y="8" width="5" height="8" rx="1.500"/>`),
  heavyIncome: drawn(`
    <path fill="#d9823b" d="M12 9.500Q9 5 10.500 2.500q2.500 1.500 5.500 0 3 1.500 5.500 0Q23 5 20 9.500z"/>
    <path fill="#d9823b" d="M12 9.500h8q9 6.500 9 13.500 0 6.500-6 6.500H9q-6 0-6-6.500 0-7 9-13.500z"/>
    <path fill="none" stroke="#ff5a4d" stroke-width="2.600" d="M11.500 10h9"/>
    <circle fill="#ffc52e" stroke-width="1.8" cx="16" cy="20.500" r="5"/>
    <path fill="none" d="M16 18.800v3.400"/>
    ${shine('M6.500 20q.8-3 3-5')}`),
  goldReserves: drawn(`
    <path fill="#ffc52e" d="M10.500 5h11l3 10.500h-17z"/>
    <path fill="#ffc52e" d="M4 17h9.500l3 11.500H1zM18.500 17H28l3 11.500H15.500z"/>
    <path fill="#ffe27a" stroke-width="1.6" d="M10.500 5h11l1 3.500h-13zM4 17h9.500l1 3.500H3zM18.500 17H28l1 3.500H17.500z"/>`),
  bank: drawn(`
    <path fill="#6b7a90" d="M6 26h5v4H6zM21 26h5v4h-5z"/>
    <rect fill="#3f6fe0" x="2.500" y="3" width="27" height="24.500" rx="4"/>
    <rect fill="#8fd3f5" stroke-width="1.8" x="6.500" y="7" width="19" height="16.500" rx="2.500"/>
    <path fill="none" d="M15 9.500v11.500M9.300 15.300h11.500"/>
    <circle fill="#ffc52e" stroke-width="1.8" cx="15" cy="15.300" r="3.400"/>
    <path fill="none" d="M25.500 11.500v2M25.500 17.500v2"/>`),
  projects: drawn(`
    <rect fill="#d9823b" x="4" y="5" width="24" height="25" rx="4"/>
    <rect fill="#fff" stroke-width="1.8" x="7.500" y="9" width="17" height="17.500" rx="1.800"/>
    <path fill="#ffc52e" d="M11 8V5.500q0-1 1-1h1.200a3 3 0 0 1 5.600 0H20q1 0 1 1V8z"/>
    <path fill="none" stroke-width="4.600" d="M11.500 18l3.300 3.500 6-7.500"/>
    <path fill="none" stroke="#6fdc5a" stroke-width="2.200" d="M11.500 18l3.300 3.500 6-7.500"/>`),
  lock: drawn(`
    <path fill="none" d="M10 15v-4a6 6 0 0 1 12 0v4" stroke-width="3.4"/>
    <rect fill="#ffc52e" x="6" y="14" width="20" height="15" rx="5"/>
    <path fill="none" d="M16 19.5v4" stroke-width="3"/>`),
  stats: drawn(`
    <rect fill="#fff" x="2.5" y="4" width="27" height="24" rx="5"/>
    <path fill="#58bdf2" stroke-width="1.8" d="M7 19h4.500v5H7zM13.800 16h4.500v8h-4.500zM20.500 13H25v11h-4.500z"/>
    <path fill="none" stroke-width="5" d="M7 14.500l6-3 4.500 1L25 7.500"/>
    <path fill="none" stroke="#ff5a4d" stroke-width="2.4" d="M7 14.500l6-3 4.500 1L25 7.500"/>`),
  map: drawn(`
    <circle fill="#b06bf0" cx="16" cy="16" r="9.5"/>
    <path fill="none" stroke="#2a1430" stroke-width="6" d="M7.5 19.500C3 23 1.5 25.5 2.5 26.500c2 2 9-1.5 15.5-7S30 7.5 28.5 5.500c-1-1.2-3.5-.3-6.5 1.5"/>
    <path fill="none" stroke="#ffc52e" stroke-width="2.4" d="M7.5 19.500C3 23 1.5 25.5 2.5 26.500c2 2 9-1.5 15.5-7S30 7.5 28.5 5.500c-1-1.2-3.5-.3-6.5 1.5"/>
    ${shine('M10.5 13.500c.8-1.8 2-3 3.8-3.6')}`),

  // Power-ups
  superStrike: drawn(`
    <path fill="#ffc52e" d="M9 14.500l2.300 5.700 6.200-1.700-3.500 5 4 4.500-6.200-.5-2 4-2.600-4.700-5.700 1.200 3.500-4.700-3.500-4.300 5.700.5z"/>
    <path fill="#8fd3f5" d="M10 22l2-7L24 3h5v5L17 20z"/>
    <path fill="none" stroke-width="5.500" d="M13 13l6 6"/>
    <path fill="none" stroke="#b06bf0" stroke-width="2.400" d="M13 13l6 6"/>
    ${shine('M19.500 10l5-5')}`),
  superEnergy: drawn(`
    <path fill="#b06bf0" d="M13.2 2.5h5.6l.7 4 2.6 1.1 3.3-2.4 4 4-2.4 3.3 1.1 2.6 4 .7v5.6l-4 .7-1.1 2.6 2.4 3.3-4 4-3.3-2.4-2.6 1.1-.7 1h-5.6l-.7-1-2.6-1.1-3.3 2.4-4-4 2.4-3.3-1.1-2.6-2-.7v-5.6l2-.7 1.1-2.6-2.4-3.3 4-4 3.3 2.4 2.6-1.1z"/>
    <path fill="#ffe14d" stroke-width="1.8" d="M18.5 7.5l-8 11h5L13.500 26l8.500-11h-5z"/>`),
  superPower: drawn(`
    <path fill="#ffc52e" d="M9 23h14v6.5H9z"/>
    <path fill="#ff5a4d" d="M5 10.5a3 3 0 0 1 6 0V8a3 3 0 0 1 6 0v.5a3 3 0 0 1 6 0V11a2.750 2.750 0 0 1 5.500 0v7c0 4-3 6.500-6 6.500H10C7 24.500 5 22 5 19z"/>
    <path fill="none" stroke-width="1.8" d="M11 10.500V15M17 8.500V15M23 11v4M5.500 17.500h11a2.500 2.500 0 0 1 0 5H13"/>
    ${shine('M8 10v3')}`),
  bullseye: drawn(`
    <circle fill="#ff5a4d" cx="14" cy="18" r="12"/>
    <circle fill="#fff" stroke="none" cx="14" cy="18" r="8.2"/>
    <circle fill="#ff5a4d" stroke="none" cx="14" cy="18" r="4.4"/>
    <path fill="none" d="M14 18L25 7"/>
    <path fill="#ffc52e" stroke-width="1.8" d="M21 11V6.500L25.500 2l1 3.500 3.500 1L25.500 11z"/>
    ${shine('M5 16.500c.6-2.600 2-4.500 4-5.700')}`),
  superTrade: drawn(`
    <circle fill="#ffc52e" cx="12.5" cy="19" r="10.5"/>
    <circle fill="#ffe14d" stroke-width="1.8" cx="12.5" cy="19" r="6"/>
    ${shine('M5.500 17.500c.5-2 1.500-3.300 3-4.300')}
    <path fill="#6fdc5a" d="M23 3l7 8h-3.700v13h-6.600V11H16z"/>`),

  // The upgrade of a power-up
  boost: drawn(`
    <path fill="#6fdc5a" d="M16 3l12 12.5h-6.5V27a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2V15.5H4z"/>
    ${shine('M14.5 14v7')}`),
};

const FALLBACK = drawn('<circle fill="#d9c9b8" cx="16" cy="16" r="12"/>');
export const icon = (id) => ICONS[id] ?? FALLBACK;
