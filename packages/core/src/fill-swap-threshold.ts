/**
 * From this FILL value the font's GSUB FeatureVariations swap in the dedicated fill glyph. The font's
 * condition is 16220/16384 in 2.14 fixed point; engines round the coordinate first, hence the half step.
 */
export const FILL_SWAP_THRESHOLD = (16220 - 0.5) / 16384;
