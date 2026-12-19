import type { ComponentType } from 'react';
import type { IllustrationProps } from './common';
import { CommunityIllustration } from './Community';
import { GrowthIllustration } from './Growth';
import { CompassIllustration } from './Compass';
import { BalanceIllustration } from './Balance';

export const ILLUSTRATIONS: Record<string, ComponentType<IllustrationProps>> = {
  community: CommunityIllustration,
  growth: GrowthIllustration,
  compass: CompassIllustration,
  balance: BalanceIllustration,
};
