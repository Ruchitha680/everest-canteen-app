import { act } from 'react';
import renderer from 'react-test-renderer';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { FoodImage } from './FoodImage';

const PHOTO = 'https://firebasestorage.googleapis.com/v0/b/demo/o/item.jpg';

function photoNode(tree: renderer.ReactTestRenderer) {
  const [image] = tree.root.findAllByProps({ testID: 'food-image' });
  if (!image) {
    throw new Error('expected a photo to be rendered');
  }
  return image;
}

function showsPhoto(tree: renderer.ReactTestRenderer): boolean {
  return tree.root.findAllByProps({ testID: 'food-image' }).length > 0;
}

function renderImage(props: Partial<Parameters<typeof FoodImage>[0]> = {}) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <ThemeProvider>
        <FoodImage uri={PHOTO} label="Veg Biryani" {...props} />
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('FoodImage', () => {
  it('fits the whole photo rather than cropping or zooming it', () => {
    const tree = renderImage();

    // The card gives the photo a fixed-width box. `cover` would fill it and
    // crop whatever did not match the box shape.
    expect(photoNode(tree).props.resizeMode).toBe('contain');
  });

  it('shows a missing placeholder when there is no photo', () => {
    const tree = renderImage({ uri: null });

    expect(showsPhoto(tree)).toBe(false);
  });

  it('falls back to the placeholder when the photo fails to load', async () => {
    const tree = renderImage();

    await act(async () => {
      photoNode(tree).props.onError();
    });

    expect(showsPhoto(tree)).toBe(false);
  });

  it('keeps rendering the photo while it is still loading', () => {
    const tree = renderImage();

    expect(photoNode(tree).props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ opacity: 0 })]),
    );

    act(() => {
      photoNode(tree).props.onLoad();
    });

    expect(photoNode(tree).props.style).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ opacity: 0 })]),
    );
  });

  it('dims the photo for an unavailable item without changing how it fits', () => {
    const tree = renderImage({ desaturated: true });

    const image = photoNode(tree);
    expect(image.props.resizeMode).toBe('contain');
    expect(image.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ opacity: 0.55 })]),
    );
  });
});
