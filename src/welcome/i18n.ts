import type { City } from '../cities/cityRegistry';

export type Locale = 'zh-TW' | 'en' | 'ja' | 'ko';

export const SUPPORTED_LOCALES: readonly Locale[] = ['zh-TW', 'en', 'ja', 'ko'] as const;

export const LOCALE_LABELS: Record<Locale, { short: string; native: string }> = {
  'zh-TW': { short: '繁中', native: '繁體中文' },
  en: { short: 'EN', native: 'English' },
  ja: { short: '日本語', native: '日本語' },
  ko: { short: '한국어', native: '한국어' },
};

export interface WelcomeCityMeta {
  id: City;
  zhName: string;
  names: Record<Locale, string>;
  note: Record<Locale, string>;
  accent: string;
}

/**
 * Static city metadata for the lightweight /welcome/ entry so it doesn't pull
 * in all city data adapters. Verified against cityRegistry in i18n.test.ts.
 */
export const WELCOME_CITIES: readonly WelcomeCityMeta[] = [
  {
    id: 'taipei',
    zhName: '台北市',
    names: {
      'zh-TW': '台北市',
      en: 'Taipei City',
      ja: '台北市',
      ko: '타이베이시',
    },
    note: {
      'zh-TW': '需使用專用垃圾袋・週三週日停收',
      en: 'Official bags required · Off Wed & Sun',
      ja: '指定ゴミ袋が必要・水日お休み',
      ko: '전용 종량제 봉투 필수 · 수/일 휴무',
    },
    accent: 'amber',
  },
  {
    id: 'new-taipei',
    zhName: '新北市',
    names: {
      'zh-TW': '新北市',
      en: 'New Taipei City',
      ja: '新北市',
      ko: '신베이시',
    },
    note: {
      'zh-TW': '需使用專用垃圾袋・各站收運日不同',
      en: 'Official bags required · Per-stop days',
      ja: '指定ゴミ袋が必要・停留所ごとに曜日別',
      ko: '전용 종량제 봉투 필수 · 정류장별 요일 다름',
    },
    accent: 'sky',
  },
  {
    id: 'taichung',
    zhName: '台中市',
    names: {
      'zh-TW': '台中市',
      en: 'Taichung City',
      ja: '台中市',
      ko: '타이중시',
    },
    note: {
      'zh-TW': '一般袋即可・含定時定點清運資訊',
      en: 'Regular bags OK · Fixed & route stops',
      ja: '一般袋OK・定点回収も収録',
      ko: '일반 봉투 가능 · 지정 시간·장소 수거 포함',
    },
    accent: 'emerald',
  },
  {
    id: 'kaohsiung',
    zhName: '高雄市',
    names: {
      'zh-TW': '高雄市',
      en: 'Kaohsiung City',
      ja: '高雄市',
      ko: '가오슝시',
    },
    note: {
      'zh-TW': '一般袋即可・週三週日停收',
      en: 'Regular bags OK · Off Wed & Sun',
      ja: '一般袋OK・水日お休み',
      ko: '일반 봉투 가능 · 수/일 휴무',
    },
    accent: 'orange',
  },
  {
    id: 'changhua',
    zhName: '彰化縣',
    names: {
      'zh-TW': '彰化縣',
      en: 'Changhua County',
      ja: '彰化県',
      ko: '장화현',
    },
    note: {
      'zh-TW': '一般袋即可・各鄉鎮收運日依路線顯示',
      en: 'Regular bags OK · Per-township schedules',
      ja: '一般袋OK・エリアごとの曜日に対応',
      ko: '일반 봉투 가능 · 읍면별 요일 표시',
    },
    accent: 'teal',
  },
  {
    id: 'yunlin',
    zhName: '雲林縣',
    names: {
      'zh-TW': '雲林縣',
      en: 'Yunlin County',
      ja: '雲林県',
      ko: '윈린현',
    },
    note: {
      'zh-TW': '一般袋即可・各鄉鎮收運日依路線顯示',
      en: 'Regular bags OK · Per-township schedules',
      ja: '一般袋OK・エリアごとの曜日に対応',
      ko: '일반 봉투 가능 · 읍면별 요일 표시',
    },
    accent: 'indigo',
  },
] as const;

