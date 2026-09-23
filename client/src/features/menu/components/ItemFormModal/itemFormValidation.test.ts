import {
  isDuplicateName,
  sanitizePriceInput,
  validateDescription,
  validateDraft,
  validateMaxQty,
  validateMinQty,
  validateName,
  validatePrice,
} from './itemFormValidation';
import strings from '../../../../constants/strings.json';

describe('itemFormValidation', () => {
  describe('validateName', () => {
    it('blocks empty and whitespace-only names', () => {
      expect(validateName('')).toBe(strings.menu.nameRequired);
      expect(validateName('   ')).toBe(strings.menu.nameRequired);
    });

    it('rejects purely numeric names', () => {
      expect(validateName('123')).toBe(strings.menu.nameNumeric);
      expect(validateName('0')).toBe(strings.menu.nameNumeric);
      expect(validateName('42.5')).toBe(strings.menu.nameNumeric);
      expect(validateName('   7 ')).toBe(strings.menu.nameNumeric);
    });

    it('rejects names that start with a number but still contain letters', () => {
      expect(validateName('1 Dosa')).toBe(strings.menu.nameStartsWithNumber);
      expect(validateName('2Aloo Paratha')).toBe(
        strings.menu.nameStartsWithNumber,
      );
      expect(validateName('  45kk ')).toBe(strings.menu.nameStartsWithNumber);
    });

    it('accepts names that begin with a letter even if they contain digits', () => {
      expect(validateName('Dosa 1')).toBeNull();
      expect(validateName('Masala 2x')).toBeNull();
    });

    it('rejects single-character names', () => {
      expect(validateName('a')).toBe(strings.menu.nameTooShort);
      expect(validateName(' a ')).toBe(strings.menu.nameTooShort);
    });

    it('accepts trimmed names of any normal length', () => {
      expect(validateName('  Masala Dosa ')).toBeNull();
    });

    it('rejects names beyond the 60 character cap', () => {
      expect(validateName('a'.repeat(61))).toBe(strings.menu.nameTooLong);
      expect(validateName('a'.repeat(60))).toBeNull();
    });
  });

  describe('validateDescription', () => {
    it('blocks an empty description — every seeded item carries one', () => {
      expect(validateDescription('')).toBe(strings.menu.descriptionRequired);
      expect(validateDescription('   ')).toBe(strings.menu.descriptionRequired);
    });

    it('rejects descriptions beyond the 150 character cap', () => {
      expect(validateDescription('b'.repeat(151))).toBe(
        strings.menu.descriptionTooLong,
      );
      expect(validateDescription('b'.repeat(150))).toBeNull();
    });
  });

  describe('validatePrice', () => {
    it.each([
      ['', strings.menu.priceRequired],
      ['   ', strings.menu.priceRequired],
      ['abc', strings.menu.priceInvalid],
      ['-5', strings.menu.priceInvalid],
      ['1.234', strings.menu.pricePrecision],
      ['0', strings.menu.priceTooLow],
      ['0.00', strings.menu.priceTooLow],
      ['501', strings.menu.priceTooHigh],
      ['999', strings.menu.priceTooHigh],
    ])('blocks %j with the right message', (input, expected) => {
      expect(validatePrice(input)).toBe(expected);
    });

    it.each(['45', '45.5', '45.55', '0.01', '500', '499.99'])(
      'accepts %j as a valid price',
      (input) => {
        expect(validatePrice(input)).toBeNull();
      },
    );
  });

  describe('validateMinQty', () => {
    it.each([
      ['', strings.menu.minQtyRequired],
      ['abc', strings.menu.minQtyNotWhole],
      ['1.5', strings.menu.minQtyNotWhole],
      ['-1', strings.menu.minQtyAtLeastOne],
      ['0', strings.menu.minQtyAtLeastOne],
    ])('blocks %j with the right message', (input, expected) => {
      expect(validateMinQty(input)).toBe(expected);
    });

    it('accepts positive whole integers only', () => {
      expect(validateMinQty('1')).toBeNull();
      expect(validateMinQty('12')).toBeNull();
    });
  });

  describe('validateMaxQty', () => {
    it.each([
      ['', '1', strings.menu.maxQtyRequired],
      [undefined, '1', strings.menu.maxQtyRequired],
      ['abc', '1', strings.menu.maxQtyNotWhole],
      ['1.5', '1', strings.menu.maxQtyNotWhole],
      ['-1', '1', strings.menu.maxQtyAtLeastOne],
      ['0', '1', strings.menu.maxQtyAtLeastOne],
      ['2', '5', strings.menu.maxQtyTooLow],
    ])('blocks %j with the right message', (input, min, expected) => {
      expect(validateMaxQty(input, min)).toBe(expected);
    });

    it('accepts a max at or above the min', () => {
      expect(validateMaxQty('20', '1')).toBeNull();
      expect(validateMaxQty('5', '5')).toBeNull();
      expect(validateMaxQty('10', '5')).toBeNull();
    });
  });

  describe('isDuplicateName', () => {
    const items = [
      { id: 'a', name: 'Samosa', categoryId: 'snacks' },
      { id: 'b', name: 'Cold Coffee', categoryId: 'drinks' },
    ];

    it('flags the same trimmed, case-folded name in the same category', () => {
      expect(isDuplicateName(items, ' samosa ', 'snacks')).toBe(true);
      expect(isDuplicateName(items, 'COLD COFFEE', 'drinks')).toBe(true);
    });

    it('allows the same name across different categories', () => {
      expect(isDuplicateName(items, 'Samosa', 'drinks')).toBe(false);
    });

    it('ignores the item being edited', () => {
      expect(isDuplicateName(items, 'Samosa', 'snacks', 'a')).toBe(false);
    });
  });

  describe('validateDraft', () => {
    const items = [{ id: 'a', name: 'Samosa', categoryId: 'snacks' }];
    const valid = {
      name: 'Honey Tea',
      description: 'Warm',
      price: '45',
      minQuantity: '1',
      maxQuantity: '20',
      categoryId: 'drinks',
    };

    it('passes a clean draft with no errors', () => {
      expect(validateDraft(valid, items)).toEqual({
        name: null,
        description: null,
        price: null,
        minQty: null,
        maxQty: null,
      });
    });

    it('surfaces every field error at once', () => {
      expect(
        validateDraft(
          {
            ...valid,
            name: '123',
            description: '',
            price: '0',
            minQuantity: '0',
          },
          items,
        ),
      ).toEqual({
        name: strings.menu.nameNumeric,
        description: strings.menu.descriptionRequired,
        price: strings.menu.priceTooLow,
        minQty: strings.menu.minQtyAtLeastOne,
        maxQty: null,
      });
    });

    it('reports duplicates through the name slot', () => {
      expect(
        validateDraft(
          { ...valid, name: 'samosa', categoryId: 'snacks' },
          items,
        ),
      ).toEqual({
        name: strings.menu.nameDuplicate,
        description: null,
        price: null,
        minQty: null,
        maxQty: null,
      });
    });
  });

  describe('sanitizers', () => {
    it('keeps digits and a single decimal point for prices', () => {
      expect(sanitizePriceInput('4a5.6.7x8')).toBe('45.678');
      expect(sanitizePriceInput('-12')).toBe('12');
    });
  });
});
