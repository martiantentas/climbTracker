import type { CSSProperties } from 'react'
import markLight   from '../assets/brand/mark-light.webp'
import markDeep    from '../assets/brand/mark-deep.webp'
import lockupLight from '../assets/brand/lockup-light.webp'
import lockupDeep  from '../assets/brand/lockup-deep.webp'

// Ascendr logo. Moss Deep on light backgrounds, Moss 300 on dark ones.
// "lockup" = symbol + ASCENDR wordmark in one line; "mark" = symbol only (small spaces).
// Size it by height (class or style); width follows the intrinsic ratio.

interface BrandLogoProps {
  dark:       boolean
  variant?:   'lockup' | 'mark'
  className?: string
  style?:     CSSProperties
  priority?:  boolean
}

const SRC = {
  lockup: { light: lockupDeep, dark: lockupLight, w: 653, h: 160 },
  mark:   { light: markDeep,   dark: markLight,   w: 205, h: 192 },
}

export default function BrandLogo({ dark, variant = 'lockup', className, style, priority }: BrandLogoProps) {
  const s = SRC[variant]
  return (
    <img
      src={dark ? s.dark : s.light}
      alt="Ascendr"
      width={s.w}
      height={s.h}
      className={className}
      style={{ width: 'auto', objectFit: 'contain', ...style }}
      fetchPriority={priority ? 'high' : undefined}
    />
  )
}
