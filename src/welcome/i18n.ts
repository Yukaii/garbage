import type { City } from '../cities/cityRegistry';

import { localeFromNavigator, parseLocaleTag, SUPPORTED_LOCALES, type Locale } from '../i18n/locales';

export { LOCALE_LABELS, parseLocaleTag, SUPPORTED_LOCALES, type Locale } from '../i18n/locales';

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
      ko: '전용 종량제 봉투 필수 · 수·일 휴무',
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
      en: 'Official bags required · Days vary by stop',
      ja: '指定ゴミ袋が必要・停留所ごとに曜日別',
      ko: '전용 종량제 봉투 필수 · 정류장별 요일 다름',
    },
    accent: 'sky',
  },
  {
    id: 'keelung',
    zhName: '基隆市',
    names: {
      'zh-TW': '基隆市',
      en: 'Keelung City',
      ja: '基隆市',
      ko: '지룽시',
    },
    note: {
      'zh-TW': '一般袋即可・週三週日停收',
      en: 'Regular bags OK · Off Wed & Sun',
      ja: '普通の袋でOK・水日お休み',
      ko: '일반 봉투 가능 · 수·일 휴무',
    },
    accent: 'cyan',
  },
  {
    id: 'taoyuan',
    zhName: '桃園市',
    names: {
      'zh-TW': '桃園市',
      en: 'Taoyuan City',
      ja: '桃園市',
      ko: '타오위안시',
    },
    note: {
      'zh-TW': '一般袋即可・多數路線週三週日停收',
      en: 'Regular bags OK · Most routes off Wed & Sun',
      ja: '普通の袋でOK・多くは水日お休み',
      ko: '일반 봉투 가능 · 대부분 수·일 휴무',
    },
    accent: 'rose',
  },
  {
    id: 'hsinchu',
    zhName: '新竹市',
    names: {
      'zh-TW': '新竹市',
      en: 'Hsinchu City',
      ja: '新竹市',
      ko: '신주시',
    },
    note: {
      'zh-TW': '一般袋即可・各路線收運日不同',
      en: 'Regular bags OK · Days vary by route',
      ja: '普通の袋でOK・路線ごとに曜日別',
      ko: '일반 봉투 가능 · 노선별 요일 다름',
    },
    accent: 'violet',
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
      ja: '普通の袋でOK・定時定点回収も収録',
      ko: '일반 봉투 가능 · 지정 거점 수거 포함',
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
      ja: '普通の袋でOK・水日お休み',
      ko: '일반 봉투 가능 · 수·일 휴무',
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
      'zh-TW': '一般袋即可・各路線收運日不同',
      en: 'Regular bags OK · Days vary by route',
      ja: '普通の袋でOK・路線ごとに曜日別',
      ko: '일반 봉투 가능 · 노선별 요일 다름',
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
      'zh-TW': '一般袋即可・各路線收運日不同',
      en: 'Regular bags OK · Days vary by route',
      ja: '普通の袋でOK・路線ごとに曜日別',
      ko: '일반 봉투 가능 · 노선별 요일 다름',
    },
    accent: 'indigo',
  },
] as const;

