import { createMemo, omit, Show } from 'solid-js';
import { iconPath, VIEW_BOX } from '@material-symbols-dynamic/core';
import { symbolDefaults as D } from '@material-symbols-dynamic/core/internal';

/**
 * <MaterialSymbol icon={Home} weight={300} fill size={32} title="Home" />
 * Other props (class, style, events) are spread onto the <svg>.
 */
export function MaterialSymbol(props) {
  const rest = omit(props, 'icon', 'size', 'color', 'fill', 'weight', 'grade', 'opticalSize', 'title', 'precision');
  // Precedence: prop, setSymbolDefaults, built-in.
  const size = () => props.size ?? D.size ?? 24;
  // An icon that is still loading shouldn't take the tree down.
  const d = createMemo(
    () =>
      props.icon &&
      iconPath(props.icon, {
        fill: props.fill ?? D.fill,
        weight: props.weight ?? D.weight,
        grade: props.grade ?? D.grade,
        opticalSize: props.opticalSize ?? D.opticalSize,
        size: size(),
        precision: props.precision ?? D.precision,
      }),
  );
  const named = () => [props.title, rest['aria-label'], rest['aria-labelledby']].some(Boolean);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size()}
      height={size()}
      viewBox={VIEW_BOX}
      fill={props.color ?? D.color ?? 'currentColor'}
      role={named() ? 'img' : undefined}
      aria-hidden={named() || rest.role ? undefined : 'true'}
      {...rest}
    >
      <Show when={props.title}>
        <title>{props.title}</title>
      </Show>
      <Show when={d()}>
        <path d={d()} />
      </Show>
    </svg>
  );
}
