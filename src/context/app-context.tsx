'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode, useRef } from 'react';
import {
    ref,
    onValue,
    set,
    update,
    remove,
    push,
    get,
    query,
    orderByChild,
    startAt,
    endAt,
    limitToFirst,
    equalTo,
    orderByKey,
    type Database,
} from 'firebase/database';
import { getFirebaseServices } from '@/lib/firebase';
import { setupPushNotifications } from '@/lib/push';
import { onAuthStateChanged, User as FirebaseUser, type Auth } from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';
import { useI18n, type TranslationKey, type TranslateVars } from '@/lib/i18n';
import { format, startOfDay } from 'date-fns';
import { getEffectiveTerminationDate, withEffectiveTerminationDate, getRestoreUpdates, isFormerEmployee } from '@/lib/employee-status';
import type {
    Employee,
    AllConfig,
    Absence,
    AbsenceType,
    AbsenceRecord,
    CirculationCard,
    FingerprintAppointment,
    ClothingIssuance,
    AppNotification,
    ConfigType,
    Order,
    JobTitleClothingSet,
    StatsSnapshot,
    AuthUser,
    User,
    UserRole,
    EmailTemplate,
    EmailLog,
    Car,
    Note,
} from '@/lib/types';
import type { TransferRecord } from '@/lib/przyjecia-historia';
import { DEFAULT_ABSENCE_TYPE, getAbsenceType } from '@/lib/absence-types';


const STORAGE_KEYS = {
  employees: 'strumet_employees',
  cars: 'strumet_cars',
  config: 'strumet_config',
  users: 'strumet_users',
  absences: 'strumet_absences',
  notifications: 'strumet_notifications',
  statsHistory: 'strumet_statsHistory',
  absenceRecords: 'strumet_absenceRecords',
  circulationCards: 'strumet_circulationCards',
  clothingIssuances: 'strumet_clothingIssuances',
  fingerprintAppointments: 'strumet_fingerprintAppointments',
  emailTemplates: 'strumet_emailTemplates',
  emailLogs: 'strumet_emailLogs',
  notes: 'strumet_notes',
  transfers: 'strumet_transfers',
};

const loadFromStorage = (key: string): any | null => {
  if (typeof window === 'undefined') return null;
  try {
    const item = localStorage.getItem(key);
    if (item) return JSON.parse(item);
  } catch {
    // ignore parse errors
  }
  return null;
};

/** Usuwa dane kadrowe zapisane w tej przeglądarce (np. po wcześniejszym logowaniu redaktora). */
const clearStorage = () => {
  if (typeof window === 'undefined') return;
  try {
    Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
  } catch {
    // ignore storage errors
  }
};

const saveToStorage = (key: string, data: any) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore storage errors (e.g. quota exceeded)
  }
};

const objectToArray = (obj: Record<string, any> | undefined | null): any[] => {
  return obj ? Object.keys(obj).map(key => ({ id: key, ...obj[key] })) : [];
};

function normalizeName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, ' ');
}

function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      matrix[i][j] =
        b.charAt(i - 1) === a.charAt(j - 1)
          ? matrix[i - 1][j - 1]
          : Math.min(
              matrix[i - 1][j - 1] + 1,
              matrix[i][j - 1] + 1,
              matrix[i - 1][j] + 1
            );
    }
  }
  return matrix[b.length][a.length];
}

function findBestFuzzyMatch(
  employees: any[],
  inputName: string,
  maxDistance = 2
): any | undefined {
  let bestMatch: any | undefined;
  let bestDistance = Infinity;
  const normalizedInput = normalizeName(inputName);

  for (const emp of employees) {
    const normalizedEmp = normalizeName(emp.fullName || '');
    if (Math.abs(normalizedEmp.length - normalizedInput.length) > maxDistance) continue;
    const dist = levenshteinDistance(normalizedEmp, normalizedInput);
    if (dist <= maxDistance && dist < bestDistance) {
      bestDistance = dist;
      bestMatch = emp;
    }
  }
  return bestMatch;
}

const dedupeByName = <T extends { name: string }>(arr: T[]): T[] => {
  const seen = new Set<string>();
  return arr.filter(item => {
    if (seen.has(item.name)) {
      console.warn(`[config] Duplicate entry dropped: "${item.name}" (id: ${(item as any).id})`);
      return false;
    }
    seen.add(item.name);
    return true;
  });
};

interface FirebaseServices {
    db: Database;
    auth: Auth;
}

