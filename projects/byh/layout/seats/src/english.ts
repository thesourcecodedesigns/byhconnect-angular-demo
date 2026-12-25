import type { LayoutText } from '@byh/layout';

export const seatsEnglish = (): LayoutText['seats'] => ({
  seat: (label, tier, state) => {
    const inTier = tier || $localize`:@@layout.seats.noTier:no tier`;
    return $localize`:@@layout.seats.seat:Seat ${label}:label:, ${inTier}:tier:, ${state}:state:`;
  },
});
