// Button styles from design-system/components/Button/README.md, shared by <Button> and links that look like buttons.
const VARIANTS = {
  primary: 'bg-ink text-on-ink hover:bg-ink-soft',
  secondary: 'text-ink ring-[1.5px] ring-inset ring-frame hover:bg-surface-sunken',
  pink: 'bg-pink text-ink hover:bg-pink-deep',
  ghost: 'text-ink hover:bg-surface-sunken',
}
// No error colour in the design system: destructive buttons are outlined and need a confirm step.
VARIANTS.danger = VARIANTS.secondary

// Inline text links ("Log in", "register your business").
export const linkClass = 'font-semibold text-ink underline underline-offset-2 hover:text-ink-soft'

export function buttonClass(variant = 'primary', className = '') {
  return `inline-flex h-10 items-center justify-center gap-2 rounded-full px-6 text-label outline-none transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-45 ${VARIANTS[variant]} ${className}`
}
