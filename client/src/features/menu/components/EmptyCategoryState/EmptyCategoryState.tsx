import strings from '../../../../constants/strings.json';
import type { MenuCategory } from '../../types';
import { CenteredState } from '../CenteredState/CenteredState';

interface EmptyCategoryStateProps {
  category?: MenuCategory;
}

export function EmptyCategoryState({ category }: EmptyCategoryStateProps) {
  return (
    <CenteredState
      emoji={category?.emoji ?? strings.menu.emptyCategoryEmoji}
      message={strings.menu.emptyCategoryMessage}
      testID="empty-category-state"
    />
  );
}