export interface WelcomeCopy {
  meta: {
    title: string;
    description: string;
    /** og:site_name */
    siteName: string;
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
      /** Shown in the small "+1 …" bubble: keep each under ~8 characters (CJK) / 10 (Latin). */
      hitFeedback: readonly string[];
      ariaAnnouncement: (count: number, feedback: string) => string;
    };
  };
  /** "What you'll see": the stop card and route view, drawn with the app's own wording. */
  showcase: {
    eyebrow: string;
    title: string;
    subtitle: string;
    card: { title: string; body: string };
    route: { title: string; body: string };
    /** Small caption under the demos: they're examples, and times come from the timetable. */
    demoNote: string;
  };
  story: {
    eyebrow: string;
    quote: string;
    nightBadge: string;
    summary: string;
    creditPrefix: string;
    creditAuthorHandle: string;
    creditMiddle: string;
    creditComicTitle: string;
    creditSuffix: string;
    creditAriaPost: string;
    creditAriaAuthor: string;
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
    items: ReadonlyArray<{ title: string; body: string }>;
  };
  /** Street trash bins (Taipei): opens the map with the bin layer on, and the Chinese /bins/ list. */
  bins: {
    eyebrow: string;
    title: string;
    body: string;
    mapCta: string;
    listCta: string;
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
        '傍晚聽見〈給愛麗絲〉或〈少女的祈禱〉，台灣街頭最道地的日常小遊戲開跑！用垃圾車地圖查詢台北、新北、基隆、桃園、新竹、台中、高雄、彰化、雲林的停靠點與預計到站時間。',
      siteName: '垃圾車地圖',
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
        '〈給愛麗絲〉或〈少女的祈禱〉響遍巷口，左鄰右舍拎著垃圾袋準時報到。別再靠運氣碰車了，打開地圖，哪裡停、幾點到，一眼看懂。',
      ctaPrimary: '開啟垃圾車地圖',
      ctaSecondary: '看看地圖長怎樣',
      sceneAriaLabel:
        '插畫：傍晚台灣巷弄裡，黃色垃圾車播放音符前行，後方跟著資源回收車，路旁鄰居提著垃圾袋，後方還有一台夜間機車載著乘客追著垃圾車',
      game: {
        prompt: '先來暖身：把垃圾袋精準丟進車斗！',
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
    showcase: {
      eyebrow: '打開地圖你會看到',
      title: '倒數到站，一眼看懂',
      subtitle: '每個停靠點都有自己的倒數，整條路線的停靠順序也一目瞭然。',
      card: {
        title: '站點卡片',
        body: '還有幾分鐘抵達、今天收哪幾類；一鍵導航、收藏，或分享給鄰居。',
      },
      route: {
        title: '整條路線',
        body: '依停靠順序排好，已過站變灰。收運車的位置依官方時刻表推估，不是即時 GPS。',
      },
      demoNote: '示意畫面：站點資料保留原文，介面會跟著你的語言。',
    },
    story: {
      eyebrow: '靈感來源',
      quote: '「等垃圾車太被動了，我要自己去找垃圾車！」',
      nightBadge: '22:00 · 高雄',
      summary:
        '一位嫁來台灣的韓國人想親手把垃圾丟進垃圾車，住的大樓卻有垃圾集中室，完全遇不到車。於是晚上十點，她請老公發動機車出門追車。這張地圖，就是想讓每個想追車的人，打開就能找到下一班。',
      creditPrefix: '靈感來自 ',
      creditAuthorHandle: '@yun_san1208',
      creditMiddle: ' 的 Instagram 漫畫',
      creditComicTitle: '〈韓國人的台灣願望清單：投擲垃圾〉',
      creditSuffix: '，謝謝她把台灣日常畫得這麼可愛。',
      creditAriaPost: '在 Instagram 查看 @yun_san1208 的原作漫畫貼文',
      creditAriaAuthor: '前往 @yun_san1208 的 Instagram 主頁',
    },
    cities: {
      eyebrow: '收錄縣市',
      title: '目前支援台灣 9 個縣市',
      subtitle: '超過 9 萬個官方公開停靠時段，每週自動同步；也能直接瀏覽各行政區的時刻表。',
      scheduleCta: '查看時刻表',
      mapCta: '在地圖上探索全部站點',
    },
    tips: {
      eyebrow: '新手倒垃圾指南',
      title: '第一次倒垃圾？記住這 5 件事',
      items: [
        {
          title: '出門前先把三類分好',
          body: '一般垃圾、資源回收（紙類、寶特瓶、金屬等）和廚餘分開裝。廚餘倒進廚餘桶，塑膠袋別跟著丟。',
        },
        {
          title: '雙北要用專用垃圾袋',
          body: '台北市、新北市的一般垃圾要裝專用垃圾袋（超商、超市買得到），資源回收不用；基隆、桃園、新竹、台中、高雄、彰化、雲林用一般袋即可。',
        },
        {
          title: '黃車收垃圾，白綠車收回收',
          body: '黃色垃圾車收一般垃圾，車尾通常掛著廚餘桶；資源回收車多半緊跟在後，或在指定日出動。',
        },
        {
          title: '留意停收日，常見是週三與週日',
          body: '台北、高雄週三、週日停收；新北、台中等地依站點而定。出門前先在地圖上確認今天有沒有收。',
        },
        {
          title: '提早 5 分鐘到路口',
          body: '路況與清運量會讓到站時間差個幾分鐘，提早站定位最保險。',
        },
      ],
    },
    bins: {
      eyebrow: '在外面找垃圾桶？',
      title: '台北街頭的垃圾桶在哪裡',
      body: '台北路邊垃圾桶不多，主要在公車站、捷運站出入口和人行道旁。地圖可以顯示台北市 600 多個行人專用清潔箱，以及捷運站、公園等 100 多處場域的清潔箱。清潔箱只收隨手產生的小垃圾，嚴禁丟家用垃圾（最高罰 6,000 元），家用垃圾請交給垃圾車。',
      mapCta: '在地圖上顯示清潔箱',
      listCta: '依行政區查看清單',
    },
    finalCta: {
      title: '今晚的垃圾車，準備好要追了嗎？',
      body: '不用下載 App，打開就能查。把常用站點加入收藏，加到手機主畫面後，沒網路也能看時刻表。',
      button: '開啟垃圾車地圖',
    },
    footer: {
      navLabel: '頁尾連結',
      openMap: '互動地圖',
      llms: 'AI 網站指南（llms.txt）',
      mcp: 'MCP 伺服器',
      github: 'GitHub 原始碼',
      disclaimer:
        '站點與時刻資料整理自各縣市政府與環境部公開資料；收運車位置依官方時刻表推估，並非即時 GPS。實際清運請以當地清潔隊公告為準。',
    },
  },

  en: {
    meta: {
      title: 'How to Catch Taiwan’s Musical Garbage Truck | Garbage Truck Map',
      description:
        'Hear Für Elise down the lane? Learn how Taiwan’s musical garbage trucks work and check stops & schedules for Taipei, New Taipei, Taichung, Kaohsiung & more.',
      siteName: 'Taiwan Garbage Truck Map',
    },
    skipToContent: 'Skip to main content',
    nav: {
      brand: 'Garbage Truck Map',
      openMap: 'Open map',
      langLabel: 'Choose language',
      toggleThemeLight: 'Switch to light mode',
      toggleThemeDark: 'Switch to dark mode',
    },
    hero: {
      badge: 'Taiwan’s daily musical mini-game',
      titleLine1: 'Hear the melody?',
      titleLine2: 'Time to catch the truck!',
      subtitle:
        'Bright yellow trucks play Für Elise or The Maiden’s Prayer while whole neighborhoods dash out with their bags. Stop guessing: check stops, routes and scheduled arrival times on the map.',
      ctaPrimary: 'Open the map',
      ctaSecondary: 'See what it shows',
      sceneAriaLabel:
        'Illustration of a Taiwanese evening street with a yellow musical garbage truck, a white-and-teal recycling truck behind it, neighbors carrying trash bags, and a nighttime scooter rider chasing the truck',
      game: {
        prompt: 'Warm up your aim: toss a bag into the back of the truck!',
        tossButton: 'Toss the bag!',
        scoreLabel: (n) => `${n} ${n === 1 ? 'bag' : 'bags'} scored`,
        ranks: {
          idle: 'Tap the button or the street scene to try a toss',
          first: 'Swish! Right into the truck before it rolls on.',
          good: 'Certified alley sharpshooter. The neighbors approve.',
          great: 'Night-market ring-toss precision!',
          master: 'Grandmaster truck chaser. Local status unlocked.',
        },
        hitFeedback: ['Swish!', 'Nice!', 'Score!', 'In!'],
        ariaAnnouncement: (count, feedback) => `${feedback} Total bags scored: ${count}.`,
      },
    },
    showcase: {
      eyebrow: 'What you’ll see',
      title: 'A countdown for every stop',
      subtitle: 'Each stop counts down to the truck, and each route shows its stops in order.',
      card: {
        title: 'Stop card',
        body: 'How many minutes until the truck, what it collects today, and directions, starring or sharing in one tap.',
      },
      route: {
        title: 'Whole route',
        body: 'Stops in driving order, with passed ones greyed out. The truck’s position is estimated from the official timetable, not live GPS.',
      },
      demoNote: 'Example screens. Stop names and addresses stay in Chinese; the app itself follows your language.',
    },
    story: {
      eyebrow: 'Where the idea came from',
      quote: '“Waiting for the truck is too passive. I’ll go find it myself!”',
      nightBadge: '10 PM · Kaohsiung',
      summary:
        'A Korean woman living in Taiwan had “throw my trash into the garbage truck” on her wish list, but her Kaohsiung building had a garbage room and she never met the truck. So at 10 PM she asked her husband to start the scooter and they went looking for one. This map is so anyone can find the next truck the moment they open it.',
      creditPrefix: 'Inspired by ',
      creditAuthorHandle: '@yun_san1208',
      creditMiddle: '’s Instagram comic ',
      creditComicTitle: '“A Korean’s Taiwan Wish List: Throwing Away Trash”',
      creditSuffix: '. Thank you for drawing everyday Taiwan so warmly.',
      creditAriaPost: 'View the original comic post by @yun_san1208 on Instagram',
      creditAriaAuthor: 'Visit @yun_san1208 on Instagram',
    },
    cities: {
      eyebrow: 'Coverage',
      title: 'Nine Taiwanese cities & counties covered',
      subtitle: 'Over 90,000 official stop times, synced weekly from open government data, plus district timetables (in Traditional Chinese).',
      scheduleCta: 'Timetable',
      mapCta: 'Explore all stops on the map',
    },
    tips: {
      eyebrow: 'First-timer’s guide',
      title: '5 things to know before your first drop-off',
      items: [
        {
          title: 'Split general garbage, recycling & food scraps',
          body: 'Keep them separate before you head out. Pour food scraps straight into the truck’s bin; don’t throw the plastic bag in.',
        },
        {
          title: 'Taipei & New Taipei need official bags',
          body: 'General garbage goes in official pay-as-you-throw bags from any convenience store or supermarket; recycling doesn’t need them. Keelung, Taoyuan, Hsinchu, Taichung, Kaohsiung, Changhua & Yunlin accept regular bags.',
        },
        {
          title: 'Yellow truck for garbage, white truck for recycling',
          body: 'Toss general garbage into the yellow truck (food-scrap bins hang at the back). The recycling truck usually follows right behind or comes on set days.',
        },
        {
          title: 'Watch for days off (often Wed & Sun)',
          body: 'Taipei and Kaohsiung skip Wednesdays and Sundays; in New Taipei and Taichung it depends on the stop. Check on the map whether your stop runs today.',
        },
        {
          title: 'Be at the corner 5 minutes early',
          body: 'Traffic and how much there is to collect can shift arrival by a few minutes.',
        },
      ],
    },
    bins: {
      eyebrow: 'Out and about?',
      title: 'Where are the trash cans in Taipei?',
      body: "Public bins are scarce in Taipei: most sit at bus stops, MRT exits and along sidewalks. The map can show the city's 600+ pedestrian bins, plus bins at over 100 MRT stations, parks and malls. They're for small litter only: household rubbish is banned (fines up to NT$6,000) and goes to the garbage truck instead.",
      mapCta: 'Show trash cans on the map',
      listCta: 'District list (Chinese)',
    },
    finalCta: {
      title: 'Ready to catch tonight’s truck?',
      body: 'No app store needed. Open the map in your browser and star your stops; add it to your home screen and schedules work offline too.',
      button: 'Open the Garbage Truck Map',
    },
    footer: {
      navLabel: 'Footer links',
      openMap: 'Interactive map',
      llms: 'AI guide (llms.txt)',
      mcp: 'MCP server',
      github: 'GitHub',
      disclaimer:
        'Schedules come from city government and Ministry of Environment open data. Truck positions are estimated from the timetable, not live GPS. Actual arrival times may vary with traffic.',
    },
  },

  ja: {
    meta: {
      title: '台湾ゴミ出しガイド｜台湾ゴミ収集車マップ',
      description:
        '夕方、路地に「エリーゼのために」が流れたら台湾名物のゴミ出しタイム！台北・新北・基隆・桃園・新竹・台中・高雄・彰化・雲林の停留所と到着予定時刻をマップでかんたん検索。',
      siteName: '台湾ゴミ収集車マップ',
    },
    skipToContent: 'メインコンテンツへスキップ',
    nav: {
      brand: '台湾ゴミ収集車マップ',
      openMap: 'マップを開く',
      langLabel: '言語を選択',
      toggleThemeLight: 'ライトモードに切り替え',
      toggleThemeDark: 'ダークモードに切り替え',
    },
    hero: {
      badge: '台湾名物・街角ミュージック体験',
      titleLine1: 'メロディが聞こえたら、',
      titleLine2: 'ゴミ収集車を追いかけよう！',
      subtitle:
        '「エリーゼのために」や「乙女の祈り」が響くと、ご近所さんが一斉にゴミ袋を持って飛び出す台湾の夕方。停留所と到着予定時刻をマップで確認しましょう。',
      ctaPrimary: 'ゴミ収集車マップを開く',
      ctaSecondary: 'マップの画面を見る',
      sceneAriaLabel:
        '夕暮れの台湾の路地を、音符を響かせながら走る黄色いゴミ収集車と後ろに続く資源回収車、ゴミ袋を持つ住民、夜にスクーターで追いかける人のイラスト',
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
    showcase: {
      eyebrow: 'マップを開くと',
      title: '到着までのカウントダウンがひと目でわかる',
      subtitle: '停留所ごとのカウントダウンと、ルート全体の停留所の順番を確認できます。',
      card: {
        title: '停留所カード',
        body: 'あと何分で来るか、今日回収する種類、経路案内・お気に入り・共有がワンタップで。',
      },
      route: {
        title: 'ルート全体',
        body: '停留所を回る順に表示し、通過済みはグレーに。収集車の位置は公式時刻表からの推定で、リアルタイムの GPS ではありません。',
      },
      demoNote: '画面は一例です。停留所名や住所は中国語（繁体字）のままですが、画面の表示は選んだ言語になります。',
    },
    story: {
      eyebrow: 'このマップのきっかけ',
      quote: '「収集車を待つのは受け身すぎる。自分から探しに行こう！」',
      nightBadge: '22:00・高雄',
      summary:
        '「台湾でゴミ収集車にゴミを投げてみたい」とウィッシュリストに入れていた韓国の方。でも高雄のマンションにはゴミ置き場があり、収集車に出会えません。そこで夜10時、夫にスクーターを出してもらい、自分から探しに行きました。このマップは、誰でも開けばすぐ次の収集車が見つかるように作りました。',
      creditPrefix: '',
      creditAuthorHandle: '@yun_san1208',
      creditMiddle: 'さんのInstagram漫画',
      creditComicTitle: '「韓国人の台湾ウィッシュリスト：ゴミ捨て」',
      creditSuffix: 'にインスパイアされて作りました。素敵な日常漫画に感謝します！',
      creditAriaPost: 'Instagram で @yun_san1208 さんの元漫画を見る',
      creditAriaAuthor: '@yun_san1208 さんの Instagram プロフィールを開く',
    },
    cities: {
      eyebrow: '対応エリア',
      title: '台湾の9県市に対応',
      subtitle: '行政のオープンデータから9万件以上の停留所時刻を毎週自動更新。マップを開かずに見られる地区別時刻表（繁体字）もあります。',
      scheduleCta: '時刻表を見る',
      mapCta: 'マップで全停留所を見る',
    },
    tips: {
      eyebrow: 'はじめての台湾ゴミ出しメモ',
      title: '知っておきたい5つのポイント',
      items: [
        {
          title: '家を出る前に3種類に分別',
          body: '一般ゴミ・資源ゴミ（紙・ペットボトル・缶など）・生ゴミは分けておきましょう。生ゴミは袋から出してバケツへ。',
        },
        {
          title: '台北・新北は有料の指定ゴミ袋が必要',
          body: '台北市・新北市では一般ゴミに指定ゴミ袋が必要です（コンビニやスーパーで購入できます。資源ゴミは不要）。基隆・桃園・新竹・台中・高雄・彰化・雲林は普通の袋でOKです。',
        },
        {
          title: '黄色は一般ゴミ、白×緑は資源回収車',
          body: '黄色いゴミ収集車に一般ゴミ（後ろに生ゴミ用バケツ付き）、すぐ後ろか指定曜日に来る資源回収車に資源ゴミを渡します。',
        },
        {
          title: '水曜・日曜はお休みのエリアが多め',
          body: '台北や高雄は水・日が休み。新北や台中などは停留所ごとに異なるので、今日回収があるかマップで確認しましょう。',
        },
        {
          title: '5分前には通りに出ておくと安心',
          body: '交通状況やゴミの量で、到着が数分前後することがあります。',
        },
      ],
    },
    bins: {
      eyebrow: '外出先でゴミ箱を探すなら',
      title: '台北のゴミ箱はどこにある？',
      body: '台北は街なかのゴミ箱が少なく、主にバス停、MRT の出入口、歩道沿いにあります。地図では台北市の歩行者用ゴミ箱 600 か所以上と、MRT 駅・公園など 100 か所以上の施設のゴミ箱を表示できます。捨てられるのは手持ちの小さなごみだけで、家庭ごみは禁止（最高 6,000 台湾ドルの罰金）。家庭ごみはゴミ収集車へ出しましょう。',
      mapCta: '地図でゴミ箱を表示',
      listCta: '区ごとの一覧（中国語）',
    },
    finalCta: {
      title: '今夜のゴミ収集車を探しに行きませんか？',
      body: 'インストール不要ですぐ使えます。よく行く停留所はお気に入りに登録でき、ホーム画面に追加すればオフラインでも時刻表を確認できます。',
      button: 'ゴミ収集車マップを開く',
    },
    footer: {
      navLabel: 'フッターリンク',
      openMap: 'インタラクティブマップ',
      llms: 'AI向けガイド（llms.txt）',
      mcp: 'MCPサーバー',
      github: 'GitHub',
      disclaimer:
        '時刻・停留所データは各自治体および台湾環境部のオープンデータに基づいています。収集車の位置は時刻表からの推定で、リアルタイムGPSではありません。道路状況等により実際の到着時刻は前後する場合があります。',
    },
  },

  ko: {
    meta: {
      title: '대만 쓰레기 버리는 법 & 이용 가이드 | 대만 쓰레기차 지도',
      description:
        '골목에 〈엘리제를 위하여〉가 울려 퍼지면 출동! 타이베이·신베이·지룽·타오위안·신주·타이중·가오슝·장화·윈린 쓰레기차 정류장과 도착 예정 시간을 지도에서 한눈에 찾으세요.',
      siteName: '대만 쓰레기차 지도',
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
        '〈엘리제를 위하여〉나 〈소녀의 기도〉가 골목에 퍼지면 온 동네가 봉투를 들고 뛰어나오는 대만의 일상. 무작정 기다리지 말고, 지도로 정류장과 도착 예정 시간을 한눈에 확인하세요.',
      ctaPrimary: '쓰레기차 지도 열기',
      ctaSecondary: '지도 화면 미리 보기',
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
          great: '야시장 링 던지기 고수급 포물선이에요!',
          master: '전설의 쓰레기차 헌터 등극! 대만 현지인 인증 완료',
        },
        hitFeedback: ['골인!', '나이스!', '완벽!', '세이프!'],
        ariaAnnouncement: (count, feedback) => `${feedback} 지금까지 ${count}봉지 골인했어요.`,
      },
    },
    showcase: {
      eyebrow: '지도를 열면',
      title: '정류장마다 도착 카운트다운',
      subtitle: '정류장별로 쓰레기차가 오기까지 남은 시간을, 노선별로 정류장 순서를 보여줘요.',
      card: {
        title: '정류장 카드',
        body: '몇 분 뒤에 오는지, 오늘 무엇을 수거하는지, 길찾기·즐겨찾기·공유까지 한 번에.',
      },
      route: {
        title: '노선 전체',
        body: '정류장을 도는 순서대로 보여주고, 지난 정류장은 회색으로 표시해요. 쓰레기차 위치는 공식 시간표로 추정한 것이며 실시간 GPS가 아니에요.',
      },
      demoNote: '예시 화면이에요. 정류장 이름과 주소는 중국어 그대로지만, 화면 문구는 선택한 언어로 나와요.',
    },
    story: {
      eyebrow: '이 지도를 만든 계기',
      quote: '“기다리는 건 너무 수동적이야. 내가 직접 쓰레기차를 찾으러 갈래!”',
      nightBadge: '밤 10시 · 가오슝',
      summary:
        '“쓰레기차에 직접 쓰레기 버려보기”를 대만 위시리스트에 적어두었던 한 한국인 분은, 가오슝 아파트에 공동 쓰레기장이 있어서 차를 만날 수가 없었대요. 결국 밤 10시, 남편에게 스쿠터 시동을 걸자며 직접 쓰레기차를 찾아 나섰죠. 그 설렘을 담아, 누구나 열자마자 다음 쓰레기차를 찾을 수 있는 지도를 만들었어요.',
      creditPrefix: '',
      creditAuthorHandle: '@yun_san1208',
      creditMiddle: ' 님의 인스타그램 만화 ',
      creditComicTitle: '〈한국인의 대만 위시리스트: 쓰레기 버리기〉',
      creditSuffix: '에서 영감을 받았어요. 대만의 일상을 사랑스럽게 그려주셔서 감사합니다!',
      creditAriaPost: '인스타그램에서 @yun_san1208 님의 원작 만화 게시물 보기',
      creditAriaAuthor: '@yun_san1208 님의 인스타그램 프로필 열기',
    },
    cities: {
      eyebrow: '지원 지역',
      title: '대만 9개 시·현 지원',
      subtitle: '공공데이터 기반 9만 건이 넘는 정류장 시간을 매주 자동 업데이트해요. 지도 없이 바로 보는 구역별 시간표(중국어 번체)도 있어요.',
      scheduleCta: '시간표 보기',
      mapCta: '지도에서 전체 정류장 둘러보기',
    },
    tips: {
      eyebrow: '초보자 실전 꿀팁',
      title: '처음 쓰레기차 만나기 전, 딱 5가지만 기억하세요',
      items: [
        {
          title: '나가기 전에 3가지로 미리 나누기',
          body: '일반 쓰레기, 재활용품(종이·페트병·캔 등), 음식물 쓰레기를 따로 담아 나가요. 음식물 쓰레기는 비닐봉지는 빼고 통에 부어 주세요.',
        },
        {
          title: '타이베이·신베이는 전용 종량제 봉투 필수',
          body: '타이베이시와 신베이시는 일반 쓰레기에 전용 종량제 봉투가 필요해요(편의점·마트에서 구매, 재활용품은 제외). 지룽·타오위안·신주·타이중·가오슝·장화·윈린은 일반 봉투도 괜찮아요.',
        },
        {
          title: '노란 차는 일반 쓰레기, 흰·초록 차는 재활용',
          body: '노란 쓰레기차에 일반 쓰레기를 넣고(뒤편엔 음식물 쓰레기통이 달려 있어요), 바로 뒤따르거나 지정 요일에 오는 재활용 수거차에 재활용품을 건네면 돼요.',
        },
        {
          title: '수·일요일 휴무인 곳이 많아요',
          body: '타이베이·가오슝은 수·일요일에 쉬고, 신베이·타이중 등은 정류장마다 달라요. 오늘 수거하는지 지도에서 확인하세요.',
        },
        {
          title: '5분 정도 일찍 골목에 나가 있기',
          body: '교통 상황과 수거량에 따라 몇 분씩 일찍 혹은 늦게 올 수 있어요.',
        },
      ],
    },
    bins: {
      eyebrow: '밖에서 쓰레기통을 찾는다면',
      title: '타이베이 쓰레기통은 어디에 있을까?',
      body: '타이베이는 길거리 쓰레기통이 적고, 주로 버스 정류장, MRT 출입구, 인도 옆에 있습니다. 지도에서 타이베이시 보행자 전용 쓰레기통 600곳 이상과 MRT 역·공원 등 100곳 이상 시설의 쓰레기통을 볼 수 있습니다. 작은 쓰레기만 버릴 수 있고 가정용 쓰레기는 금지(최대 NT$6,000 벌금)이니, 가정용 쓰레기는 쓰레기차에 버리세요.',
      mapCta: '지도에서 쓰레기통 보기',
      listCta: '구별 목록 (중국어)',
    },
    finalCta: {
      title: '오늘 밤 쓰레기차, 직접 잡으러 가볼까요?',
      body: '앱 설치 없이 브라우저에서 바로 열 수 있어요. 자주 가는 정류장은 즐겨찾기해 두고, 홈 화면에 추가하면 오프라인에서도 시간표를 볼 수 있어요.',
      button: '쓰레기차 지도 바로 열기',
    },
    footer: {
      navLabel: '하단 링크',
      openMap: '인터랙티브 지도',
      llms: 'AI 가이드 (llms.txt)',
      mcp: 'MCP 서버',
      github: 'GitHub',
      disclaimer:
        '정류장 및 시간 정보는 대만 각 지자체 및 환경부 공공데이터를 바탕으로 정리했어요. 쓰레기차 위치는 시간표 기반 추정치이며 실시간 GPS가 아니에요. 실제 도착 시간은 교통 상황에 따라 달라질 수 있어요.',
    },
  },
};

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

  return localeFromNavigator(navigatorLanguages, navigatorLanguage) ?? 'zh-TW';
}

/** The `/welcome/<slug>/` URL for `locale`, dropping `?lang=` but keeping other params and the hash. */
export function buildUrlWithLocale(currentHref: string, locale: Locale): string {
  const url = new URL(currentHref);
  url.pathname = localePath(locale);
  url.searchParams.delete('lang');
  return url.toString();
}