export interface WelcomeCopy {
  meta: {
    title: string;
    description: string;
  };
  skipToContent: string;
  nav: {
    brand: string;
    openMap: string;
    langLabel: string;
    toggleThemeLight: string;
    toggleThemeDark: string;
  };
  hero: {
    badge: string;
    titleLine1: string;
    titleLine2: string;
    subtitle: string;
    ctaPrimary: string;
    ctaSecondary: string;
    sceneAriaLabel: string;
    game: {
      prompt: string;
      tossButton: string;
      scoreLabel: (count: number) => string;
      ranks: {
        idle: string;
        first: string;
        good: string;
        great: string;
        master: string;
      };
      hitFeedback: readonly string[];
      ariaAnnouncement: (count: number, feedback: string) => string;
    };
  };
  story: {
    eyebrow: string;
    title: string;
    paragraphs: readonly [string, string];
    quote: string;
    nightBadge: string;
    quoteCaption: string;
    creditPrefix: string;
    creditAuthorHandle: string;
    creditMiddle: string;
    creditComicTitle: string;
    creditSuffix: string;
    creditAriaPost: string;
    creditAriaAuthor: string;
  };
  howItWorks: {
    eyebrow: string;
    title: string;
    subtitle: string;
    stopBadge: (n: number) => string;
    steps: readonly [
      { title: string; body: string; tag: string },
      { title: string; body: string; tag: string },
      { title: string; body: string; tag: string },
    ];
  };
  cities: {
    eyebrow: string;
    title: string;
    subtitle: string;
    scheduleCta: string;
    mapCta: string;
  };
  tips: {
    eyebrow: string;
    title: string;
    subtitle: string;
    items: ReadonlyArray<{
      badge: string;
      title: string;
      body: string;
    }>;
  };
  finalCta: {
    title: string;
    body: string;
    button: string;
  };
  footer: {
    navLabel: string;
    openMap: string;
    llms: string;
    mcp: string;
    github: string;
    disclaimer: string;
  };
}

