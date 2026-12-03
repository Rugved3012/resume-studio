import { Monitor, Moon, Sun } from 'lucide-react';
import { useUiStore, type ThemeMode } from '@/store/uiStore';
import { Menu } from '@/components/ui/Menu';
import { IconButton } from '@/components/ui/primitives';

export function ThemeModeMenu() {
  const mode = useUiStore((s) => s.themeMode);
  const setMode = useUiStore((s) => s.setThemeMode);
  const icon = mode === 'dark' ? <Moon className="h-4 w-4" /> : mode === 'light' ? <Sun className="h-4 w-4" /> : <Monitor className="h-4 w-4" />;
  const opt = (m: ThemeMode, label: string, i: JSX.Element) => ({ key: m, label, icon: i, hint: mode === m ? '✓' : undefined, onSelect: () => setMode(m) });
  return (
    <Menu
      width={160}
      trigger={({ toggle }) => (
        <IconButton label="Appearance" onClick={toggle}>
          {icon}
        </IconButton>
      )}
      items={[opt('light', 'Light', <Sun className="h-3.5 w-3.5" />), opt('dark', 'Dark', <Moon className="h-3.5 w-3.5" />), opt('system', 'System', <Monitor className="h-3.5 w-3.5" />)]}
    />
  );
}
