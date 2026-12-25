// Shared with Pages Functions. Public settings ONLY. Sizes use 4480 × 1760 wall pixels.
export const theme = {
  background: '#282360', ink: '#1A1532',
  palette: ['#F1F8EC','#F05A3F','#F4C2DA','#F16DA3','#D4217D','#E6D25E',
    '#D8B347','#65BC4A','#26B35B','#9ED2F0','#8C4A9E'],
  body: 'Lexend, Armenian, Cyrillic, sans-serif',
  display: 'Unbounded, Armenian, Cyrillic, sans-serif',
  lettering: 'Lexend, Armenian, Cyrillic, sans-serif',
  logo: '/assets/decorations/07-hosq-logo.png', // '' to remove
};
export const editor = {
  limit: 100, weights: [5, 12, 24], eraser: 42, maxStrokes: 180, maxPoints: 6000,
  maxBytes: 192 * 1024, resetMs: 20000, // 0 keeps the success screen
};
export const syncMs = 1000;
export const wall = {
  width: 4480, height: 1760, minSize: 48, maxSize: 960,
  motion: 1, featureMs: 5000, settleMs: 1450, replayMs: 2400, idleMs: 25000,
  qr: { size: 294, right: 72, bottom: 74, destination: '' }, // blank → current origin + /wish
  decorations: [
    // Normalized centres, width, radians/second, drift speed and amplitude in wall pixels
    { file:'01-hosq-symbol.png', name:'hosq symbol', x:.565, y:.835, size:430, spin:0, drift:.48, amplitude:22, opacity:1, animate:true },
    { file:'02-rainbow.png', name:'Rainbow', x:.895, y:.17, size:380, spin:0, drift:.3, amplitude:30, opacity:1, animate:true },
    { file:'03-rosette.png', name:'Rosette', x:.091, y:.745, size:302, spin:-.075, drift:.56, amplitude:17, opacity:1, animate:true },
    { file:'04-colour-wheel.png', name:'Colour wheel', x:.39, y:.12, size:206, spin:.06, drift:.6, amplitude:16, opacity:1, animate:true },
    { file:'05-tanits-toon.png', name:'Տանից տուն', x:.19, y:.34, size:540, spin:0, drift:.36, amplitude:28, opacity:1, animate:true },
    { file:'06-eight-point-star.png', name:'Eight-point star', x:.695, y:.20, size:234, spin:-.1, drift:.5, amplitude:23, opacity:1, animate:true },
    { file:'08-will-we-ever-stop.png', name:'Will we ever stop?', x:.788, y:.67, size:590, spin:0, drift:.39, amplitude:25, opacity:1, animate:true },
  ],
};
export const artwork = [
  ...wall.decorations.map(({file,name})=>({key:file,name,src:'/assets/decorations/'+file})),
  ...(theme.logo ? [{key:'logo',name:'hosq',src:theme.logo}] : []),
];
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
  admin:'Управление стеной', logout:'Выйти',
  team:'Для команды', teamDemo:'Демо', teamWall:'Стена', teamAdmin:'Управление',
  twoDisplays:'Два монитора',
  privateOnly:'Откройте управление из закрытого файла команды на вашем Mac.',
  privateHelp:'Гости не видят эту страницу. Используйте файл «Wall of Wishes — команда.html» рядом с папкой проекта (создаётся командой npm run setup).',
  teamSetup:'Сначала в папке проекта выполните npm run setup, затем перезапустите npm run dev.',
  validUntil:'Доступ до',
  signedOut:'Вы вышли. Снова откройте «Управление» из файла команды.',
  teamBusy:'Слишком много попыток. Повторите через минуту.',
  selectWish:'Пожелания публикуются автоматически. Нажмите на рисунок или текст, чтобы убрать его со стены.',
  zoom:'Масштаб', remove:'Убрать со стены', cancel:'Отмена', undoHide:'Вернуть на стену',
  removed:'Убрано со стены', hiddenArt:'Скрытое оформление', archive:'Архив пожеланий',
  confirm:'Убрать со стены?', retained:'Можно вернуть в любой момент. Архив останется без изменений.',
  cookieError:'Вход не сохранился. Откройте HTTPS-сайт в обычном браузере с разрешёнными cookie. Локально используйте Chrome на 127.0.0.1.',
  schema:'Проверьте привязку DB и схему D1: settings, wishes, throttle и три триггера.',
  apiUnavailable:'Сервер не вернул JSON. Проверьте, что на Cloudflare Pages загружена папка functions и доступен /api/admin.',
  retry:'Повторить', network:'Связь со стеной потеряна. Повторяем подключение…',
  expired:'Доступ закончился. Снова откройте «Управление» из файла команды.', adminCount:'пожеланий',
  hide:'Убрать', restore:'Вернуть', pause:'Приостановить приём', resume:'Возобновить приём',
  paused:'Пауза', open:'В эфире', pending:'Подключение…',
  all:'Все', visible:'На стене', hidden:'Убраны', drawings:'Рисунки', text:'Текст',
  search:'Текст или номер пожелания', more:'Показать ещё', none:'Пожеланий не найдено.',
  json:'Все пожелания · JSON', csv:'Текст · CSV', wallPng:'Стена · PNG', clean:'Без логотипа, названия и QR',
  error:'That didn’t work. Please try again.', demo:'Offline rehearsal', incoming:'Add one', burst:'Add 12',
  count:'Wishes', tools:'Controls', offline:'Offline ready', loading:'Preparing offline demo…',
  full:'Fullscreen', rehearsal:'Demo', screen:'Wall', close:'Close', svg:'SVG', png:'PNG',
  split: {
    title:'Два монитора', left:'Левый экран', right:'Правый экран',
    open:'Открыть правую половину', auto:'Разместить автоматически',
    position:'Оставьте это окно слева. Перетащите второе окно на правый монитор.',
    fullscreen:'Нажмите F в каждом окне для полного экрана. Esc — выйти.',
    demo:'H в левом окне показывает и скрывает управление демо.',
    permission:'Для автоматического размещения браузер запросит доступ к расположению экранов.',
    blocked:'Второе окно не открылось. Разрешите всплывающее окно для этого сайта и повторите.',
    closed:'Правое окно закрыто. Его можно открыть снова без перезагрузки.',
    single:'Показать на одном экране',
  },
};