export const COPY: Record<Locale, WelcomeCopy> = {
  'zh-TW': {
    meta: {
      title: '追垃圾車攻略｜台灣垃圾車地圖',
      description:
        '傍晚聽見〈給愛麗絲〉或〈少女的祈禱〉，台灣街頭最道地的日常遊戲開局！用垃圾車地圖快速找到台北、新北、台中、高雄、彰化、雲林的停靠站與到站時間。',
    },
    skipToContent: '跳至主要內容',
    nav: {
      brand: '垃圾車地圖',
      openMap: '開啟地圖',
      langLabel: '選擇語言',
      toggleThemeLight: '切換為亮色模式',
      toggleThemeDark: '切換為深色模式',
    },
    hero: {
      badge: '台灣限定街頭音樂小遊戲',
      titleLine1: '聽見音樂，',
      titleLine2: '準備出門追垃圾車！',
      subtitle:
        '〈給愛麗絲〉和〈少女的祈禱〉響遍巷口，左鄰右舍拎著垃圾袋準時報到。別再靠運氣碰車了——打開地圖，哪裡停、幾點到，一眼破關。',
      ctaPrimary: '立即開啟垃圾車地圖',
      ctaSecondary: '看看怎麼玩',
      sceneAriaLabel:
        '插畫：傍晚台灣巷弄裡，黃色垃圾車播放音符前行，後方跟著資源回收車，路旁鄰居提著垃圾袋，後方還有一台夜間機車載著乘客追著垃圾車',
      game: {
        prompt: '先來暖身：把垃圾袋精準丟進後車斗！',
        tossButton: '丟出垃圾袋！',
        scoreLabel: (n) => `已投進 ${n} 袋`,
        ranks: {
          idle: '點按鈕或點擊畫面試試手感',
          first: '漂亮進球！順利趕上今天這班車',
          good: '巷口神射手，鄰居都在幫你拍手',
          great: '夜市套圈圈等級的拋物線！',
          master: '傳說級追車大師，今晚直接滿分破關',
        },
        hitFeedback: ['進球！', '準喔！', '漂亮！', '趕上了！'],
        ariaAnnouncement: (count, feedback) => `${feedback} 目前已投進 ${count} 袋。`,
      },
    },
    story: {
      eyebrow: '為什麼追垃圾車像一場遊戲？',
      title: '等車太被動了，我要自己去找垃圾車！',
      paragraphs: [
        '在許多台灣人習以為常的傍晚時光，外國朋友眼裡卻藏著最神奇的風景：經典鋼琴曲在街頭響起，大家穿著拖鞋從家門衝出來，抓準時機把垃圾袋優雅拋進黃色車斗——簡直像每天定時開局的真人實境小遊戲。',
        '有位嫁來台灣的韓國人把「親手丟垃圾進垃圾車」列進台灣願望清單，結果高雄住家大樓竟然有垃圾集中室，完全沒機會遇見垃圾車。於是晚上十點，她決定請老公發動機車出門追車——我們做這張地圖，就是想讓每個想追車的人，都能一鍵找到下一班。',
      ],
      quote: '「等垃圾車太被動了，我要自己去找垃圾車！」',
      nightBadge: '22:00 · 高雄',
      quoteCaption: '— 晚上十點的高雄街頭，最熱血的在地體驗宣言',
      creditPrefix: '靈感來自 ',
      creditAuthorHandle: '@yun_san1208',
      creditMiddle: ' 的 Instagram 漫畫 ',
      creditComicTitle: '〈韓國人的台灣願望清單：投擲垃圾〉',
      creditSuffix: '，謝謝她把台灣日常畫得這麼可愛。',
      creditAriaPost: '在 Instagram 查看 @yun_san1208 的原作漫畫貼文',
      creditAriaAuthor: '前往 @yun_san1208 的 Instagram 主頁',
    },
    howItWorks: {
      eyebrow: '三步驟破關攻略',
      title: '跟著這張地圖，輕鬆追到下一班',
      subtitle: '往下滑動，看小黃垃圾車一路開過三個站點。',
      stopBadge: (n) => `第 ${n} 站`,
      steps: [
        {
          tag: 'STEP 01 · 鎖定站點',
          title: '在地圖上找到最近的停靠點',
          body: '開啟定位或直接搜尋路名、里別與行政區，附近的清運停靠點和路線立刻現形。',
        },
        {
          tag: 'STEP 02 · 掌握時間',
          title: '查看預計到站時間與收運日',
          body: '一眼分辨「現在收運中」、「即將抵達」或今天停收的站點，不怕撲空。',
        },
        {
          tag: 'STEP 03 · 拎袋出擊',
          title: '提早幾分鐘到巷口，聽音辨位',
          body: '垃圾袋分類綁好，聽見遠方傳來熟悉旋律，從容走下樓完成今日任務！',
        },
      ],
    },
    cities: {
      eyebrow: '收錄縣市',
      title: '目前支援台灣六大縣市',
      subtitle: '涵蓋超過 8 萬個官方公開停靠時段，每週自動同步。也可以直接瀏覽免開地圖的靜態時刻表。',
      scheduleCta: '查看時刻表',
      mapCta: '在地圖上探索全部站點',
    },
    tips: {
      eyebrow: '新手追車指南',
      title: '第一次倒垃圾？記住這 5 個小撇步',
      subtitle: '無論剛搬來台灣還是來長住旅行，照著做就能像在地人一樣順手。',
      items: [
        {
          badge: '分類',
          title: '出門前先把三類分好',
          body: '一般垃圾、資源回收（紙類、寶特瓶、金屬等）和廚餘分開打包，到車邊才不會手忙腳亂。廚餘要倒進廚餘桶，塑膠袋別跟著丟進去。',
        },
        {
          badge: '專用袋',
          title: '雙北記得買政府專用垃圾袋',
          body: '台北市與新北市規定一般垃圾必須裝在專用垃圾袋裡（超商、超市都買得到）；台中、高雄、彰化、雲林使用一般袋即可。',
        },
        {
          badge: '雙車編隊',
          title: '黃車收垃圾，白綠車收回收',
          body: '黃色壓縮車主要收一般垃圾，車尾通常掛有廚餘桶；資源回收車多半緊跟在後面（或於指定星期出動）。',
        },
        {
          badge: '休假日',
          title: '留意停收日，最常見是週三與週日',
          body: '台北、高雄等多數地區週三與週日停收，新北、台中等地則依各站排程不同——先看地圖最準。',
        },
        {
          badge: '小技巧',
          title: '提早 5 分鐘到路口等音樂',
          body: '路況與清運量會讓實際到站時間微調幾分鐘，提早站定位還能順便欣賞台灣傍晚的街頭日常。',
        },
      ],
    },
    finalCta: {
      title: '今晚的垃圾車，準備好要追了嗎？',
      body: '不用下載 App、打開就能查，還能把常用站點加入收藏，離線也能看。',
      button: '開啟垃圾車地圖',
    },
    footer: {
      navLabel: '頁尾連結',
      openMap: '互動地圖',
      llms: 'AI 網站指南 (llms.txt)',
      mcp: 'MCP 伺服器',
      github: 'GitHub 原始碼',
      disclaimer: '站點與時刻資料整理自各縣市政府與環境部公開資料，實際清運請以當地清潔隊公告為準。',
    },
  },

  en: {
    meta: {
      title: 'Chase the Musical Garbage Truck | Taiwan Garbage Truck Map',
      description:
        'When Für Elise echoes down the lane, Taiwan runs outside with trash bags. Discover the street ritual and track stops & arrival times across 6 Taiwanese cities and counties.',
    },
    skipToContent: 'Skip to main content',
    nav: {
      brand: 'Taiwan Trash Map',
      openMap: 'Open Map',
      langLabel: 'Choose language',
      toggleThemeLight: 'Switch to light mode',
      toggleThemeDark: 'Switch to dark mode',
    },
    hero: {
      badge: 'Taiwan’s Nightly Musical Mini-Game',
      titleLine1: 'Hear the Melody?',
      titleLine2: 'Time to Chase the Truck!',
      subtitle:
        'Every evening, bright yellow trucks play Für Elise and A Maiden’s Prayer while whole neighborhoods dash out with tied bags. Stop guessing—use the map to win the nightly quest.',
      ctaPrimary: 'Open the Map',
      ctaSecondary: 'See how it works',
      sceneAriaLabel:
        'Illustration of a Taiwanese evening street with a yellow musical garbage truck, a white-and-teal recycling truck behind it, neighbors carrying trash bags, and a nighttime scooter rider chasing the truck',
      game: {
        prompt: 'Warm up your aim: toss a bag straight into the hopper!',
        tossButton: 'Toss the Bag!',
        scoreLabel: (n) => `${n} ${n === 1 ? 'bag' : 'bags'} scored`,
        ranks: {
          idle: 'Tap the button or the street scene to try a toss',
          first: 'Swish! Right into the compactor before it rolls on',
          good: 'Certified alley sharpshooter—the neighbors approve',
          great: 'Night-market ring-toss precision!',
          master: 'Grandmaster Truck Chaser. Official local status unlocked.',
        },
        hitFeedback: ['Swish!', 'Nice arc!', 'Bullseye!', 'Made it!'],
        ariaAnnouncement: (count, feedback) => `${feedback} Total bags scored: ${count}.`,
      },
    },
    story: {
      eyebrow: 'Why It Feels Like a Video Game',
      title: 'Waiting is too passive—let’s hunt down the truck!',
      paragraphs: [
        'In Taiwanese dramas—and real life—classical piano tunes drift down narrow lanes at dusk, and suddenly everyone bursts outside in flip-flops to toss their bags straight into a rolling yellow truck. For newcomers, it feels like a timed arcade mini-game and the most authentic local ritual in Taiwan.',
        'One Korean expat put “throwing trash into the truck” on her Taiwan bucket list—only to move into a Kaohsiung apartment with a central garbage room and miss out completely. At 10 p.m., she told her husband to fire up the scooter so they could hunt down a truck themselves. This map gives anyone that same superpower.',
      ],
      quote: '“Waiting for the truck is too passive. I’ll go find the garbage truck myself!”',
      nightBadge: '10 p.m. · Kaohsiung',
      quoteCaption: '— The 10 p.m. scooter-chase spirit that inspired this page',
      creditPrefix: 'Inspired by ',
      creditAuthorHandle: '@yun_san1208',
      creditMiddle: '’s Instagram comic ',
      creditComicTitle: '“A Korean’s Taiwan Wish List: Throwing Away Trash”',
      creditSuffix: ' — thank you for capturing Taiwan’s evening magic.',
      creditAriaPost: 'View the original comic post by @yun_san1208 on Instagram',
      creditAriaAuthor: 'Visit @yun_san1208 on Instagram',
    },
    howItWorks: {
      eyebrow: 'How to Win the Game',
      title: 'Three moves to catch your next truck',
      subtitle: 'Scroll down and watch the yellow convoy cruise past every checkpoint.',
      stopBadge: (n) => `Stop ${n}`,
      steps: [
        {
          tag: 'STEP 01 · SPOT YOUR STOP',
          title: 'Find the nearest stop on the map',
          body: 'Use GPS or search by road, district, or neighborhood to reveal every official pickup point nearby.',
        },
        {
          tag: 'STEP 02 · TIME THE RUN',
          title: 'Check arrival windows & service days',
          body: 'Filter for trucks active right now or arriving within 30 minutes—and spot days off before you head out.',
        },
        {
          tag: 'STEP 03 · DASH & TOSS',
          title: 'Step out early and listen for the tune',
          body: 'Bring your sorted bags to the curb a few minutes ahead, hear the melody swell, and toss like a local.',
        },
      ],
    },
    cities: {
      eyebrow: 'Coverage',
      title: 'Six Taiwanese Cities & Counties Covered',
      subtitle: 'Over 80,000 official stop times synced weekly from open government data—plus lightweight static timetables for every district.',
      scheduleCta: 'Timetable',
      mapCta: 'Explore All Stops on the Map',
    },
    tips: {
      eyebrow: 'First-Timer’s Field Guide',
      title: '5 Quick Rules Before Your First Toss',
      subtitle: 'Simple etiquette so your debut street-corner drop-off goes off without a hitch.',
      items: [
        {
          badge: 'Sort First',
          title: 'Split trash, recycling & food scraps',
          body: 'Keep general trash, clean recyclables (plastics, paper, cans), and food scraps separate before stepping outside. Pour food scraps into the bin on the truck—the plastic bag stays with you.',
        },
        {
          badge: 'Official Bags',
          title: 'Taipei & New Taipei require official bags',
          body: 'Grab pay-as-you-throw municipal bags at any 7-Eleven, FamilyMart, or supermarket. Taichung, Kaohsiung, Changhua & Yunlin accept regular bags.',
        },
        {
          badge: 'Two Trucks',
          title: 'Yellow takes trash; white/green takes recycling',
          body: 'Toss general trash into the yellow compactor (food-scrap bins hang at its rear). The recycling truck usually follows right behind or on scheduled days.',
        },
        {
          badge: 'Days Off',
          title: 'Watch for rest days (often Wed & Sun)',
          body: 'Many areas—including Taipei and Kaohsiung—pause collection on Wednesdays and Sundays. Check your stop’s weekday schedule on the map first.',
        },
        {
          badge: 'Timing',
          title: 'Arrive 5 minutes early',
          body: 'Evening traffic can shift arrival times by a few minutes. Getting to the corner early lets you hear the melody approach down the street.',
        },
      ],
    },
    finalCta: {
      title: 'Ready to catch tonight’s truck?',
      body: 'No app store needed—open the map in your browser, star your favorite stops, and check schedules even offline.',
      button: 'Launch the Garbage Truck Map',
    },
    footer: {
      navLabel: 'Footer links',
      openMap: 'Interactive Map',
      llms: 'AI Guide (llms.txt)',
      mcp: 'MCP Server',
      github: 'GitHub',
      disclaimer:
        'Schedules are compiled from city government and Ministry of Environment open data. Actual arrival times may vary with traffic.',
    },
  },

  ja: {
    meta: {
      title: 'ゴミ収集車を追いかけろ｜台湾ゴミ収集車マップ',
      description:
        '夕方、路地に「エリーゼのために」が流れたら台湾名物ゴミ出しタイム！台北・新北・台中・高雄・彰化・雲林の停留所と到着時刻をマップでかんたん検索。',
    },
    skipToContent: 'メインコンテンツへスキップ',
    nav: {
      brand: '台湾ゴミ収集車マップ',
      openMap: 'マップを開く',
      langLabel: '言語を選択',
      toggleThemeLight: 'ライトモードに切替',
      toggleThemeDark: 'ダークモードに切替',
    },
    hero: {
      badge: '台湾名物・街角ミュージック体験',
      titleLine1: 'メロディが聞こえたら、',
      titleLine2: 'ゴミ収集車を追いかけよう！',
      subtitle:
        '「エリーゼのために」や「乙女の祈り」が響くと、ご近所さんが一斉にゴミ袋を持って飛び出す台湾の夕方。まるでミニゲームのようなローカル体験を、このマップで攻略しよう。',
      ctaPrimary: 'ゴミ収集車マップを開く',
      ctaSecondary: '使い方を見る',
      sceneAriaLabel:
        '夕暮れの台湾の路地を、音符を響かせながら走る黄色いゴミ収集車と後ろに続くリサイクル車、ゴミ袋を持つ住民、夜にスクーターで追いかける人のイラスト',
      game: {
        prompt: 'まずは肩ならし！黄色い荷台へゴミ袋を投げ入れよう',
        tossButton: 'ゴミ袋を投げる！',
        scoreLabel: (n) => `命中 ${n} 袋`,
        ranks: {
          idle: 'ボタンかイラストをタップして投げてみよう',
          first: 'ナイスイン！今夜の便にバッチリ間に合った！',
          good: '路地裏のコントロール職人、ご近所さんも拍手',
          great: '夜市の輪投げ並みの美しい放物線！',
          master: '伝説のゴミ収集車ハンター！もう立派な台湾ローカル',
        },
        hitFeedback: ['ナイス！', '入った！', '完璧！', 'セーフ！'],
        ariaAnnouncement: (count, feedback) => `${feedback} 合計 ${count} 袋入りました。`,
      },
    },
    story: {
      eyebrow: 'なぜゴミ出しがゲームみたいに楽しいの？',
      title: '「待つのは受け身すぎる、自分から探しに行こう！」',
      paragraphs: [
        '台湾ドラマでクラシック音楽に合わせて住民がゴミ袋を手に駆け出すシーン、どこかゲームっぽくてワクワクしませんか？決まった時間に路地へ出て、黄色い収集車へ袋をポンッと投げ入れるのは、台湾ならではのディープな日常体験です。',
        '「台湾で絶対にゴミ収集車にゴミを投げてみたい！」とウィッシュリストに入れていた韓国の方が、高雄のマンションにゴミ置き場があって出会えず、夜10時にスクーターで「自分から探しに行く！」と飛び出したエピソードも。このマップがあれば、今すぐ一番近い停留所が見つかります。',
      ],
      quote: '「収集車を待つのは受け身すぎる。自分から探しに行こう！」',
      nightBadge: '22:00・高雄',
      quoteCaption: '— 夜10時の高雄、スクーターで追いかけたあのワクワクをマップに',
      creditPrefix: '',
      creditAuthorHandle: '@yun_san1208',
      creditMiddle: ' さんの Instagram 漫画 ',
      creditComicTitle: '「韓国人の台湾ウィッシュリスト：ゴミ投げ」',
      creditSuffix: ' にインスパイアされて作りました。素敵な日常漫画に感謝！',
      creditAriaPost: 'Instagram で @yun_san1208 さんの元漫画を見る',
      creditAriaAuthor: '@yun_san1208 さんの Instagram プロフィールを開く',
    },
    howItWorks: {
      eyebrow: '3ステップ攻略ガイド',
      title: 'マップで次のゴミ収集車をキャッチ',
      subtitle: '下にスクロールすると、黄色い収集車が3つの停留所を進みます。',
      stopBadge: (n) => `第${n}停留所`,
      steps: [
        {
          tag: 'STEP 01 · 停留所を探す',
          title: 'マップで近くの停留所をチェック',
          body: '現在地や通り名・エリア名で検索すると、周辺の公式停留所とルートがひと目でわかります。',
        },
        {
          tag: 'STEP 02 · 到着時刻を確認',
          title: 'いつ来るか・お休み曜日を確認',
          body: '「いま回収中」「まもなく到着」で絞り込み可能。お休みの曜日も事前にわかって安心です。',
        },
        {
          tag: 'STEP 03 · 袋を持ってダッシュ',
          title: '少し前に外へ出てメロディを待とう',
          body: '分別した袋を手に路地へ。遠くから音楽が近づいてきたら、いよいよ本番です！',
        },
      ],
    },
    cities: {
      eyebrow: '対応エリア',
      title: '台湾の6県市をカバー',
      subtitle: '行政のオープンデータから8万件以上の停留所時刻を毎週自動更新。JavaScript不要の地区別時刻表も用意しています。',
      scheduleCta: '時刻表を見る',
      mapCta: 'マップで全停留所を見る',
    },
    tips: {
      eyebrow: 'はじめての台湾ゴミ出しメモ',
      title: '知っておきたい5つのポイント',
      subtitle: '旅行中の長期滞在や移住したてでも安心の基本ルール。',
      items: [
        {
          badge: '分別',
          title: '家を出る前に3種類に分けておこう',
          body: '一般ゴミ・資源ゴミ（紙・ペットボトル・缶など）・生ゴミは分けておくとスムーズです。生ゴミは袋から出してバケツへ。',
        },
        {
          badge: '指定袋',
          title: '台北・新北は専用の有料ゴミ袋が必要',
          body: '台北市・新北市では一般ゴミに指定袋が必要です（コンビニやスーパーで購入できます）。台中・高雄・彰化・雲林は普通の袋でOK。',
        },
        {
          badge: '2台セット',
          title: '黄色は一般ゴミ、白×緑はリサイクル車',
          body: '黄色い収集車に一般ゴミ（後ろに生ゴミ用バケツ付き）、すぐ後ろか指定曜日に来る資源回収車にリサイクル品を渡します。',
        },
        {
          badge: '運休日',
          title: '水曜・日曜はお休みのエリアが多め',
          body: '台北や高雄などは水・日が基本運休。新北や台中などは停留所ごとに曜日が異なるので、まずマップで確認しましょう。',
        },
        {
          badge: 'コツ',
          title: '5分前には通りに出ておくと安心',
          body: '交通状況で到着が数分前後することがあります。早めに外でメロディを待つのも台湾の夕暮れならではの楽しみです。',
        },
      ],
    },
    finalCta: {
      title: '今夜のゴミ収集車、探しに行ってみる？',
      body: 'インストール不要ですぐ使えます。よく行く停留所をお気に入り登録すればオフラインでも確認OK。',
      button: 'ゴミ収集車マップを開く',
    },
    footer: {
      navLabel: 'フッターリンク',
      openMap: 'インタラクティブ地図',
      llms: 'AI向けガイド (llms.txt)',
      mcp: 'MCP サーバー',
      github: 'GitHub',
      disclaimer:
        '時刻・停留所データは各自治体および台湾環境部のオープンデータに基づいています。道路状況等により実際の到着時刻は前後する場合があります。',
    },
  },

  ko: {
    meta: {
      title: '대만 쓰레기차 추격 가이드｜대만 쓰레기차 지도',
      description:
        '골목에 〈엘리제를 위하여〉가 울려 퍼지면 출동! 타이베이·신베이·타이중·가오슝·장화·윈린 쓰레기차 정류장과 도착 시간을 지도에서 한눈에 찾으세요.',
    },
    skipToContent: '본문으로 바로가기',
    nav: {
      brand: '대만 쓰레기차 지도',
      openMap: '지도 열기',
      langLabel: '언어 선택',
      toggleThemeLight: '라이트 모드로 전환',
      toggleThemeDark: '다크 모드로 전환',
    },
    hero: {
      badge: '대만 한정 길거리 멜로디 미니게임',
      titleLine1: '멜로디가 울리면,',
      titleLine2: '쓰레기차 잡으러 출동!',
      subtitle:
        '〈엘리제를 위하여〉와 〈소녀의 기도〉가 골목에 퍼지면 온 동네가 봉투를 들고 뛰어나오는 대만의 밤. 무작정 기다리지 말고, 지도로 정류장과 도착 시간을 한 방에 확인하세요.',
      ctaPrimary: '쓰레기차 지도 열기',
      ctaSecondary: '공략법 보기',
      sceneAriaLabel:
        '저녁 대만 골목에서 음표를 띄우며 달리는 노란 쓰레기차와 뒤따르는 재활용 수거차, 쓰레기봉투를 들고 나온 이웃들, 그리고 밤에 스쿠터를 타고 쓰레기차를 쫓아가는 모습을 그린 일러스트',
      game: {
        prompt: '출동 전 손풀기! 노란 쓰레기차 적재함으로 슛~',
        tossButton: '쓰레기봉투 던지기!',
        scoreLabel: (n) => `골인 ${n}봉지`,
        ranks: {
          idle: '버튼이나 그림을 눌러 봉투를 던져 보세요',
          first: '나이스 슛! 오늘 차 완벽하게 세이프!',
          good: '골목길 명사수 등장, 이웃들도 박수 치는 솜씨',
          great: '야시장 링던지기 고수급 포물선이에요!',
          master: '전설의 쓰레기차 헌터 등극! 대만 현지인 인증 완료',
        },
        hitFeedback: ['골인!', '나이스 슛!', '완벽해요!', '세이프!'],
        ariaAnnouncement: (count, feedback) => `${feedback} 지금까지 ${count}봉지 골인했습니다.`,
      },
    },
    story: {
      eyebrow: '왜 대만 쓰레기차는 게임처럼 재밌을까요?',
      title: '“기다리는 건 너무 수동적이야, 내가 직접 찾으러 갈래!”',
      paragraphs: [
        '대만 드라마에서 클래식 음악이 흐르면 주민들이 슬리퍼 차림으로 뛰어나와 달리는 노란 차에 봉투를 쏙 던져 넣는 장면—꼭 타임어택 미니게임 같지 않나요? 여행자와 교민들 사이에선 가장 로컬다운 대만 버킷리스트로 꼽히곤 합니다.',
        '“쓰레기차에 직접 쓰레기 버려보기”를 대만 위시리스트에 적어두었던 한 한국인 분은, 막상 가오슝 아파트에 공동 쓰레기장이 있어서 차를 만날 수가 없었대요. 결국 밤 10시, 남편에게 스쿠터 시동을 걸자며 직접 쓰레기차를 찾아 나섰죠. 그 설렘을 담아, 누구나 가장 가까운 쓰레기차를 바로 찾을 수 있는 지도를 만들었습니다.',
      ],
      quote: '“기다리는 건 너무 수동적이야. 내가 직접 쓰레기차를 찾으러 갈래!”',
      nightBadge: '밤 10시 · 가오슝',
      quoteCaption: '— 밤 10시 가오슝, 스쿠터로 쓰레기차를 쫓던 그 마음 그대로',
      creditPrefix: '',
      creditAuthorHandle: '@yun_san1208',
      creditMiddle: ' 님의 인스타그램 만화 ',
      creditComicTitle: '〈한국인의 대만 위시리스트: 쓰레기 버리기〉',
      creditSuffix: '에서 영감을 받았습니다. 대만의 일상을 사랑스럽게 그려주셔서 감사합니다!',
      creditAriaPost: '인스타그램에서 @yun_san1208 님의 원작 만화 게시물 보기',
      creditAriaAuthor: '@yun_san1208 님의 인스타그램 프로필 열기',
    },
    howItWorks: {
      eyebrow: '3단계 클리어 공략',
      title: '지도 하나로 다음 쓰레기차 완벽 캐치',
      subtitle: '아래로 스크롤하면 노란 쓰레기차가 3개 정류장을 지나갑니다.',
      stopBadge: (n) => `${n}번 정류장`,
      steps: [
        {
          tag: 'STEP 01 · 정류장 스캔',
          title: '지도에서 가장 가까운 정류장 찾기',
          body: '내 위치 버튼이나 도로명·행정구 검색으로 주변 공식 정류장과 수거 노선을 바로 띄워 보세요.',
        },
        {
          tag: 'STEP 02 · 시간표 체크',
          title: '도착 예정 시간과 수거 요일 확인',
          body: '지금 수거 중이거나 30분 내 도착하는 정류장만 쏙 골라 보고, 휴무일도 미리 확인해 헛걸음을 막아요.',
        },
        {
          tag: 'STEP 03 · 봉투 들고 출동',
          title: '5분 일찍 나가 멜로디를 기다리기',
          body: '분리배출한 봉투를 들고 골목으로! 저 멀리서 익숙한 피아노 소리가 가까워지면 미션 시작입니다.',
        },
      ],
    },
    cities: {
      eyebrow: '지원 지역',
      title: '대만 6개 도시·현 완벽 지원',
      subtitle: '공공 오픈데이터 기반 8만 건 이상의 정류장 시간표를 매주 자동 업데이트합니다. 가벼운 구역별 정적 시간표도 바로 볼 수 있어요.',
      scheduleCta: '시간표 보기',
      mapCta: '지도에서 전체 정류장 둘러보기',
    },
    tips: {
      eyebrow: '초보자 실전 꿀팁',
      title: '처음 쓰레기차 만나기 전, 딱 5가지만 기억하세요',
      subtitle: '한 달 살기든 유학·이민이든, 이것만 알면 동네 주민처럼 자연스럽게 성공!',
      items: [
        {
          badge: '분리배출',
          title: '나가기 전에 3가지로 미리 나누기',
          body: '일반쓰레기, 재활용품(종이·페트병·캔 등), 음식물쓰레기를 따로 담아 나가면 차 앞에서 당황하지 않아요. 음식물쓰레기는 비닐봉지 없이 통에 부어 주세요.',
        },
        {
          badge: '전용 봉투',
          title: '타이베이·신베이는 전용 종량제 봉투 필수',
          body: '타이베이시와 신베이시는 일반쓰레기에 시 지정 봉투가 필요합니다(세븐일레븐·패밀리마트 등 편의점에서 구매). 타이중·가오슝·장화·윈린은 일반 봉투도 OK!',
        },
        {
          badge: '2대 1조',
          title: '노란 차는 일반쓰레기, 흰·초록 차는 재활용',
          body: '노란 압축 트럭에 일반쓰레기를 넣고(뒤편엔 음식물 통이 달려 있어요), 바로 뒤따르거나 지정 요일에 오는 재활용 수거차에 재활용품을 건네면 됩니다.',
        },
        {
          badge: '휴무일',
          title: '수요일·일요일 휴무인 곳이 많아요',
          body: '타이베이·가오슝 등은 보통 수·일요일에 쉬고, 신베이·타이중 등은 정류장마다 요일이 달라요. 나가기 전 지도에서 꼭 확인하세요.',
        },
        {
          badge: '타이밍',
          title: '5분 정도 일찍 골목에 나가 있기',
          body: '도로 사정에 따라 몇 분 일찍 혹은 늦게 올 수 있어요. 일찍 나가서 멜로디가 가까워지는 걸 듣는 재미도 쏠쏠하답니다.',
        },
      ],
    },
    finalCta: {
      title: '오늘 밤 쓰레기차, 직접 잡으러 가볼까요?',
      body: '앱 설치 없이 브라우저에서 바로 열고, 자주 가는 정류장을 즐겨찾기하면 오프라인에서도 볼 수 있어요.',
      button: '쓰레기차 지도 바로 열기',
    },
    footer: {
      navLabel: '하단 링크',
      openMap: '인터랙티브 지도',
      llms: 'AI 가이드 (llms.txt)',
      mcp: 'MCP 서버',
      github: 'GitHub',
      disclaimer:
        '정류장 및 시간 정보는 대만 각 지자체 및 환경부 공공데이터를 바탕으로 정리되었으며, 실제 도착 시간은 교통 상황에 따라 달라질 수 있습니다.',
    },
  },
};

