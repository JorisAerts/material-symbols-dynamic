// The fallback size lives in :host (via a custom property for app-wide defaults), so page CSS wins.
export const SIZE_VAR = '--_material-symbol-size';
export const HOST_STYLE = `:host{display:inline-block;width:var(${SIZE_VAR},24px);height:var(${SIZE_VAR},24px);vertical-align:middle;line-height:0;color:inherit}svg{display:block;width:100%;height:100%}`;
