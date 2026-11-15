import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

/**
 * A colour variable that holds a Traverse token (src/styles/traverse, owner D2-1). Tokens are hex, so the
 * opacity modifiers (`bg-warning/10`) go through color-mix; Tailwind 3 fills <alpha-value> (1 when none).
 */
const token = (name: string) => `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`;

/** Traverse token names as utilities, as the skill's bridge exposes them (bg-surface-raised, text-status-warning-fg …). */
const TRAVERSE = Object.fromEntries(
	[
		'surface-page', 'surface-panel', 'surface-raised', 'surface-hover', 'surface-selected',
		'border-subtle', 'border-strong', 'text-primary', 'text-secondary', 'text-muted',
		'action-primary', 'action-hover', 'action-active', 'action-on', 'focus', 'ai-fg', 'ai-bg',
		...['danger', 'warning', 'success', 'info', 'unknown'].flatMap((tone) => [`status-${tone}-fg`, `status-${tone}-bg`]),
		// chart series (skill §6) for the stop timeline's class fills, the same colours as the class charts (UI review 39.5)
		...[1, 2, 3, 4, 5, 6].map((series) => `chart-series-${series}`),
	].map((name) => [name, token(`traverse-${name}`)]),
);

export default {
	// the Traverse themes: <html data-theme="day|night"> (skill §1); `dark:` is Night
	darkMode: ["selector", '[data-theme="night"]'],
	content: [
		"./pages/**/*.{ts,tsx}",
		"./components/**/*.{ts,tsx}",
		"./app/**/*.{ts,tsx}",
		"./src/**/*.{ts,tsx}",
	],
	prefix: "",
	theme: {
		container: {
			center: true,
			padding: '2rem',
			screens: {
				'2xl': '1400px'
			}
		},
		extend: {
			// one layering scale (docs/UI_GUIDELINES.md): page content < sidebar < header < overlays < toasts
			zIndex: {
				sidebar: '20',
				header: '30',
				overlay: '50',
				toast: '100',
			},
			colors: {
				...TRAVERSE,
				border: token('border'),
				input: token('input'),
				ring: token('ring'),
				background: token('background'),
				foreground: token('foreground'),
				// page canvas behind cards and the colour of page / section titles (src/styles/traverse/forge-aliases.css)
				canvas: token('canvas'),
				heading: token('heading'),
				primary: {
					DEFAULT: token('primary'),
					foreground: token('primary-foreground')
				},
				secondary: {
					DEFAULT: token('secondary'),
					foreground: token('secondary-foreground')
				},
				destructive: {
					DEFAULT: token('destructive'),
					foreground: token('destructive-foreground')
				},
				muted: {
					DEFAULT: token('muted'),
					foreground: token('muted-foreground')
				},
				accent: {
					DEFAULT: token('accent'),
					foreground: token('accent-foreground')
				},
				popover: {
					DEFAULT: token('popover'),
					foreground: token('popover-foreground')
				},
				card: {
					DEFAULT: token('card'),
					foreground: token('card-foreground')
				},
				// semantic status tones (Traverse status colours); the chart palette and unit states stay H S L (owner D4-C)
				success: {
					DEFAULT: token('success'),
					foreground: token('success-foreground')
				},
				warning: {
					DEFAULT: token('warning'),
					foreground: token('warning-foreground')
				},
				info: {
					DEFAULT: token('info'),
					foreground: token('info-foreground')
				},
				neutral: {
					DEFAULT: token('neutral'),
					foreground: token('neutral-foreground')
				},
				danger: {
					DEFAULT: token('danger'),
					foreground: token('danger-foreground')
				},
				chart: {
					'1': 'hsl(var(--chart-1))',
					'2': 'hsl(var(--chart-2))',
					'3': 'hsl(var(--chart-3))',
					'4': 'hsl(var(--chart-4))',
					'5': 'hsl(var(--chart-5))',
					'6': 'hsl(var(--chart-6))',
					'7': 'hsl(var(--chart-7))',
					'8': 'hsl(var(--chart-8))',
					danger: 'hsl(var(--chart-danger))',
					warning: 'hsl(var(--chart-warning))',
					success: 'hsl(var(--chart-success))',
					grid: 'hsl(var(--chart-grid))',
					axis: 'hsl(var(--chart-axis))'
				},
				state: {
					running: 'hsl(var(--state-running))',
					reduced: 'hsl(var(--state-reduced))',
					stopped: 'hsl(var(--state-stopped))',
					planned: 'hsl(var(--state-planned))',
					starved: 'hsl(var(--state-starved))',
					blocked: 'hsl(var(--state-blocked))',
					idle: 'hsl(var(--state-idle))',
					'not-scheduled': 'hsl(var(--state-not-scheduled))',
					unknown: 'hsl(var(--state-unknown))',
					'unknown-stripe': 'hsl(var(--state-unknown-stripe))'
				},
				sidebar: {
					DEFAULT: token('sidebar-background'),
					foreground: token('sidebar-foreground'),
					primary: token('sidebar-primary'),
					'primary-foreground': token('sidebar-primary-foreground'),
					accent: token('sidebar-accent'),
					'accent-foreground': token('sidebar-accent-foreground'),
					border: token('sidebar-border'),
					ring: token('sidebar-ring'),
					'active-bg': token('sidebar-active-bg'),
					'active-fg': token('sidebar-active-fg'),
					'active-bar': token('sidebar-active-bar')
				}
			},
			borderRadius: {
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)'
			},
			keyframes: {
				'accordion-down': {
					from: {
						height: '0'
					},
					to: {
						height: 'var(--radix-accordion-content-height)'
					}
				},
				'accordion-up': {
					from: {
						height: 'var(--radix-accordion-content-height)'
					},
					to: {
						height: '0'
					}
				}
			},
			animation: {
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out'
			}
		}
	},
	plugins: [animate],
} satisfies Config;