interface AppContextType {
    employees: Employee[];
    cars: Car[];
    users: User[];
    absences: Absence[];
    config: AllConfig;
    notifications: AppNotification[];
    statsHistory: StatsSnapshot[];
    absenceRecords: AbsenceRecord[];
    circulationCards: CirculationCard[];
    clothingIssuances: ClothingIssuance[];
    fingerprintAppointments: FingerprintAppointment[];
    /** Dziennik zmian działu i stanowiska (ścieżka `transfery`). */
    transfers: TransferRecord[];
    emailTemplates: EmailTemplate[];
    emailLogs: EmailLog[];
    notes: Note[];
    isLoading: boolean;
    voiceDataReady: boolean;
    isHistoryLoading: boolean;
    handleSaveEmployee: (employeeData: Employee) => Promise<boolean>;
    handleTerminateEmployee: (employeeId: string, employeeFullName: string, options?: { terminationDate?: string; terminationReason?: string }) => Promise<boolean>;
    handleRestoreEmployee: (employeeId: string, employeeFullName: string) => Promise<boolean>;
    handleEndVacation: (employeeId: string, employeeFullName: string) => Promise<boolean>;
    handleDeleteEmployeePermanently: (employeeId: string) => Promise<boolean>;
    handleSaveCar: (carData: Car) => Promise<boolean>;
    handleTerminateCar: (carId: string) => Promise<boolean>;
    handleRestoreCar: (carId: string) => Promise<boolean>;
    handleDeleteCarPermanently: (carId: string) => Promise<boolean>;
    handleDeleteAllHireDates: () => Promise<void>;
    handleUpdateHireDates: (updates: { fullName: string; hireDate: string }[]) => Promise<void>;
    handleUpdateContractEndDates: (updates: { fullName: string; contractEndDate: string }[]) => Promise<void>;
    handleDeleteAllEmployees: () => Promise<void>;
    handleRestoreAllTerminatedEmployees: () => Promise<void>;
    /** Ustawia status „wysłano na Viber” dla zwolnionych (jednego lub wielu) — plakietka robi się zielona. */
    handleSetViberSent: (employeeIds: string[], sent: boolean) => Promise<boolean>;
    addConfigItems: (configType: ConfigType, items: string[]) => Promise<void>;
    updateConfigItem: (configType: ConfigType, itemId: string, newName: string) => Promise<void>;
    removeConfigItem: (configType: ConfigType, itemId: string) => Promise<void>;
    handleSaveJobTitleClothingSet: (jobTitleId: string, description: string) => Promise<void>;
    handleSaveGmailCredentials: (user: string, pass: string) => Promise<void>;
    handleSaveSmtpSettings: (settings: {
        host: string;
        port: number;
        secure: boolean;
        user: string;
        pass: string;
        fromName: string;
    }) => Promise<void>;
    handleUpdateUserRole: (userId: string, newRole: UserRole) => Promise<void>;
    addAbsence: (employeeId: string, date: string, type?: AbsenceType) => Promise<void>;
    updateAbsenceType: (absenceId: string, type: AbsenceType) => Promise<void>;
    deleteAbsence: (absenceId: string) => Promise<void>;
    addAbsenceRecord: (record: Omit<AbsenceRecord, 'id'>) => Promise<void>;
    deleteAbsenceRecord: (recordId: string) => Promise<void>;
    addCirculationCard: (employeeId: string, employeeFullName: string) => Promise<CirculationCard | null>;
    addFingerprintAppointment: (appointment: Omit<FingerprintAppointment, 'id'>) => Promise<void>;
    deleteFingerprintAppointment: (appointmentId: string) => Promise<void>;
    addClothingIssuance: (issuance: Omit<ClothingIssuance, 'id'>) => Promise<ClothingIssuance | null>;
    deleteClothingIssuance: (issuanceId: string) => Promise<void>;
    addOrder: (order: Omit<Order, 'id' | 'createdAt'>) => Promise<void>;
    updateOrder: (order: Order) => Promise<void>;
    deleteOrder: (orderId: string) => Promise<void>;
    addEmailTemplate: (template: Omit<EmailTemplate, 'id'>) => Promise<string | null>;
    updateEmailTemplate: (templateId: string, updates: Partial<EmailTemplate>) => Promise<void>;
    deleteEmailTemplate: (templateId: string) => Promise<void>;
    addEmailLog: (log: Omit<EmailLog, 'id'>) => Promise<void>;
    updateRecipientEmails: (emails: string[]) => Promise<boolean>;
    saveNote: (note: Omit<Note, 'id' | 'createdAt' | 'read' | 'lastReminderSentAt'>) => Promise<void>;
    updateNote: (id: string, data: Partial<Note>) => Promise<void>;
    deleteNote: (id: string) => Promise<void>;
    markNoteAsRead: (id: string) => Promise<void>;
    currentUser: AuthUser | null;
    isAdmin: boolean;
    isEditor: boolean;
    logAudit: (action: string, details: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider = ({ children }: { children: ReactNode }) => {
    const { toast } = useToast();
    // Stabilna funkcja tłumacząca — nie zmienia tożsamości callbacków przy zmianie języka
    const { t } = useI18n();
    const tRef = useRef(t);
    tRef.current = t;
    const tr = useCallback((key: TranslationKey, vars?: TranslateVars) => tRef.current(key, vars), []);

    const [employees, setEmployees] = useState<Employee[]>([]);
    const [cars, setCars] = useState<Car[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [absences, setAbsences] = useState<Absence[]>([]);
    const [config, setConfig] = useState<AllConfig>({ departments: [], jobTitles: [], managers: [], nationalities: [], clothingItems: [], terminationReasons: [], jobTitleClothingSets: [], gmailUser: '', gmailAppPassword: '' });
    const [notifications, setNotifications] = useState<AppNotification[]>([]);
    const [statsHistory, setStatsHistory] = useState<StatsSnapshot[]>([]);
    const [absenceRecords, setAbsenceRecords] = useState<AbsenceRecord[]>([]);
    const [circulationCards, setCirculationCards] = useState<CirculationCard[]>([]);
    const [clothingIssuances, setClothingIssuances] = useState<ClothingIssuance[]>([]);
    const [fingerprintAppointments, setFingerprintAppointments] = useState<FingerprintAppointment[]>([]);
    const [transfers, setTransfers] = useState<TransferRecord[]>([]);
    const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>([]);
    const [emailLogs, setEmailLogs] = useState<EmailLog[]>([]);
    const [notes, setNotes] = useState<Note[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [voiceDataReady, setVoiceDataReady] = useState(false);
    const [isHistoryLoading, setIsHistoryLoading] = useState(true);
    const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
    const [services, setServices] = useState<FirebaseServices | null>(null);
    
    const dataLoadedRef = useRef<Set<string>>(new Set());
    const authInitializedRef = useRef(false);
    const pushInitializedRef = useRef(false);
    // Zwolnieni (planowana data minęła) bez zapisanej daty zwolnienia — uzupełniamy ją w bazie (admin).
    const missingTerminationDatesRef = useRef<{ id: string; date: string }[]>([]);

    const isAdmin = currentUser?.role === 'admin';
    const isEditor = currentUser?.role === 'editor';

    const logAudit = useCallback(async (action: string, details: string): Promise<void> => {
        if (!services) return;
        const { db } = services;
        try {
            const newRef = push(ref(db, 'auditLog'));
            await set(newRef, {
                at: new Date().toISOString(),
                user: currentUser?.email || 'nieznany',
                action,
                details,
            });
        } catch (error) {
            console.error('[logAudit] Error:', error);
        }
    }, [services, currentUser]);

    // Administrator uzupełnia w bazie brakujące daty zwolnienia (= planowana data) osób, które już odeszły.
    // Zapisujemy wyłącznie pole terminationDate; kolejka jest czyszczona przed zapisem (brak pętli).
    useEffect(() => {
        if (!services || !isAdmin || !currentUser) return;
        const queue = missingTerminationDatesRef.current;
        if (queue.length === 0) return;
        missingTerminationDatesRef.current = [];
        const updates: Record<string, string> = {};
        queue.forEach(({ id, date }) => { updates[`/employees/${id}/terminationDate`] = date; });
        update(ref(services.db), updates)
            .then(() => void logAudit('Automatyczna data zwolnienia', `Uzupełniono datę zwolnienia (= planowana) dla ${queue.length} pracowników`))
            .catch(error => console.error('[terminationDate] Auto-fill error:', error));
    }, [employees, services, isAdmin, currentUser, logAudit]);

    useEffect(() => {
        const services = getFirebaseServices();
        if (!services) return;
        const { auth, db } = services;
        setServices({ auth, db });

        let unsubscribeRole: (() => void) | null = null;

        const unsubscribeAuth = onAuthStateChanged(auth, async (user: FirebaseUser | null) => {
            authInitializedRef.current = true;
            if (unsubscribeRole) {
                unsubscribeRole();
                unsubscribeRole = null;
            }
            if (user) {
                const userRoleRef = ref(db, `users/${user.uid}/role`);
                unsubscribeRole = onValue(userRoleRef, (snapshot) => {
                    const role = snapshot.val() as UserRole || 'guest';
                    setCurrentUser({ uid: user.uid, email: user.email, role });
                    // Nie ustawiaj isLoading tutaj - zostanie to ustawione gdy dane się załadują
                    if ((role === 'admin' || role === 'editor') && !pushInitializedRef.current) {
                        pushInitializedRef.current = true;
                        void setupPushNotifications(user.uid);
                    }
                });
            } else {
                setCurrentUser(null);
                setIsLoading(false); // User is not logged in
            }
        });

        return () => {
            if (unsubscribeRole) unsubscribeRole();
            unsubscribeAuth();
        };
    }, []);

    useEffect(() => {
        // Gość nie czyta bazy (blokują to też reguły): jego jedyny ekran bierze dane z /api/public/harmonogram.
        const isGuest = !!currentUser && currentUser.role !== 'admin' && currentUser.role !== 'editor';
        if (isGuest) clearStorage();
        if (!services || !currentUser || isGuest) {
            setVoiceDataReady(false);
            setEmployees([]);
            setCars([]);
            setUsers([]);
            setConfig({ departments: [], jobTitles: [], managers: [], nationalities: [], clothingItems: [], terminationReasons: [], jobTitleClothingSets: [], gmailUser: '', gmailAppPassword: '' });
            setAbsences([]);
            setNotifications([]);
            setStatsHistory([]);
            setAbsenceRecords([]);
            setCirculationCards([]);
            setClothingIssuances([]);
            setFingerprintAppointments([]);
            setTransfers([]);
            setEmailTemplates([]);
            setEmailLogs([]);
            setNotes([]);
            if (authInitializedRef.current) {
                setIsLoading(false);
            }
            return;
        }

        // 1. Load from localStorage instantly
        const cachedEmployees = loadFromStorage(STORAGE_KEYS.employees);
        const cachedCars = loadFromStorage(STORAGE_KEYS.cars);
        const cachedConfig = loadFromStorage(STORAGE_KEYS.config);
        const cachedUsers = loadFromStorage(STORAGE_KEYS.users);
        const cachedAbsences = loadFromStorage(STORAGE_KEYS.absences);
        const cachedNotifications = loadFromStorage(STORAGE_KEYS.notifications);
        const cachedStatsHistory = loadFromStorage(STORAGE_KEYS.statsHistory);
        const cachedAbsenceRecords = loadFromStorage(STORAGE_KEYS.absenceRecords);
        const cachedCirculationCards = loadFromStorage(STORAGE_KEYS.circulationCards);
        const cachedClothingIssuances = loadFromStorage(STORAGE_KEYS.clothingIssuances);
        const cachedFingerprintAppointments = loadFromStorage(STORAGE_KEYS.fingerprintAppointments);

        if (cachedEmployees) setEmployees(cachedEmployees.map((e: Employee) => withEffectiveTerminationDate(e)));
        if (cachedCars) setCars(cachedCars);
        if (cachedConfig) {
            setConfig({
                departments: dedupeByName(cachedConfig.departments || []),
                jobTitles: dedupeByName(cachedConfig.jobTitles || []),
                managers: dedupeByName(cachedConfig.managers || []),
                nationalities: dedupeByName(cachedConfig.nationalities || []),
                clothingItems: cachedConfig.clothingItems || [],
                terminationReasons: dedupeByName(cachedConfig.terminationReasons || []),
                jobTitleClothingSets: cachedConfig.jobTitleClothingSets || [],
                gmailUser: cachedConfig.gmailUser || '',
                gmailAppPassword: cachedConfig.gmailAppPassword || '',
            });
        }
        if (cachedUsers) setUsers(cachedUsers);
        if (cachedAbsences) setAbsences(cachedAbsences);
        if (cachedNotifications) setNotifications(cachedNotifications);
        if (cachedStatsHistory) setStatsHistory(cachedStatsHistory);
        if (cachedAbsenceRecords) setAbsenceRecords(cachedAbsenceRecords);
        if (cachedCirculationCards) setCirculationCards(cachedCirculationCards);
        if (cachedClothingIssuances) setClothingIssuances(cachedClothingIssuances);
        if (cachedFingerprintAppointments) setFingerprintAppointments(cachedFingerprintAppointments);
        const cachedTransfers = loadFromStorage(STORAGE_KEYS.transfers);
        if (cachedTransfers) setTransfers(cachedTransfers);
        const cachedEmailTemplates = loadFromStorage(STORAGE_KEYS.emailTemplates);
        const cachedEmailLogs = loadFromStorage(STORAGE_KEYS.emailLogs);
        if (cachedEmailTemplates) setEmailTemplates(cachedEmailTemplates);
        if (cachedEmailLogs) setEmailLogs(cachedEmailLogs);

        // If we have cached essential data, show UI immediately
        const hasCachedEssential = cachedEmployees && cachedConfig;
        if (hasCachedEssential) {
            setIsLoading(false);
        } else {
            setIsLoading(true);
        }
        if (cachedStatsHistory) {
            setIsHistoryLoading(false);
        }

        dataLoadedRef.current.clear();
        setVoiceDataReady(false);
        const voiceLoadedPaths = new Set<string>();
        const { db } = services;

        const dataRefs = [
            {
                path: "cars",
                setter: (data: any) => {
                    const arr = objectToArray(data);
                    setCars(arr);
                    saveToStorage(STORAGE_KEYS.cars, arr);
                    dataLoadedRef.current.add('cars');
                },
                essential: false,
            },
            {
                path: "employees",
                setter: (data: any) => {
                    const arr = objectToArray(data);
                    // Data zwolnienia = planowana, gdy osoba jest już zwolniona, a faktycznej daty brak.
                    const today = startOfDay(new Date());
                    missingTerminationDatesRef.current = arr
                        .filter((e: Employee) => !e.terminationDate)
                        .map((e: Employee) => ({ id: e.id, date: getEffectiveTerminationDate(e, today) }))
                        .filter((x: { id: string; date?: string }): x is { id: string; date: string } => !!x.date);
                    setEmployees(arr.map((e: Employee) => withEffectiveTerminationDate(e, today)));
                    saveToStorage(STORAGE_KEYS.employees, arr);
                    dataLoadedRef.current.add('employees');
                },
                essential: true,
            },
            {
                path: "users",
                setter: (data: any) => {
                    const arr = objectToArray(data);
                    setUsers(arr);
                    saveToStorage(STORAGE_KEYS.users, arr);
                    dataLoadedRef.current.add('users');
                },
                essential: false,
            },
            {
                path: "absences",
                setter: (data: any) => {
                    const arr = objectToArray(data);
                    setAbsences(arr);
                    saveToStorage(STORAGE_KEYS.absences, arr);
                    dataLoadedRef.current.add('absences');
                },
                essential: false,
            },
            {
                path: "notifications",
                setter: (data: any) => {
                    const arr = objectToArray(data);
                    setNotifications(arr);
                    saveToStorage(STORAGE_KEYS.notifications, arr);
                    dataLoadedRef.current.add('notifications');
                },
                essential: false,
            },
            {
                path: "config",
                setter: (data: any) => {
                    const configData = data || {};
                    setConfig(prev => {
                        const updated = {
                            ...prev,
                            departments: dedupeByName(objectToArray(configData.departments)),
                            jobTitles: dedupeByName(objectToArray(configData.jobTitles)),
                            managers: dedupeByName(objectToArray(configData.managers)),
                            nationalities: dedupeByName(objectToArray(configData.nationalities)),
                            clothingItems: objectToArray(configData.clothingItems),
                            terminationReasons: dedupeByName(objectToArray(configData.terminationReasons)),
                            jobTitleClothingSets: objectToArray(configData.jobTitleClothingSets),
                        };
                        saveToStorage(STORAGE_KEYS.config, updated);
                        return updated;
                    });
                    dataLoadedRef.current.add('config');
                },
                essential: true,
            },
            {
                path: "configPrivate",
                setter: (data: any) => {
                    const privateData = data || {};
                    setConfig(prev => ({
                        ...prev,
                        gmailUser: privateData.gmailUser || '',
                        gmailAppPassword: privateData.gmailAppPassword || '',
                        recipientEmails: privateData.recipientEmails || [],
                        smtpHost: privateData.smtpHost || '',
                        smtpPort: privateData.smtpPort || '',
                        smtpSecure: privateData.smtpSecure ?? false,
                        smtpUser: privateData.smtpUser || '',
                        smtpPass: privateData.smtpPass || '',
                        fromName: privateData.fromName || '',
                    }));
                },
                essential: false,
            },
            {
                path: "absenceRecords",
                setter: (data: any) => {
                    const arr = objectToArray(data);
                    setAbsenceRecords(arr);
                    saveToStorage(STORAGE_KEYS.absenceRecords, arr);
                    dataLoadedRef.current.add('absenceRecords');
                },
                essential: false,
            },
            {
                path: "circulationCards",
                setter: (data: any) => {
                    const arr = objectToArray(data);
                    setCirculationCards(arr);
                    saveToStorage(STORAGE_KEYS.circulationCards, arr);
                    dataLoadedRef.current.add('circulationCards');
                },
                essential: false,
            },
            {
                path: "clothingIssuances",
                setter: (data: any) => {
                    const arr = objectToArray(data);
                    setClothingIssuances(arr);
                    saveToStorage(STORAGE_KEYS.clothingIssuances, arr);
                    dataLoadedRef.current.add('clothingIssuances');
                },
                essential: false,
            },
            {
                path: "fingerprintAppointments",
                setter: (data: any) => {
                    const arr = objectToArray(data);
                    setFingerprintAppointments(arr);
                    saveToStorage(STORAGE_KEYS.fingerprintAppointments, arr);
                    dataLoadedRef.current.add('fingerprintAppointments');
                },
                essential: false,
            },
            {
                path: "transfery",
                setter: (data: any) => {
                    const arr = objectToArray(data);
                    setTransfers(arr);
                    saveToStorage(STORAGE_KEYS.transfers, arr);
                    dataLoadedRef.current.add('transfery');
                },
                essential: false,
            },
            {
                path: "emailTemplates",
                setter: (data: any) => {
                    const arr = objectToArray(data);
                    setEmailTemplates(arr);
                    saveToStorage(STORAGE_KEYS.emailTemplates, arr);
                    dataLoadedRef.current.add('emailTemplates');
                },
                essential: false,
            },
            {
                path: "emailLogs",
                setter: (data: any) => {
                    const arr = objectToArray(data);
                    setEmailLogs(arr);
                    saveToStorage(STORAGE_KEYS.emailLogs, arr);
                    dataLoadedRef.current.add('emailLogs');
                },
                essential: false,
            },
            {
                path: "notes",
                setter: (data: any) => {
                    const arr = objectToArray(data).sort(
                        (a: Note, b: Note) => new Date(a.dueDate + 'T' + a.dueTime).getTime() - new Date(b.dueDate + 'T' + b.dueTime).getTime()
                    );
                    setNotes(arr);
                    saveToStorage(STORAGE_KEYS.notes, arr);
                    dataLoadedRef.current.add('notes');
                },
                essential: false,
            },
        ];

        const checkEssentialLoaded = () => {
            const essentialPaths = dataRefs.filter(r => r.essential).map(r => r.path);
            const loadedEssential = essentialPaths.filter(p => dataLoadedRef.current.has(p));
            return loadedEssential.length === essentialPaths.length;
        };

        const unsubscribes = dataRefs.map(({ path, setter, essential }) =>
            onValue(ref(db, path), snapshot => {
                setter(snapshot.val());
                if (path === 'employees' || path === 'absences' || path === 'fingerprintAppointments') {
                    voiceLoadedPaths.add(path);
                    if (voiceLoadedPaths.size === 3) setVoiceDataReady(true);
                }
                if (checkEssentialLoaded()) {
                    setIsLoading(false);
                }
            }, (error) => {
                console.error(`Firebase read error on path ${path}:`, error);
                if (essential) {
                    toast({ variant: 'destructive', title: tr('toasts.dataReadError'), description: tr('toasts.couldNotLoadDataFor', { path }) });
                }
                dataLoadedRef.current.add(path);
                if (checkEssentialLoaded()) {
                    setIsLoading(false);
                }
            })
        );
        
        const historyRef = ref(db, "statisticsHistory");
        unsubscribes.push(onValue(historyRef, snapshot => {
            const arr = objectToArray(snapshot.val()).sort((a:any, b:any) => new Date(b.id).getTime() - new Date(a.id).getTime());
            setStatsHistory(arr);
            saveToStorage(STORAGE_KEYS.statsHistory, arr);
            setIsHistoryLoading(false);
        }));

        return () => {
            unsubscribes.forEach(unsub => unsub());
        }
    }, [services, currentUser, toast]);


    const handleSaveCar = useCallback(async (carData: Car): Promise<boolean> => {
        if (!services) return false;
        const { db } = services;
        try {
            const { id, ...dataToSave } = carData;
            const finalData: { [key: string]: any } = { ...dataToSave };
            for (const key in finalData) {
                if (finalData[key] === undefined) {
                  finalData[key] = null;
                }
            }
            if (id) {
                await set(ref(db, `cars/${id}`), finalData);
                toast({ title: tr('common.success'), description: tr('toasts.carUpdated') });
            } else {
                const newCarRef = push(ref(db, 'cars'));
                await set(newCarRef, { ...finalData, status: 'active' });
                toast({ title: tr('common.success'), description: tr('toasts.carAdded') });
            }
            return true;
        } catch (error) {
            console.error("Error saving car: ", error);
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.carSaveFailed') });
            return false;
        }
    }, [services, toast]);

    const handleTerminateCar = useCallback(async (carId: string): Promise<boolean> => {
        if (!services) return false;
        const { db } = services;
        try {
            await update(ref(db, `cars/${carId}`), {
                status: 'history',
                dateTo: format(new Date(), 'yyyy-MM-dd')
            });
            toast({ title: tr('common.success'), description: tr('toasts.carToHistory') });
            return true;
        } catch (error) {
            console.error("Error terminating car: ", error);
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.statusFailed') });
            return false;
        }
    }, [services, toast]);

    const handleRestoreCar = useCallback(async (carId: string): Promise<boolean> => {
        if (!services) return false;
        const { db } = services;
        try {
            await update(ref(db, `cars/${carId}`), {
                status: 'active',
                dateTo: null
            });
            toast({ title: tr('common.success'), description: tr('toasts.carRestored') });
            return true;
        } catch (error) {
            console.error("Error restoring car:", error);
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.carRestoreFailed') });
            return false;
        }
    }, [services, toast]);

    const handleDeleteCarPermanently = useCallback(async (carId: string): Promise<boolean> => {
        if (!services) return false;
        const { db } = services;
        try {
            await remove(ref(db, `cars/${carId}`));
            toast({ title: tr('common.success'), description: tr('toasts.carDeleted') });
            return true;
        } catch (error) {
            console.error("Error deleting car: ", error);
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.carDeleteFailed') });
            return false;
        }
    }, [services, toast]);

    const handleSaveEmployee = useCallback(async (employeeData: Employee): Promise<boolean> => {
        if (!services) return false;
        const { db } = services;
        try {
            const { id, ...dataToSave } = employeeData;

            const status = dataToSave.status || 'aktywny';
            const status_fullName = `${status}_${dataToSave.fullName.toLowerCase()}`;

            // Zwolniony (lub minęła planowana data), a brak daty zwolnienia → bierzemy planowaną datę.
            const withTermination = withEffectiveTerminationDate({ ...dataToSave, id: id || '', status } as Employee);
            const finalData: { [key: string]: any } = { ...dataToSave, terminationDate: withTermination.terminationDate, status_fullName };

            for (const key in finalData) {
                if (finalData[key] === undefined) {
                  finalData[key] = null;
                }
            }

            if (id) {
                await set(ref(db, `employees/${id}`), finalData);
                // Dziennik transferów: zmiana działu lub stanowiska (best effort — nigdy nie blokuje zapisu).
                const prev = employees.find(e => e.id === id);
                const fromDept = prev?.department || '';
                const fromJob = prev?.jobTitle || '';
                const toDept = (dataToSave as { department?: string }).department || '';
                const toJob = (dataToSave as { jobTitle?: string }).jobTitle || '';
                if ((fromDept && fromDept !== toDept) || (fromJob && fromJob !== toJob)) {
                    try {
                        await push(ref(db, 'transfery'), {
                            employeeId: id,
                            fullName: finalData.fullName || '',
                            fromDepartment: fromDept,
                            fromJobTitle: fromJob,
                            toDepartment: toDept,
                            toJobTitle: toJob,
                            date: format(new Date(), 'yyyy-MM-dd'),
                            at: new Date().toISOString(),
                            by: currentUser?.email || 'nieznany',
                        });
                    } catch (transferError) {
                        console.error('[transfery] Error:', transferError);
                    }
                }
                toast({ title: tr('common.success'), description: tr('toasts.employeeUpdated') });
                void logAudit('Aktualizacja pracownika', finalData.fullName || id);
            } else {
                const newEmployeeRef = push(ref(db, 'employees'));
                await set(newEmployeeRef, { ...finalData, status: 'aktywny', status_fullName: `aktywny_${finalData.fullName.toLowerCase()}` });
                toast({ title: tr('common.success'), description: tr('toasts.employeeAdded') });
                void logAudit('Dodanie pracownika', finalData.fullName || '');
            }
            return true;
        } catch (error) {
            console.error("Error saving employee: ", error);
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.employeeSaveFailed') });
            return false;
        }
    }, [services, toast, logAudit, employees, currentUser]);

    const handleTerminateEmployee = useCallback(async (
        employeeId: string,
        employeeFullName: string,
        options?: { terminationDate?: string; terminationReason?: string }
    ): Promise<boolean> => {
        if (!services) return false;
        const { db } = services;
        try {
            const updates: Record<string, string> = {
                status: 'zwolniony',
                terminationDate: options?.terminationDate || format(new Date(), 'yyyy-MM-dd'),
                status_fullName: `zwolniony_${employeeFullName.toLowerCase()}`,
            };
            if (options?.terminationReason) updates.terminationReason = options.terminationReason;
            await update(ref(db, `employees/${employeeId}`), updates);
            toast({ title: tr('toasts.employeeTerminated'), description: tr('toasts.employeeTerminatedDesc') });
            void logAudit('Zwolnienie pracownika', employeeFullName);
            return true;
        } catch (error) {
            console.error("Error terminating employee: ", error);
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.employeeTerminateFailed') });
            return false;
        }
    }, [services, toast, logAudit]);

    const handleRestoreEmployee = useCallback(async (employeeId: string, employeeFullName: string): Promise<boolean> => {
        if (!services) {
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.firebaseNotReady') });
            return false;
        }
        const { db } = services;
        const previous = employees.find(e => e.id === employeeId);
        const updates = getRestoreUpdates({
            fullName: employeeFullName,
            plannedTerminationDate: previous?.plannedTerminationDate,
        });
        try {
            // Optimistic update: immediately update local state so UI reflects change
            setEmployees(prev => prev.map(e => {
                if (e.id !== employeeId) return e;
                const next: Employee = { ...e };
                for (const [key, value] of Object.entries(updates)) {
                    (next as any)[key] = value === null ? undefined : value;
                }
                return next;
            }));

            await update(ref(db, `employees/${employeeId}`), updates);
            toast({ title: tr('common.success'), description: tr('toasts.employeeRestored') });
            void logAudit('Przywrócenie pracownika', employeeFullName);
            return true;
        } catch (error) {
            console.error("[handleRestoreEmployee] Error:", error);
            // Rollback optimistic update on error
            if (previous) {
                setEmployees(prev => prev.map(e => (e.id === employeeId ? previous : e)));
            }
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.employeeRestoreFailed') });
            return false;
        }
    }, [services, toast, logAudit, employees]);

    const handleSetViberSent = useCallback(async (employeeIds: string[], sent: boolean): Promise<boolean> => {
        if (!services || employeeIds.length === 0) return false;
        const { db } = services;
        const ids = new Set(employeeIds);
        const previous = employees.filter(e => ids.has(e.id));
        // Optimistic update: plakietka od razu zmienia kolor
        setEmployees(prev => prev.map(e => (ids.has(e.id) ? { ...e, viberSent: sent } : e)));
        try {
            const updates: Record<string, boolean> = {};
            for (const id of ids) updates[`/employees/${id}/viberSent`] = sent;
            await update(ref(db), updates);
            const names = previous.map(e => e.fullName).join(', ');
            void logAudit(sent ? 'Wysłano na Viber' : 'Cofnięto: wysłano na Viber', ids.size === 1 ? names : `${ids.size} pracowników`);
            return true;
        } catch (error) {
            console.error('[handleSetViberSent] Error:', error);
            const byId = new Map(previous.map(e => [e.id, e]));
            setEmployees(prev => prev.map(e => byId.get(e.id) ?? e));
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.viberUpdateFailed') });
            return false;
        }
    }, [services, toast, logAudit, employees]);

    const handleEndVacation = useCallback(async (employeeId: string, employeeFullName: string): Promise<boolean> => {
        if (!services) {
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.firebaseNotReady') });
            return false;
        }
        const { db } = services;
        try {
            setEmployees(prev => prev.map(e =>
                e.id === employeeId
                    ? { ...e, vacationStartDate: undefined, vacationEndDate: undefined }
                    : e
            ));

            await update(ref(db, `employees/${employeeId}`), {
                vacationStartDate: null,
                vacationEndDate: null,
            });
            toast({ title: tr('common.success'), description: tr('toasts.vacationEnded') });
            void logAudit('Zakończenie urlopu', employeeFullName);
            return true;
        } catch (error) {
            console.error("[handleEndVacation] Error:", error);
            setEmployees(prev => prev.map(e =>
                e.id === employeeId
                    ? { ...e, vacationStartDate: e.vacationStartDate, vacationEndDate: e.vacationEndDate }
                    : e
            ));
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.vacationEndFailed') });
            return false;
        }
    }, [services, toast, logAudit]);

    const handleDeleteEmployeePermanently = useCallback(async (employeeId: string): Promise<boolean> => {
        if (!services) return false;
        const { db } = services;
        try {
            const updates: Record<string, null> = {};
            updates[`employees/${employeeId}`] = null;

            const relatedPaths = ['absences', 'absenceRecords', 'circulationCards', 'fingerprintAppointments', 'clothingIssuances'];
            for (const path of relatedPaths) {
                const snapshot = await get(ref(db, path));
                const data = snapshot.val();
                if (data) {
                    Object.keys(data).forEach(key => {
                        if (data[key]?.employeeId === employeeId) {
                            updates[`${path}/${key}`] = null;
                        }
                    });
                }
            }

            await update(ref(db), updates);
            toast({ title: tr('common.success'), description: tr('toasts.employeeDeleted') });
            void logAudit('Trwałe usunięcie pracownika', employees.find((e) => e.id === employeeId)?.fullName || employeeId);
            return true;
        } catch (error) {
            console.error("Error deleting employee permanently: ", error);
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.employeeDeleteFailed') });
            return false;
        }
    }, [services, toast, employees, logAudit]);

    const handleDeleteAllHireDates = useCallback(async () => {
        if (!services) return;
        const { db } = services;
        try {
            const updates: Record<string, any> = {};
            const allEmployeesSnapshot = await get(ref(db, 'employees'));
            const allEmployees = objectToArray(allEmployeesSnapshot.val());

            allEmployees.forEach(employee => {
                updates[`/employees/${employee.id}/hireDate`] = null;
            });
            await update(ref(db), updates);
            toast({ title: tr('common.success'), description: tr('toasts.hireDatesDeleted') });
        } catch (error) {
            console.error("Error deleting all hire dates: ", error);
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.hireDatesDeleteFailed') });
        }
    }, [services, toast]);

    const handleUpdateHireDates = useCallback(async (dateUpdates: { fullName: string; hireDate: string }[]) => {
        if (!services) return;
        const { db } = services;
        const updates: Record<string, any> = {};
        let updatedCount = 0;
        const notFound: string[] = [];

        const allEmployeesSnapshot = await get(ref(db, 'employees'));
        const allEmployees = objectToArray(allEmployeesSnapshot.val());

        dateUpdates.forEach(updateData => {
            const employeeToUpdate = allEmployees.find(emp => emp.fullName === updateData.fullName);
            if (employeeToUpdate) {
                updates[`/employees/${employeeToUpdate.id}/hireDate`] = updateData.hireDate;
                updatedCount++;
            } else {
                notFound.push(updateData.fullName);
            }
        });

        if (updatedCount > 0) {
            try {
                await update(ref(db), updates);
                toast({
                    title: tr('toasts.updateDone'),
                    description: tr('toasts.hireDatesUpdated', { count: updatedCount }),
                });
            } catch (error) {
                console.error("Error updating hire dates:", error);
                toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.datesUpdateError') });
                return;
            }
        }

        if (notFound.length > 0) {
            toast({
                variant: 'destructive',
                title: tr('toasts.employeesNotFound'),
                description: tr('toasts.employeesNotFoundDesc', { count: notFound.length, names: notFound.slice(0, 3).join(', ') }),
            });
        }
    }, [services, toast]);

    const handleUpdateContractEndDates = useCallback(async (dateUpdates: { fullName: string; contractEndDate: string }[]) => {
        if (!services) return;
        const { db } = services;
        const updates: Record<string, any> = {};
        let updatedCount = 0;
        const notFound: string[] = [];
        const fuzzyMatched: string[] = [];

        const allEmployeesSnapshot = await get(ref(db, 'employees'));
        const allEmployees = objectToArray(allEmployeesSnapshot.val());

        dateUpdates.forEach(updateData => {
            const normalizedInput = normalizeName(updateData.fullName);

            // 1. Exact match (normalized)
            let employeeToUpdate = allEmployees.find(emp => normalizeName(emp.fullName) === normalizedInput);

            // 2. Fuzzy match if no exact
            if (!employeeToUpdate) {
                employeeToUpdate = findBestFuzzyMatch(allEmployees, updateData.fullName, 2);
                if (employeeToUpdate) {
                    fuzzyMatched.push(`${updateData.fullName} → ${employeeToUpdate.fullName}`);
                }
            }

            if (employeeToUpdate) {
                updates[`/employees/${employeeToUpdate.id}/contractEndDate`] = updateData.contractEndDate;
                updatedCount++;
            } else {
                notFound.push(updateData.fullName);
            }
        });

        if (updatedCount > 0) {
            try {
                await update(ref(db), updates);
                let description = tr('toasts.contractDatesUpdated', { count: updatedCount });
                if (fuzzyMatched.length > 0) {
                    description += '\n' + tr('toasts.fuzzyMatched', { names: `${fuzzyMatched.slice(0, 3).join(', ')}${fuzzyMatched.length > 3 ? '...' : ''}` });
                }
                toast({
                    title: tr('toasts.updateDone'),
                    description,
                });
            } catch (error) {
                console.error("Error updating contract end dates:", error);
                toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.datesUpdateError') });
                return;
            }
        }

        if (notFound.length > 0) {
            toast({
                variant: 'destructive',
                title: tr('toasts.employeesNotFound'),
                description: tr('toasts.employeesNotMatchedDesc', { count: notFound.length, names: notFound.slice(0, 3).join(', ') }),
            });
        }
    }, [services, toast]);

    const handleDeleteAllEmployees = useCallback(async () => {
        if (!services) return;
        const { db } = services;
        try {
            const updates: Record<string, null> = {};
            updates['employees'] = null;

            const relatedPaths = ['absences', 'absenceRecords', 'circulationCards', 'fingerprintAppointments', 'clothingIssuances'];
            for (const path of relatedPaths) {
                updates[path] = null;
            }

            await update(ref(db), updates);
            toast({ title: tr('common.success'), description: tr('toasts.allEmployeesDeleted') });
        } catch (error) {
            console.error("Error deleting all employees: ", error);
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.employeesDeleteFailed') });
        }
    }, [services, toast]);

    const handleRestoreAllTerminatedEmployees = useCallback(async () => {
        if (!services) return;
        const { db } = services;
        try {
            const updates: Record<string, any> = {};
            
            const allEmployeesSnapshot = await get(ref(db, 'employees'));
            const allEmployees = objectToArray(allEmployeesSnapshot.val());
            const terminatedEmployees = allEmployees.filter(e => isFormerEmployee(e));

            if (terminatedEmployees.length === 0) {
                toast({ title: tr('toasts.info'), description: tr('toasts.noTerminated') });
                return;
            }

            for (const employee of terminatedEmployees) {
                for (const [key, value] of Object.entries(getRestoreUpdates(employee))) {
                    updates[`/employees/${employee.id}/${key}`] = value;
                }
            }
            await update(ref(db), updates);
            toast({ title: tr('common.success'), description: tr('toasts.restoredCount', { count: terminatedEmployees.length }) });
        } catch (error) {
            console.error("Error restoring all terminated employees: ", error);
            toast({ variant: 'destructive', title: tr('common.error'), description: tr('toasts.employeesRestoreFailed') });
        }
    }, [services, toast]);

    const addConfigItems = useCallback(async (configType: ConfigType, items: string[]) => {
        if (!services) return;
        const { db } = services;
        const updates: Record<string, any> = {};
        items.forEach(itemName => {
            const newKey = push(ref(db, `config/${configType}`)).key;
            updates[`/config/${configType}/${newKey}`] = { name: itemName };
        });
        await update(ref(db), updates);
    }, [services]);

    const updateConfigItem = useCallback(async (configType: ConfigType, itemId: string, newName: string) => {
        if (!services) return;
        const { db } = services;
        const itemToUpdate = config[configType].find(i => i.id === itemId);
        if (!itemToUpdate) return;

        const oldName = itemToUpdate.name;

        try {
            const updates: Record<string, any> = {};
            updates[`/config/${configType}/${itemId}/name`] = newName;

            const employeeFieldToUpdate = configType === 'departments' ? 'department' : configType === 'jobTitles' ? 'jobTitle' : configType === 'managers' ? 'manager' : configType === 'nationalities' ? 'nationality' : configType === 'terminationReasons' ? 'terminationReason' : null;

            if (employeeFieldToUpdate) {
                const allEmployeesSnapshot = await get(ref(db, 'employees'));
                const allEmployees = objectToArray(allEmployeesSnapshot.val());
                allEmployees.forEach(emp => {
                    if (emp[employeeFieldToUpdate] === oldName) {
                        updates[`/employees/${emp.id}/${employeeFieldToUpdate}`] = newName;
                    }
                });
            }

            await update(ref(db), updates);
            toast({ title: tr('toasts.success'), description: tr('toasts.theItemHasBeenUpdated')});
        } catch (error) {
            console.error("Error updating item:", error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotUpdateTheItem')});
        }
    }, [services, config, toast]);

    const removeConfigItem = useCallback(async (configType: ConfigType, itemId: string) => {
        if (!services) return;
        const { db } = services;
        await remove(ref(db, `/config/${configType}/${itemId}`));
        toast({ title: tr('toasts.success'), description: tr('toasts.theItemHasBeenDeleted')});
    }, [services, toast]);

    const handleSaveJobTitleClothingSet = useCallback(async (jobTitleId: string, description: string) => {
        if (!services) return;
        const { db } = services;
        try {
            await set(ref(db, `config/jobTitleClothingSets/${jobTitleId}`), {
                id: jobTitleId,
                description: description
            });
            toast({ title: tr('toasts.success'), description: tr('toasts.theWorkwearSetForThe')});
        } catch(error) {
            console.error("Error saving job title clothing set:", error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotSaveTheWorkwear')});
        }
    }, [services, toast]);

    const handleSaveGmailCredentials = useCallback(async (user: string, pass: string) => {
        if (!services) return;
        const { db } = services;
        try {
            await update(ref(db, 'configPrivate'), {
                gmailUser: user,
                gmailAppPassword: pass
            });
            toast({ title: tr('toasts.success'), description: tr('toasts.gmailCredentialsSaved')});
        } catch (error) {
            console.error("Error saving Gmail credentials:", error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotSaveTheData')});
        }
    }, [services, toast]);

    const handleSaveSmtpSettings = useCallback(async (settings: {
        host: string;
        port: number;
        secure: boolean;
        user: string;
        pass: string;
        fromName: string;
    }) => {
        if (!services) return;
        const { db } = services;
        try {
            await update(ref(db, 'configPrivate'), {
                smtpHost: settings.host,
                smtpPort: settings.port,
                smtpSecure: settings.secure,
                smtpUser: settings.user,
                smtpPass: settings.pass,
                fromName: settings.fromName,
            });
            void logAudit('Zmiana ustawień e-mail (SMTP)', settings.host);
            toast({ title: tr('toasts.success'), description: tr('toasts.smtpSettingsSaved')});
        } catch (error) {
            console.error("Error saving SMTP settings:", error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotSaveTheSmtp')});
        }
    }, [services, toast, logAudit]);

    const handleUpdateUserRole = useCallback(async (userId: string, newRole: UserRole) => {
        if (!services) return;
        const { db } = services;
        try {
            await update(ref(db, `users/${userId}`), { role: newRole });
            toast({ title: tr('toasts.success'), description: tr('toasts.theUserRoleHasBeen') });
        } catch (error) {
            console.error("Error updating user role: ", error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotUpdateTheUser') });
        }
    }, [services, toast]);

    const addAbsence = useCallback(async (employeeId: string, date: string, type: AbsenceType = DEFAULT_ABSENCE_TYPE) => {
        if (!services) return;
        const { db } = services;
        const newRef = push(ref(db, 'absences'));
        await set(newRef, { employeeId, date, type });
        const name = employees.find((e) => e.id === employeeId)?.fullName || employeeId;
        void logAudit('Oznaczono nieobecność', `${name} — ${date} (${type})`);
    }, [services, employees, logAudit]);

    const updateAbsenceType = useCallback(async (absenceId: string, type: AbsenceType) => {
        if (!services) return;
        const { db } = services;
        const absence = absences.find((a) => a.id === absenceId);
        await update(ref(db, `absences/${absenceId}`), { type });
        const name = employees.find((e) => e.id === absence?.employeeId)?.fullName || absence?.employeeId || absenceId;
        void logAudit('Zmieniono typ nieobecności', `${name} — ${absence?.date ?? '?'}: ${getAbsenceType(absence)} → ${type}`);
    }, [services, employees, absences, logAudit]);

    const deleteAbsence = useCallback(async (absenceId: string) => {
        if (!services) return;
        const { db } = services;
        const absence = absences.find((a) => a.id === absenceId);
        await remove(ref(db, `absences/${absenceId}`));
        const name = employees.find((e) => e.id === absence?.employeeId)?.fullName || absence?.employeeId || absenceId;
        void logAudit('Cofnięto nieobecność', `${name} — ${absence?.date ?? '?'}`);
    }, [services, employees, absences, logAudit]);

    const addAbsenceRecord = useCallback(async (record: Omit<AbsenceRecord, 'id'>) => {
        if (!services) return;
        const { db } = services;
        try {
            const newRef = push(ref(db, 'absenceRecords'));
            await set(newRef, record);
            toast({ title: tr('toasts.success'), description: tr('toasts.theRecordHasBeenAdded') });
        } catch (error) {
            console.error('Error saving record:', error);
            toast({ variant: 'destructive', title: tr('toasts.serverError'), description: tr('toasts.couldNotSaveTheRecord') });
        }
    }, [services, toast]);

    const deleteAbsenceRecord = useCallback(async (recordId: string) => {
        if (!services) return;
        const { db } = services;
        try {
            await remove(ref(db, `absenceRecords/${recordId}`));
            toast({ title: tr('toasts.success'), description: tr('toasts.theRecordHasBeenDeleted') });
        } catch (error) {
            console.error('Error deleting record:', error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotDeleteTheRecord') });
        }
    }, [services, toast]);

    const addCirculationCard = useCallback(async (employeeId: string, employeeFullName: string) => {
        if (!services) return null;
        const { db } = services;
        try {
            const newRef = push(ref(db, 'circulationCards'));
            const newCard: CirculationCard = {
                id: newRef.key!,
                employeeId, employeeFullName, date: new Date().toISOString(),
            };
            await set(newRef, newCard);
            return newCard;
        } catch (error) {
            console.error('Error saving circulation card:', error);
            toast({ variant: 'destructive', title: tr('toasts.serverError'), description: tr('toasts.couldNotSaveTheForm') });
            return null;
        }
    }, [services, toast]);

    const addFingerprintAppointment = useCallback(async (appointment: Omit<FingerprintAppointment, 'id'>) => {
        if (!services) return;
        const { db } = services;
        try {
            const newRef = push(ref(db, 'fingerprintAppointments'));
            await set(newRef, appointment);
            toast({ title: tr('toasts.success'), description: tr('toasts.theAppointmentHasBeenAdded') });
        } catch (error) {
            console.error('Error saving appointment:', error);
            toast({ variant: 'destructive', title: tr('toasts.serverError'), description: tr('toasts.couldNotSaveTheAppointment') });
        }
    }, [services, toast]);

    const deleteFingerprintAppointment = useCallback(async (appointmentId: string) => {
        if (!services) return;
        const { db } = services;
        try {
            await remove(ref(db, `fingerprintAppointments/${appointmentId}`));
            toast({ title: tr('toasts.success'), description: tr('toasts.theAppointmentHasBeenDeleted') });
        } catch (error) {
            console.error('Error deleting appointment:', error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotDeleteTheAppointment') });
        }
    }, [services, toast]);

    const addClothingIssuance = useCallback(async (issuance: Omit<ClothingIssuance, 'id'>) => {
        if (!services) return null;
        const { db } = services;
        try {
            const newRef = push(ref(db, 'clothingIssuances'));
            const newIssuance = { ...issuance, id: newRef.key! };
            await set(newRef, newIssuance);
            toast({ title: tr('toasts.success'), description: tr('toasts.theWorkwearIssueHasBeen') });
            return newIssuance;
        } catch (error) {
            console.error('Error saving clothing issuance:', error);
            toast({ variant: 'destructive', title: tr('toasts.serverError'), description: tr('toasts.couldNotSaveTheData') });
            return null;
        }
    }, [services, toast]);

    const deleteClothingIssuance = useCallback(async (issuanceId: string) => {
        if (!services) return;
        const { db } = services;
        try {
            await remove(ref(db, `clothingIssuances/${issuanceId}`));
            toast({ title: tr('toasts.success'), description: tr('toasts.theRecordHasBeenDeleted') });
        } catch (error) {
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotDeleteTheRecord') });
        }
    }, [services, toast]);

    const addOrder = useCallback(async (order: Omit<Order, 'id' | 'createdAt'>) => {
        if (!services) return;
        const { db } = services;
        try {
            const newRef = push(ref(db, 'orders'));
            await set(newRef, {
                ...order,
                createdAt: new Date().toISOString(),
                realizedQuantity: order.realizedQuantity || 0
            });
            toast({ title: tr('toasts.success'), description: tr('toasts.theNewOrderHasBeen')});
        } catch(e) {
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotAddTheOrder')});
        }
    }, [services, toast]);

    const updateOrder = useCallback(async (order: Order) => {
        if (!services) return;
        const { db } = services;
        try {
            const { id, ...dataToUpdate } = order;
            await update(ref(db, `orders/${id}`), dataToUpdate);
            toast({ title: tr('toasts.success'), description: tr('toasts.theOrderHasBeenUpdated')});
        } catch(e) {
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotUpdateTheOrder')});
        }
    }, [services, toast]);

    const deleteOrder = useCallback(async (orderId: string) => {
        if (!services) return;
        const { db } = services;
        try {
            await remove(ref(db, `orders/${orderId}`));
            toast({ title: tr('toasts.success'), description: tr('toasts.theOrderHasBeenDeleted')});
        } catch(e) {
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotDeleteTheOrder')});
        }
    }, [services, toast]);

    const addEmailTemplate = useCallback(async (template: Omit<EmailTemplate, 'id'>): Promise<string | null> => {
        if (!services) return null;
        const { db } = services;
        try {
            const newRef = push(ref(db, 'emailTemplates'));
            await set(newRef, template);
            toast({ title: tr('toasts.success'), description: tr('toasts.theTemplateHasBeenAdded') });
            return newRef.key;
        } catch (error) {
            console.error('Error adding email template:', error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotAddTheTemplate') });
            return null;
        }
    }, [services, toast]);

    const updateEmailTemplate = useCallback(async (templateId: string, updates: Partial<EmailTemplate>) => {
        if (!services) return;
        const { db } = services;
        try {
            await update(ref(db, `emailTemplates/${templateId}`), updates);
            toast({ title: tr('toasts.success'), description: tr('toasts.theTemplateHasBeenUpdated') });
        } catch (error) {
            console.error('Error updating email template:', error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotUpdateTheTemplate') });
        }
    }, [services, toast]);

    const deleteEmailTemplate = useCallback(async (templateId: string) => {
        if (!services) return;
        const { db } = services;
        try {
            await remove(ref(db, `emailTemplates/${templateId}`));
            toast({ title: tr('toasts.success'), description: tr('toasts.theTemplateHasBeenDeleted') });
        } catch (error) {
            console.error('Error deleting email template:', error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotDeleteTheTemplate') });
        }
    }, [services, toast]);

    const addEmailLog = useCallback(async (log: Omit<EmailLog, 'id'>) => {
        if (!services) return;
        const { db } = services;
        try {
            const newRef = push(ref(db, 'emailLogs'));
            await set(newRef, log);
        } catch (error) {
            console.error('Error adding email log:', error);
        }
    }, [services]);

    const updateRecipientEmails = useCallback(async (emails: string[]) => {
        if (!services) return false;
        const { db } = services;
        try {
            await set(ref(db, 'configPrivate/recipientEmails'), emails);
            toast({ title: tr('toasts.success'), description: tr('toasts.theEmailAddressListHas') });
            return true;
        } catch (error) {
            console.error('Error updating recipient emails:', error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotUpdateTheAddress') });
            return false;
        }
    }, [services, toast]);

    const saveNote = useCallback(async (note: Omit<Note, 'id' | 'createdAt' | 'read' | 'lastReminderSentAt'>) => {
        if (!services) return;
        const { db } = services;
        try {
            const newRef = push(ref(db, 'notes'));
            await set(newRef, {
                ...note,
                createdAt: new Date().toISOString(),
                read: false,
            });
            toast({ title: tr('toasts.success'), description: tr('toasts.theNoteHasBeenAdded') });
        } catch (error) {
            console.error('Error saving note:', error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotSaveTheNote') });
        }
    }, [services, toast]);

    const updateNote = useCallback(async (id: string, data: Partial<Note>) => {
        if (!services) return;
        const { db } = services;
        try {
            await update(ref(db, `notes/${id}`), data);
        } catch (error) {
            console.error('Error updating note:', error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotUpdateTheNote') });
        }
    }, [services, toast]);

    const deleteNote = useCallback(async (id: string) => {
        if (!services) return;
        const { db } = services;
        try {
            await remove(ref(db, `notes/${id}`));
            toast({ title: tr('toasts.success'), description: tr('toasts.theNoteHasBeenDeleted') });
        } catch (error) {
            console.error('Error deleting note:', error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotDeleteTheNote') });
        }
    }, [services, toast]);

    const markNoteAsRead = useCallback(async (id: string) => {
        if (!services) return;
        const { db } = services;
        try {
            await update(ref(db, `notes/${id}`), { read: true });
            toast({ title: tr('toasts.success'), description: tr('toasts.noteMarkedAsRead') });
        } catch (error) {
            console.error('Error marking note as read:', error);
            toast({ variant: 'destructive', title: tr('toasts.error'), description: tr('toasts.couldNotMarkTheNote') });
        }
    }, [services, toast]);

    const value: AppContextType = {
        employees,
        cars,
        users,
        absences,
        config,
        notifications,
        statsHistory,
        absenceRecords,
        circulationCards,
        clothingIssuances,
        fingerprintAppointments,
        transfers,
        emailTemplates,
        emailLogs,
        notes,
        isLoading,
        voiceDataReady,
        isHistoryLoading,
        handleSaveEmployee,
        handleTerminateEmployee,
        handleRestoreEmployee,
        handleEndVacation,
        handleDeleteEmployeePermanently,
        handleSaveCar,
        handleTerminateCar,
        handleRestoreCar,
        handleDeleteCarPermanently,
        handleDeleteAllHireDates,
        handleUpdateHireDates,
        handleUpdateContractEndDates,
        handleDeleteAllEmployees,
        handleRestoreAllTerminatedEmployees,
        handleSetViberSent,
        addConfigItems,
        updateConfigItem,
        removeConfigItem,
        handleSaveJobTitleClothingSet,
        handleSaveGmailCredentials,
        handleSaveSmtpSettings,
        handleUpdateUserRole,
        addAbsence,
        updateAbsenceType,
        deleteAbsence,
        addAbsenceRecord,
        deleteAbsenceRecord,
        addCirculationCard,
        addFingerprintAppointment,
        deleteFingerprintAppointment,
        addClothingIssuance,
        deleteClothingIssuance,
        addOrder,
        updateOrder,
        deleteOrder,
        addEmailTemplate,
        updateEmailTemplate,
        deleteEmailTemplate,
        addEmailLog,
        updateRecipientEmails,
        saveNote,
        updateNote,
        deleteNote,
        markNoteAsRead,
        currentUser,
        isAdmin,
        isEditor,
        logAudit,
    };

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => {
    const context = useContext(AppContext);
    if (context === undefined) {
        throw new Error('useAppContext must be used within an AppProvider');
    }
    return context;
};
