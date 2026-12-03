import { createMemo, Show, splitProps } from 'solid-js';
import { iconPath, VIEW_BOX } from '@material-symbols-dynamic/core';
import { symbolDefaults as D } from '@material-symbols-dynamic/core/internal';

/**
 * <MaterialSymbol icon={Home} weight={300} fill size={32} title="Home" />
 * Other props (class, style, events) are spread onto the <svg>.
 */
export function MaterialSymbol(props) {
  const [local, rest] = splitProps(props, [
    'icon',
    'size',
    'color',
    'fill',
    'weight',
    'grade',
    'opticalSize',
    'title',
    'precision',
  ]);
  // Precedence: prop, setSymbolDefaults, built-in.
  const size = () => local.size ?? D.size ?? 24;
  // An icon that is still loading shouldn't take the tree down.
  const d = createMemo(
    () =>
      local.icon &&
      iconPath(local.icon, {
        fill: local.fill ?? D.fill,
        weight: local.weight ?? D.weight,
        grade: local.grade ?? D.grade,
        opticalSize: local.opticalSize ?? D.opticalSize,
        size: size(),
        precision: local.precision ?? D.precision,
      }),
  );
  const named = () => [local.title, rest['aria-label'], rest['aria-labelledby']].some(Boolean);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size()}
      height={size()}
      viewBox={VIEW_BOX}
      fill={local.color ?? D.color ?? 'currentColor'}
      role={named() ? 'img' : undefined}
      aria-hidden={named() || rest.role ? undefined : 'true'}
      {...rest}
    >
      <Show when={local.title}>
        <title>{local.title}</title>
      </Show>
      <Show when={d()}>
        <path d={d()} />
      </Show>
    </svg>
  );
}
