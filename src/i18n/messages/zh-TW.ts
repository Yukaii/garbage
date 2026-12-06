import type { City } from '../../cities/cityRegistry';
import type { CollectionType } from '../../types';

/**
 * UI copy for the map app. zh-TW is the source; every other locale must provide the same shape
 * (enforced by the `Messages` type). Station data (districts, villages, routes, addresses) comes
 * from the city portals and stays in Chinese.
 */
export const zhTW = {
  appName: '垃圾車地圖',
  cities: {
    taipei: '台北市',
    'new-taipei': '新北市',
    keelung: '基隆市',
    taoyuan: '桃園市',
    hsinchu: '新竹市',
    taichung: '台中市',
    kaohsiung: '高雄市',
    changhua: '彰化縣',
    yunlin: '雲林縣',
  } satisfies Record<City, string> as Record<City, string>,
  collectionTypes: {
    garbage: '一般垃圾',
    recycling: '資源回收',
    foodscraps: '廚餘',
  } satisfies Record<CollectionType, string> as Record<CollectionType, string>,
  /** ISO weekday 1–7 → 週一…週日 */
  weekday: (isoWeekday: number) => `週${'一二三四五六日'[isoWeekday - 1] ?? '?'}`,

  status: {
    active: '收運中',
    upcoming: '即將抵達',
    past: '已結束',
    off: '今日停收',
  },
  countdown: {
    hour: '小時',
    minute: '分',
    /** Text before and after the big number: "[before] 2小時 5分 [after]" */
    arrive: { before: '', after: '後抵達' },
    leave: { before: '', after: '後離開' },
    leavingNow: '即將離開',
    next: (day: string) => `下次${day}`,
    leftToday: '今日已離開',
    noServiceToday: '今日不收運',
  },

  app: {
    loadError: '無法載入垃圾車資料，請檢查網路連線或稍後再試',
    loadingMap: '載入地圖與站點資料中…',
    retry: '重試',
    cityLoadFailed: (cities: string) => `無法載入${cities}的資料`,
    loadingCities: '載入縣市資料中…',
    unsupportedTitle: '此區域尚未收錄資料',
    unsupportedBody: (cities: string) => `目前支援${cities}。想查詢其他縣市嗎？`,
    requestCity: '前往 GitHub 許願新增縣市',
    requestCityIssueTitle: '請求支援新縣市',
    requestCityIssueBody: '希望支援的縣市：',
    ad: '廣告',
    dataSource: '資料來源：各縣市政府與環境部開放資料',
    dataUpdatedAt: (date: string) => `，資料更新於 ${date}`,
    dataDisclaimer: '（實際時間以現場清運為準）',
    readMore: '查看完整說明',
    buyCoffee: '請我喝咖啡',
    reportIssue: '回報問題',
  },

  navbar: {
    searchPlaceholder: '搜尋行政區、里別、路名或路線…',
    clearSearch: '清除搜尋',
    cancel: '取消',
    search: '搜尋',
    selectCity: '選擇縣市',
    openMenu: '開啟選單',
  },

  menu: {
    lightMode: '切換亮色模式',
    darkMode: '切換深色模式',
    about: '關於本站',
    learnAboutTrucks: '認識台灣垃圾車',
    reportIssue: '回報問題',
    buyCoffee: '請我喝咖啡',
    language: '語言',
  },

  filter: {
    starred: '收藏',
    openStarred: '開啟收藏列表',
    closeStarred: '關閉收藏列表',
    all: '全部',
    now: '現在',
    within30min: '30 分鐘內',
    within1h: '1 小時內',
    within3h: '3 小時內',
    currentTime: (time: string) => `目前時間：${time}`,
    activeCount: (count: number) => `${count} 站收運中`,
  },

  routes: {
    toSatellite: '切換至衛星圖',
    toStreet: '切換至街道圖',
    locate: '定位到目前位置',
    expandList: '展開路線列表',
    collapseList: '收合路線列表',
    listTitle: '路線列表',
    selectTitle: '選擇路線',
    routeCount: (count: number) => `${count} 條`,
    visibleOnly: '僅顯示畫面內路線',
    showAll: '顯示全部路線',
    hiddenCount: (count: number) => `已隱藏 ${count} 條`,
    stopCount: (count: number) => `${count} 站`,
    browse: '瀏覽路線',
    closeList: '關閉路線列表',
  },

  /** Selected-route panel, stop timeline and truck label */
  route: {
    departsAt: (time: string) => `${time} 發車`,
    finished: (count: number) => `已收完 ${count} 站`,
    atStop: (stop: number, village: string) => (village ? `在第 ${stop} 站 ${village}` : `在第 ${stop} 站`),
    headingTo: (stop: number, minutes: number) => `前往第 ${stop} 站 · 約 ${minutes} 分`,
    summary: (district: string, stops: number, from: string, to: string) => `${district} · ${stops} 站 · ${from}–${to}`,
    offTodayNext: (day: string) => `今日停收 · 下次${day}`,
    offToday: '今日停收',
    close: '取消選取路線',
    truckRow: (summary: string) => `收運車 · ${summary}`,
    starred: '已收藏',
    collecting: '收運中',
    minutesAway: (minutes: number) => `${minutes} 分後`,
    stopsTitle: '停靠站',
    hidePassed: '隱藏已過站',
    expandAll: '展開全部停靠站',
    collapse: '收合停靠站',
    allStops: (count: number) => `全部 ${count} 站`,
  },

  /** Where the truck is: live GPS (New Taipei, Taichung) or estimated from the timetable */
  live: {
    gps: '即時 GPS',
    estimate: '班表預估',
    updated: (minutes: number) => (minutes < 1 ? '剛更新' : `${minutes} 分鐘前更新`),
    headingTo: (stop: number) => `前往第 ${stop} 站`,
    moving: '行駛中',
    near: (place: string) => `${place}附近`,
    estimateNote: '依班表推算的位置，不是 GPS 即時位置',
    liveNote: (agency: string, updated: string) => `${agency} GPS · ${updated}`,
    agencies: { 'new-taipei': '新北市環保局', taichung: '臺中市環保局' },
    viewTruckRoute: (route: string) => `查看 ${route} 的路線`,
  },

  stop: {
    arriveLeave: (arrive: string, leave: string) => `${arrive} 抵達 · ${leave} 離開`,
    position: (stop: number, total: number) => `第 ${stop}/${total} 站`,
    pinLabel: (stop: number, village: string, time: string) => [`第 ${stop} 站`, village, time].filter(Boolean).join(' '),
    viewRoute: '查看路線',
    navigate: '導航',
    star: '收藏此站點',
    unstar: '取消收藏',
    share: '分享此站點',
    noGeolocation: '你的瀏覽器不支援定位功能',
    locateFailed: '無法取得目前位置，請確認已開啟瀏覽器的定位權限',
  },

  /** Street trash bins layer (Taipei's 行人專用清潔箱 open data) */
  bins: {
    show: '顯示行人清潔箱',
    hide: '隱藏行人清潔箱',
    streetTitle: '行人專用清潔箱',
    venueTitle: '場域清潔箱',
    venueCount: (count: number) => `共 ${count} 處`,
    venueNote: '由場域自行設置，位置為場域概略位置',
    householdBan: '嚴禁投入家用垃圾，違者重罰新臺幣 6,000 元',
    legend: '行人清潔箱',
    taipeiOnly: '行人清潔箱目前僅有臺北市資料',
    cardTip: '點地圖左側的清潔箱按鈕，可隨時隱藏或重新顯示這個圖層',
    hideLayer: '隱藏清潔箱',
    reenableHint: '已隱藏清潔箱，點這個按鈕可重新顯示',
    dismiss: '知道了',
    discover: (count: number) => `這附近有 ${count} 個行人清潔箱`,
    showAction: '顯示',
    notNow: '不用了',
  },

  starred: {
    title: '收藏站點',
    close: '關閉收藏列表',
    empty: '尚未收藏任何站點',
    emptyHint: '點選地圖上的站點並按星號即可加入收藏',
    truckHeadingHere: '車正前往這站',
    truckAt: (truckStop: number, thisStop: number) => `車在第 ${truckStop} 站 · 這站是第 ${thisStop} 站`,
    truckHeading: (truckStop: number, thisStop: number) => `車往第 ${truckStop} 站 · 這站是第 ${thisStop} 站`,
  },

  /** Weekly reminders through the visitor's own calendar app (src/utils/calendar.ts) */
  calendar: {
    add: '加到行事曆',
    menuTitle: '每週提醒',
    google: 'Google 日曆',
    ics: 'Apple / Outlook 行事曆（.ics）',
    hint: (minutes: number) => `.ics 會在到達前 ${minutes} 分鐘提醒；Google 日曆依你的預設通知。`,
    eventTitle: (name: string) => `垃圾車 · ${name}`,
    scheduleLine: (type: string, days: string) => `${type}：${days}`,
    route: (route: string) => `路線：${route}`,
    holidayNote: '國定假日與春節期間可能調整收運，請以各縣市環保局公告為準。',
    downloaded: '已下載行事曆檔案',
  },

  share: {
    copied: '已複製站點連結',
    copyFailed: '無法複製連結',
    title: '垃圾車地圖 · 停靠點資訊',
    text: (pointName: string) => `查看垃圾車停靠點：${pointName}`,
    shared: '已分享',
    cancelled: '已取消分享',
  },

  reload: {
    offlineReady: '已完成離線快取，沒網路也能查詢站點！',
    updateAvailable: '有新版本可用，重新載入即可更新。',
    updateNow: '立即更新',
    close: '關閉',
  },

  install: {
    close: '關閉安裝提示',
    title: '加到手機主畫面',
    subtitle: '像 App 一樣快速開啟，支援離線查詢',
    benefitLaunch: '從主畫面一鍵開啟，免開瀏覽器',
    benefitOffline: '自動快取資料，沒網路也能查時刻表',
    benefitFullscreen: '全螢幕地圖介面，視野更清爽',
    installing: '安裝中…',
    install: '立即安裝',
    later: '稍後',
    supported: '支援 Android 版 Chrome、Edge 與 Samsung 瀏覽器',
  },

  about: {
    label: '關於本站',
    intro: (cities: string) => `收錄${cities}的垃圾車及資源回收車停靠點、清運路線與到達時間，幫你輕鬆掌握出門倒垃圾的時間。`,
    welcomeLink: '新手介紹頁（繁中 / EN / 日本語 / 한국어）',
    close: '關閉關於視窗',
    statLoaded: (count: string) => `已載入 ${count} 個停靠點`,
    statActive: (count: string) => `收運中 ${count} 站`,
    statUpcoming: (count: string) => `即將抵達 ${count} 站`,
    statOffline: '支援離線瀏覽與深色模式',
    featuresTitle: '功能特色',
    features: [
      { title: '六縣市資料每週同步', body: '每週自動同步各縣市政府與環境部公開資料，涵蓋超過 8 萬個清運停靠點。' },
      { title: '到站時間快速篩選', body: '可依「現在」、「30 分鐘內」、「1 小時內」或「3 小時內」篩選，一眼看清正在收運或即將抵達的班次。' },
      { title: '搜尋、收藏與分享', body: '輸入行政區、里別、路名或路線即可找站；常去的停靠點可加入收藏，也能複製連結分享給家人與鄰居。' },
      { title: '安裝成 App · 離線可用', body: '支援深淺色模式與衛星地圖；加到手機主畫面後即可像 App 一樣使用，沒網路也能查時刻表。' },
    ],
    howTitle: '使用方式',
    howSteps: (cities: string) => [
      `選擇所在縣市（${cities}），或點選地圖左側定位按鈕移至目前位置。`,
      '在上方搜尋欄輸入行政區、里別、路名或路線名稱，快速找到住家附近的停靠點。',
      '點選時間篩選按鈕，過濾出正在收運或即將抵達的班次。',
      '點擊地圖上的站點查看抵達與離開時間，並可開啟 Google 地圖導航、加入收藏或分享連結。',
      '在站點卡片點「查看路線」，或展開「路線列表」，可查看整條路線的停靠站順序與收運車的預估位置。',
    ],
    sourcesTitle: '資料來源與更新',
    sourcesBody:
      '本站整合各縣市政府及環境部環境管理署公開資料（依政府網站資料開放宣告與開放資料授權條款使用），每週透過 GitHub Actions 自動檢查，有更新時重新整理並部署。台中市、高雄市、彰化縣與雲林縣的部分站點經內政部 TGOS 地理編碼服務轉換座標，以提升地圖定位準確度。',
    sources: {
      taipei: '台北市政府資料開放平台：垃圾車收集點資料集',
      'new-taipei': '新北市政府資料開放平台：垃圾車與資源回收車路線',
      keelung: '基隆市環境保護局：基隆垃圾車來了清運路線查詢網',
      taoyuan: '桃園市政府環境管理處：垃圾清運路線即時查詢系統',
      hsinchu: '新竹市環境保護局：新竹市清運車便民查詢網',
      taichung: '台中市政府資料開放平台：定時定點垃圾收運地點',
      kaohsiung: '高雄市政府資料開放平台：垃圾車清運路線與點位',
      changhua: '環境部環境管理署全國垃圾車清運路線查詢網：彰化縣清運路線與停靠點',
      yunlin: '環境部環境管理署全國垃圾車清運路線查詢網：雲林縣清運路線與停靠點',
    } satisfies Record<City, string> as Record<City, string>,
    liveSources: {
      'new-taipei': '新北市政府資料開放平台：垃圾清運車輛所在位置（即時 GPS）',
      taichung: '台中市政府資料開放平台：垃圾清運及資源回收車動態資訊（即時 GPS）',
    },
    liveNote: '其他縣市未公開垃圾車即時位置，地圖上的車輛是依班表推算的預估位置。',
    tgos: '內政部地理資訊圖資雲服務平台（TGOS）：地理編碼服務',
    tgosNote: '（台中市、高雄市、彰化縣、雲林縣地址座標轉換）',
    binSource: '臺北市資料大平臺：臺北市行人專用清潔箱',
    updatedAt: (date: string) => `（資料更新於 ${date}）`,
    faqTitle: '常見問題',
    faq: [
      {
        q: '資料多久更新一次？時間準確嗎？',
        a: '系統每週自動同步各縣市政府與環境部公開資料並更新網站。垃圾車實際抵達時間可能因當日路況、天候或清運量而有幾分鐘的落差，建議提早到站等候。地圖上的收運車位置是依時刻表推算，並非即時 GPS。',
      },
      {
        q: '支援離線查看或到站通知嗎？',
        a: '將網站「加到手機主畫面」後，系統會在背景自動快取縣市資料，即使沒有網路也能查看停靠點與時刻表。你也可以把常用站點加入「收藏」方便快速查閱；在站點卡片點「加到行事曆」，即可把每週收運時間加入 Google 日曆或 Apple / Outlook 行事曆，由手機行事曆提醒你。',
      },
    ],
    authorsTitle: '作者與貢獻者',
    author: '作者：',
    contributors: '貢獻者：',
    supportTitle: '支持這個專案',
    reportPrompt: '發現站點資料有誤，或希望支援其他縣市？歡迎至 GitHub 回報。',
    reportLink: '前往 GitHub 回報',
    supportBody: '如果這個小工具幫你省下了追垃圾車的時間，歡迎請作者喝杯咖啡！你的支持是持續維護與擴充新縣市的最大動力。',
  },
};

export type Messages = typeof zhTW;
