// The style packages declare their own IconData (core is an optional peer); it must stay interchangeable with core's.
import type { IconData as CoreIconData } from '@material-symbols-dynamic/core';
import type { IconData as OutlinedIconData } from '@material-symbols-dynamic/outlined';
import home from '@material-symbols-dynamic/outlined/home';

type MutuallyAssignable<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

export const sameShape: MutuallyAssignable<CoreIconData, OutlinedIconData> = true;
export const sameKeys: MutuallyAssignable<keyof CoreIconData, keyof OutlinedIconData> = true;
export const subpathIcon: CoreIconData = home;
