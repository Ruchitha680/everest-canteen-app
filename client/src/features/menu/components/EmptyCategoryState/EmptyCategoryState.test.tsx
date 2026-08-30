import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { EmptyCategoryState } from './EmptyCategoryState';

describe('EmptyCategoryState', () => {
  it('renders the empty message and emoji icon', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <EmptyCategoryState />
        </ThemeProvider>,
      );
    });

    expect(tree.root.findByProps({ testID: 'empty-category-state' }));
    const rendered = tree.root
      .findAllByType(Text)
      .map((node) => node.props.children);
    expect(rendered).toContain(strings.menu.emptyCategoryMessage);
    expect(rendered).toContain(strings.menu.emptyCategoryEmoji);
  });
});
