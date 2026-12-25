// Shared with Pages Functions. Public settings ONLY. Sizes use 4480 × 1760 wall pixels.
export const theme = {
  background: '#282360', ink: '#1A1532',
  palette: ['#F1F8EC','#F05A3F','#F4C2DA','#F16DA3','#D4217D','#E6D25E',
    '#D8B347','#65BC4A','#26B35B','#9ED2F0','#8C4A9E'],
  body: 'Lexend, Armenian, Cyrillic, sans-serif',
  display: 'Unbounded, Armenian, Cyrillic, sans-serif',
  lettering: 'Lexend, Armenian, Cyrillic, sans-serif',
  logo: '/assets/logos/hosq.png', // '' to remove
};
export const editor = {
  limit: 100, weights: [5, 12, 24], eraser: 42, maxStrokes: 180, maxPoints: 6000,
  maxBytes: 192 * 1024, resetMs: 20000, // 0 keeps the success screen
};
export const syncMs = 2000;
export const wall = {
  width: 4480, height: 1760, minSize: 48, maxSize: 960,
  motion: 1, featureMs: 5000, settleMs: 1450, replayMs: 2400, idleMs: 25000,
  qr: { size: 294, right: 72, bottom: 74, destination: '' }, // blank → current origin + /wish
  decorations: [
    // Normalized centres, width, radians/second, drift speed and amplitude in wall pixels
    { file:'star.svg', x:.068, y:.77, size:210, spin:.09, drift:.48, amplitude:22, opacity:1, animate:true },
    { file:'rainbow.svg', x:.895, y:.17, size:360, spin:0, drift:.3, amplitude:30, opacity:1, animate:true },
    { file:'ornament.svg', x:.59, y:.89, size:198, spin:-.075, drift:.56, amplitude:17, opacity:1, animate:true },
    { file:'ornament.svg', x:.39, y:.12, size:146, spin:.06, drift:.6, amplitude:16, opacity:.94, animate:true },
    { file:'star.svg', x:.746, y:.42, size:100, spin:-.1, drift:.5, amplitude:23, opacity:1, animate:true },
  ],
};
export const copy = {
  title:'WALL OF WISHES', event:'TANITS TOON', call:'MAKE A WISH', invitation:'Երազանք պահիր',
  hint:'Write it, draw it, or do both.', notice:'Your wish will be displayed publicly and archived. Please leave out personal details.',
  send:'SEND MY WISH', sending:'SENDING…', success:'Your wish is on its way!',
  look:'Look at the big screen.', again:'MAKE ANOTHER WISH', draw:'Draw', write:'Write',
  placeholder:'Your wish…', color:'Ink', textColor:'Text colour', width:'Brush size',
  undo:'Undo', redo:'Redo', clear:'Clear', erase:'Eraser', preview:'Preview',
  empty:'Draw something or add text first.', limit:'Drawing limit reached. Undo or clear to continue.',
  failed:'Not confirmed. Your wish is still here — try sending again.',
  closed:'Submissions are paused. Your wish is still here.', busy:'Too many requests. Try again in a minute.',
  invalid:'Please check your text or drawing and try again.', saved:'Draft restored.',
  admin:'Moderation', password:'Admin password', login:'Sign in', logout:'Sign out',
  denied:'Sign-in failed. Check the password or try again later.', expired:'Please sign in again.',
  hide:'Hide', restore:'Restore', pause:'Pause submissions', resume:'Resume submissions',
  paused:'Paused', open:'Live', reconnect:'Reconnecting…', pending:'Connecting…',
  all:'All', visible:'Visible', hidden:'Hidden', drawings:'Drawings', text:'Text',
  search:'Search wishes or ID', more:'Show more', none:'No matching wishes.',
  json:'All wishes · JSON', csv:'Text · CSV', wallPng:'Wall · PNG', clean:'Without logo, title and QR',
  error:'That didn’t work. Please try again.', demo:'Offline rehearsal', incoming:'Add one', burst:'Add 12',
  count:'Wishes', tools:'Controls', offline:'Offline ready', loading:'Preparing offline demo…',
  full:'Fullscreen', rehearsal:'Demo', screen:'Wall', close:'Close', svg:'SVG', png:'PNG',
};