/**
 * Normalize a BCP-47 tag or short alias to one of the 4 supported locales, or null.
 */
export function parseLocaleTag(raw: string | null | undefined): Locale | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase().replace(/_/g, '-');
  if (!normalized) return null;
  if (normalized === 'zh-tw' || normalized === 'zh-hant' || normalized === 'zh-hant-tw' || normalized === 'zh' || normalized === 'tw') {
    return 'zh-TW';
  }
  if (normalized.startsWith('zh-')) return 'zh-TW';
  if (normalized === 'en' || normalized.startsWith('en-')) return 'en';
  if (normalized === 'ja' || normalized === 'jp' || normalized.startsWith('ja-')) return 'ja';
  if (normalized === 'ko' || normalized === 'kr' || normalized.startsWith('ko-')) return 'ko';
  return null;
}

/** URL path segment for each locale: `/welcome/<slug>/`. */
export const LOCALE_SLUGS: Record<Locale, string> = { 'zh-TW': 'zh-tw', en: 'en', ja: 'ja', ko: 'ko' };

/** BCP-47 tags for hreflang / og:locale. */
export const LOCALE_HREFLANG: Record<Locale, string> = { 'zh-TW': 'zh-Hant-TW', en: 'en', ja: 'ja', ko: 'ko' };
export const LOCALE_OG: Record<Locale, string> = { 'zh-TW': 'zh_TW', en: 'en_US', ja: 'ja_JP', ko: 'ko_KR' };

