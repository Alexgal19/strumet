
export const legalizationStatuses = [
    { value: 'Brak', label: 'Brak', color: 'bg-transparent', highlight: '' },
    { value: 'Wiza', label: 'Wiza', color: 'bg-sky-500/15 text-sky-400 border border-sky-500/30', highlight: 'border-l-[3px] border-l-sky-500/70' },
    { value: 'Karta pobytu Polska', label: 'Karta pobytu Polska', color: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30', highlight: 'border-l-[3px] border-l-emerald-500/70' },
    { value: 'Karta pobytu innego kraju', label: 'Karta pobytu innego kraju', color: 'bg-teal-500/15 text-teal-400 border border-teal-500/30', highlight: 'border-l-[3px] border-l-teal-500/70' },
    { value: 'Otrzymana decyzja', label: 'Otrzymana decyzja', color: 'bg-green-500/15 text-green-400 border border-green-500/30', highlight: 'border-l-[3px] border-l-green-500/70' },
    { value: 'Wniosek na KP złożony', label: 'Wniosek na KP złożony', color: 'bg-amber-500/15 text-amber-400 border border-amber-500/30', highlight: 'border-l-[3px] border-l-amber-500/70' },
    { value: 'Wniosek na KP w innym urzędzie', label: 'Wniosek na KP w innym urzędzie', color: 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/30', highlight: 'border-l-[3px] border-l-yellow-500/70' },
    { value: 'Złożone odciski', label: 'Złożone odciski', color: 'bg-orange-500/15 text-orange-400 border border-orange-500/30', highlight: 'border-l-[3px] border-l-orange-500/70' },
    { value: 'Dosłane dokumenty do urzędu', label: 'Dosłane dokumenty do urzędu', color: 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30', highlight: 'border-l-[3px] border-l-cyan-500/70' },
];

export const getStatusColor = (statusValue: string, forBackground = false): string => {
    const status = legalizationStatuses.find(s => s.value === statusValue);
    if (!status) return forBackground ? '' : 'bg-muted';
    return forBackground ? status.highlight : status.color;
};
