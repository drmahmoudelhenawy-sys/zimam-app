// Curated icon library for user-created sections. The registry doc stores the `key`;
// anything without one falls back to the plain folder.
import {
    Folder, BookOpen, Clapperboard, Video, Palette, Megaphone, Camera, PenTool,
    Image, Code, Music, Mic, Globe, Star, Briefcase, GraduationCap,
} from 'lucide-react';

export const SECTION_ICONS = [
    { key: 'folder', label: 'فولدر', Icon: Folder },
    { key: 'book', label: 'كتب', Icon: BookOpen },
    { key: 'clapperboard', label: 'مونتاج', Icon: Clapperboard },
    { key: 'video', label: 'موشن', Icon: Video },
    { key: 'palette', label: 'تصميم', Icon: Palette },
    { key: 'megaphone', label: 'إعلانات', Icon: Megaphone },
    { key: 'camera', label: 'تصوير', Icon: Camera },
    { key: 'pen', label: 'كتابة', Icon: PenTool },
    { key: 'image', label: 'صور', Icon: Image },
    { key: 'code', label: 'برمجة', Icon: Code },
    { key: 'music', label: 'صوتيات', Icon: Music },
    { key: 'mic', label: 'تعليق صوتي', Icon: Mic },
    { key: 'globe', label: 'سوشيال', Icon: Globe },
    { key: 'graduation', label: 'تعليم', Icon: GraduationCap },
    { key: 'briefcase', label: 'أعمال', Icon: Briefcase },
    { key: 'star', label: 'مميز', Icon: Star },
];

export const iconByKey = (key) => SECTION_ICONS.find((entry) => entry.key === key) || SECTION_ICONS[0];

// A section's icon comes from the registry doc matching its name (case/space-insensitive);
// unregistered names (e.g. invoice groups) get the default folder.
export const iconForSectionName = (name, sections) => {
    const clean = String(name || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const entry = (sections || []).find((s) => String(s.name || '').replace(/\s+/g, ' ').trim().toLowerCase() === clean);
    return iconByKey(entry?.icon);
};