export const WELCOME_BASE_PATH = '/welcome/';

export function localePath(locale: Locale): string {
  return `${WELCOME_BASE_PATH}${LOCALE_SLUGS[locale]}/`;
}

/** The locale named by a `/welcome/<slug>/` path, or null for `/welcome/` itself. */
export function localeFromPath(pathname: string): Locale | null {
  const slug = pathname.match(/^\/welcome\/([^/]+)\/?$/)?.[1]?.toLowerCase();
  return (SUPPORTED_LOCALES.find((locale) => LOCALE_SLUGS[locale] === slug) ?? null);
}

/**
 * Locale precedence: the `/welcome/<slug>/` path, then a legacy `?lang=`, then the
 * browser languages (only on the bare `/welcome/` x-default page), then zh-TW.
 */
export function detectInitialLocale(
  pathname: string,
  search: string,
  navigatorLanguages: readonly string[] = [],
  navigatorLanguage?: string,
): Locale {
  const fromPath = localeFromPath(pathname);
  if (fromPath) return fromPath;

  const fromQuery = parseLocaleTag(new URLSearchParams(search).get('lang'));
  if (fromQuery) return fromQuery;

  const candidates = navigatorLanguages.length > 0
    ? navigatorLanguages
    : navigatorLanguage
      ? [navigatorLanguage]
      : [];

  for (const tag of candidates) {
    const matched = parseLocaleTag(tag);
    if (matched) return matched;
  }

  return 'zh-TW';
}

/** The `/welcome/<slug>/` URL for `locale`, dropping `?lang=` but keeping other params and the hash. */
export function buildUrlWithLocale(currentHref: string, locale: Locale): string {
  const url = new URL(currentHref);
  url.pathname = localePath(locale);
  url.searchParams.delete('lang');
  return url.toString();
}
