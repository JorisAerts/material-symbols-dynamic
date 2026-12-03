<script lang="ts">
  import { iconPath, VIEW_BOX, type IconData } from '@material-symbols-dynamic/core';
  import { symbolDefaults as D } from '@material-symbols-dynamic/core/internal';
  import type { MaterialSymbolProps } from './material-symbol.js';

  let { icon, size, color, fill, weight, grade, opticalSize, title, precision, ...rest }: MaterialSymbolProps =
    $props();

  // Precedence: prop, setSymbolDefaults, built-in.
  const s = $derived(size ?? D.size ?? 24);
  // Typed as required, but an icon that is still loading shouldn't take the tree down.
  const loaded = $derived(icon as IconData | null | undefined);
  const d = $derived(
    loaded
      ? iconPath(loaded, {
          fill: fill ?? D.fill,
          weight: weight ?? D.weight,
          grade: grade ?? D.grade,
          opticalSize: opticalSize ?? D.opticalSize,
          size: s,
          precision: precision ?? D.precision,
        })
      : undefined,
  );
  const named = $derived([title, rest['aria-label'], rest['aria-labelledby']].some(Boolean));
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  width={s}
  height={s}
  viewBox={VIEW_BOX}
  fill={color ?? D.color ?? 'currentColor'}
  role={named ? 'img' : undefined}
  aria-hidden={named || rest.role ? undefined : 'true'}
  {...rest}
>
  {#if title}<title>{title}</title>{/if}{#if d !== undefined}<path {d} />{/if}
</svg>
