import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { UiIcon } from '@/lib/icons';

/**
 * The header's sun / moon switch between Day and Night (skill components.md, theme switch): named by the action
 * it performs ("Switch to night mode"), pressed while Night is on, the icon of the mode it switches to. The
 * choice is stored by the ThemeProvider.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const night = resolvedTheme === 'night';
  const label = night ? 'Switch to day mode' : 'Switch to night mode';
  const Icon = night ? UiIcon.lightTheme : UiIcon.darkTheme;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      aria-pressed={night}
      title={label}
      onClick={() => setTheme(night ? 'day' : 'night')}
      data-testid="theme-toggle"
    >
      <Icon className="h-5 w-5" aria-hidden />
    </Button>
  );
}
