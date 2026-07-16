/**
 * Модуль состояния и хранения данных приложений Помощник ТП (DB)
 */

export interface PointSynonym {
    name: string;
    route?: string;
    isTransit?: boolean;
    address?: string;
    landmark?: string;
}

export interface PointRecord {
    id: string;
    name: string;
    route: string;
    isTransit?: boolean;
    address?: string;
    landmark?: string;
    synonyms?: PointSynonym[];
}

export interface DraftItem {
    id: number;
    name: string;
    route: string;
    amounts: string;
    isTransit?: boolean;
    isDiff?: boolean;
    factAddr: string;
    note?: string;
    address?: string;
    landmark?: string;
    isSentOp?: boolean;
}

export interface ArchiveRecord {
    id: number;
    date: string;
    items: DraftItem[];
    rawDate?: string;
}

export interface ContactRecord {
    id: number;
    name: string;
    phone: string;
}

export interface ContactsState {
    operator: ContactRecord[];
    expeditor: ContactRecord[];
}

export interface OriginalContext {
    hasRule: boolean;
    route: string | null;
    isTransit: boolean | null;
    isDiff: boolean | null;
    factAddr: string | null;
    address: string;
    landmark: string;
}

export interface AppState {
    draft: DraftItem[];
    archive: ArchiveRecord[];
    pointsDB: PointRecord[];
    refRoutes: string[];
    refNotes: string[];
    routeHints: Record<string, string>;
    stash: DraftItem[];
    contacts: ContactsState;
    editingId: number | null;
    archiveEditId: number | null;
    originalContext: OriginalContext;
}

// Глобальное состояние приложения
export const state: AppState = {
    draft: [],
    archive: [],
    pointsDB: [],
    refRoutes: [],
    refNotes: [],
    routeHints: {},
    stash: [],
    contacts: { operator: [], expeditor: [] },
    editingId: null,
    archiveEditId: null,
    originalContext: {
        hasRule: false,
        route: null,
        isTransit: null,
        isDiff: null,
        factAddr: null,
        address: '',
        landmark: ''
    }
};

// Временные переменные для менеджеров и обработки зажиманий
export const tempState = {
    pressTimer: null as any,
    isLongPress: false,
    tempHints: {} as Record<string, string>,
    tempContacts: { operator: [], expeditor: [] } as ContactsState,
    tempPointsDB: [] as PointRecord[],
    tempSynonyms: [] as PointSynonym[],
    tempUnlinked: [] as PointSynonym[],
    currentBindRoute: '',
    deferredPrompt: null as any,
    // Переменные драг-н-дропа
    dragTimer: null as any,
    dragClone: null as HTMLElement | null,
    dragSrcEl: null as HTMLElement | null,
    isDrag: false,
    startX: 0,
    startY: 0,
    lastTouchY: 0,
    scrollInterval: null as any,
    scrollSpeed: 0,
    // Навигация
    currentIndex: 0,
    isRestoring: false,
    isTicking: false,
    pressStartX: 0,
    pressStartY: 0,
    // Редактирование сущностей
    editingPointId: null as string | null,
    editingChildState: null as { parents: string[]; oldName: string } | null,
    editingRouteOldName: null as string | null,
    editingNoteOldName: null as string | null,
    editingContactType: 'operator' as 'operator' | 'expeditor',
    editingContactId: null as number | null
};

// Константы по умолчанию
export const DEFAULTS = {
    routes: ["1/1", "2/1", "4/3", "4/4", "СЗ"],
    notes: ["Тасбугет", "Кольцевая", "КазГюа", "Центр", "Вонючка", "КБИ"]
};

export const DEFAULT_HINTS: Record<string, string> = {
    "1/1": "ЦЕНТР, ЖАЙНА, МЕРЕЙ, АКМЕЧЕТЬ, ЗУБЕНКА, ПЕРОН",
    "2/1": "АРАЙ, ШҰГЫЛА, 1000 МЕЛОЧЕЙ, УНИВЕРСАМ, ДЭУ, НАБЕРЕЖНАЯ, ОМЦ, НАЛОГОВАЯ, ЛЕВЫЙ БЕРЕГ, АВТОВОКЗАЛ, ДИАГНОСТИКА, ЕВРАЗИЯ",
    "4/3": "ТОРАЙГЫРОВА, ТИТОВ, ГАГАРИН, ШАНХАЙ, КОММУНИЗМ, КБИ, БЕЛКӨЛ, КОМСОМОЛ, АЛЬ-ФАРАБИ",
    "4/4": "НОВОСТРОЙКА, ВЗЛЕТКА, ҚОРҚЫТ-АТА, ТӨЛЕ БИ, КИРОВ, НАУРЫЗ, НОВЫЙ БАЗАР, НОВ.МЕЧЕТЬ, АГРОПРОМ, ТАСБӨГЕТ, ЗАВОДСКАЯ, САЯХАТ, САБАЛАҚ, СЫҒАНАҚ, АНА МЕН БАЛА, ИППОДРОМ",
    "СЗ": "САМОВЫВОЗ"
};

export const RU_MAP: Record<string, string> = {
    'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'e', 'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y',
    'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f',
    'х': 'h', 'ц': 'c', 'ч': 'ch', 'ш': 'sh', 'щ': 'sch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya'
};

export const getSearchCode = (str: string): string => {
    if (!str) return "";
    return str.toLowerCase().split('').map(c => RU_MAP[c] || c).join('')
        .replace(/x/g, 'h')
        .replace(/h/g, 'g')
        .replace(/[cq]/g, 'k')
        .replace(/ck/g, 'k')
        .replace(/[yj]/g, 'i')
        .replace(/z/g, 's')
        .replace(/ph/g, 'f')
        .replace(/[^a-z0-9]/g, '');
};

export const DB = {
    get: (key: string, def: any = []) => {
        try {
            return JSON.parse(localStorage.getItem(key)!) || def;
        } catch {
            return def;
        }
    },
    set: (key: string, val: any) => localStorage.setItem(key, JSON.stringify(val))
};

export const parseList = (val: string): string[] => {
    return val.split(',').map(s => s.trim()).filter(Boolean);
};

export function loadData() {
    state.draft = DB.get('tp_currentDraft');
    state.archive = DB.get('tp_tradeArchive');
    state.pointsDB = DB.get('tp_pointsDB');
    state.refRoutes = DB.get('tp_myRoutes', DEFAULTS.routes);
    state.refNotes = DB.get('tp_myNotes', DEFAULTS.notes);
    state.routeHints = DB.get('tp_routeHints', DEFAULT_HINTS);
    state.stash = DB.get('tp_stash');
    state.contacts = DB.get('tp_contacts', { operator: [], expeditor: [] });
}

export function saveData() {
    DB.set('tp_currentDraft', state.draft);
    DB.set('tp_tradeArchive', state.archive);
    DB.set('tp_pointsDB', state.pointsDB);
    DB.set('tp_myRoutes', state.refRoutes);
    DB.set('tp_myNotes', state.refNotes);
    DB.set('tp_routeHints', state.routeHints);
    DB.set('tp_stash', state.stash);
    DB.set('tp_contacts', state.contacts);
}
